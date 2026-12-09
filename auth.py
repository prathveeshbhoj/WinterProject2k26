import os

from flask import Blueprint, redirect, render_template_string, request, session
from postgrest.exceptions import APIError
from supabase import create_client
from supabase.client import ClientOptions
from supabase_auth.errors import AuthError

auth = Blueprint("auth", __name__)

PAGE = """
<h2>{{ title }}</h2>
<p>{{ message }}</p>
<form method="post">
  {% if title == "Sign up" %}
  <input name="username" placeholder="Username" required><br>
  {% endif %}
  <input name="email" type="email" placeholder="Email" required><br>
  <input name="password" type="password" placeholder="Password" required><br>
  <button>{{ title }}</button>
</form>
<p><a href="/login/google">Continue with Google</a></p>
<a href="/signup">Sign up</a> | <a href="/login">Log in</a> | <a href="/">Map</a>
"""

class FlaskSessionStorage:
    """Keeps Supabase's temporary Google-login data in the Flask session."""
    def get_item(self, key):
        return session.get(key)

    def set_item(self, key, value):
        # Keep only the temporary code verifier. We save the real login
        # ourselves, which keeps the cookie small.
        if key.endswith("-code-verifier"):
            session[key] = value

    def remove_item(self, key):
        session.pop(key, None)

def new_client():
    # A fresh client each time, so users never share a login
    return create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_KEY"])

def google_client():
    return create_client(
        os.environ["SUPABASE_URL"], os.environ["SUPABASE_KEY"],
        options=ClientOptions(storage=FlaskSessionStorage(), flow_type="pkce"),
    )

def finish_login(client, user, auth_session):
    """Save who is logged in; create their profile row on first login."""
    client.postgrest.auth(auth_session.access_token)  # act as this user

    found = client.table("profiles").select("username").eq("id", user.id).execute()
    if found.data:
        username = found.data[0]["username"]
    else:
        meta = user.user_metadata or {}
        username = (meta.get("username") or meta.get("full_name")
                    or meta.get("name") or f"user-{user.id[:8]}")
        try:
            client.table("profiles").insert({"id": user.id, "username": username}).execute()
        except APIError as e:
            if e.code != "23505":  # 23505 = username already taken
                raise
            username = f"{username}-{user.id[:8]}"
            client.table("profiles").insert({"id": user.id, "username": username}).execute()

    session["user_id"] = user.id
    session["username"] = username
    session["access_token"] = auth_session.access_token
    session["expires_at"] = auth_session.expires_at
    session["refresh_token"] = auth_session.refresh_token

@auth.route("/signup", methods=["GET", "POST"])
def signup():
    message = ""
    if request.method == "POST":
        try:
            new_client().auth.sign_up({
                "email": request.form["email"],
                "password": request.form["password"],
                "options": {"data": {"username": request.form["username"]}},
            })
            message = "Account created. Confirm your email, then log in."
        except AuthError as e:
            message = e.message
    return render_template_string(PAGE, title="Sign up", message=message)

@auth.route("/login", methods=["GET", "POST"])
def login():
    message = ""
    if request.method == "POST":
        client = new_client()
        try:
            result = client.auth.sign_in_with_password({
                "email": request.form["email"],
                "password": request.form["password"],
            })
            finish_login(client, result.user, result.session)
            return redirect("/")
        except AuthError as e:
            message = e.message
    return render_template_string(PAGE, title="Log in", message=message)

@auth.route("/login/google")
def login_google():
    client = google_client()
    res = client.auth.sign_in_with_oauth({
        "provider": "google",
        "options": {"redirect_to": request.host_url + "auth/callback"},
    })
    return redirect(res.url)

@auth.route("/auth/callback")
def auth_callback():
    code = request.args.get("code")
    if not code:  # for example, the student cancelled on Google's page
        return redirect("/login")
    client = google_client()
    try:
        result = client.auth.exchange_code_for_session({"auth_code": code})
    except AuthError:
        return redirect("/login")
    finish_login(client, result.user, result.session)
    return redirect("/")

@auth.route("/logout")
def logout():
    session.clear()
    return redirect("/")