import os

from flask import Blueprint, redirect, render_template_string, request, session
from postgrest.exceptions import APIError
from supabase import create_client
from supabase.client import ClientOptions
from supabase_auth.errors import AuthError

auth = Blueprint("auth", __name__)  # Google login, used by the React app
old_auth = Blueprint("old_auth", __name__, url_prefix="/old")  # plain test pages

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
<a href="/old/signup">Sign up</a> | <a href="/old/login">Log in</a> | <a href="/">Home</a>
"""

def site_url():
    """The public address of the site, without a trailing slash.

    Set SITE_URL in .env (for example http://localhost:5173 while developing, or
    https://your-app.onrender.com online). It is used for the links in emails and
    for the Google login. Without it we fall back to the address of this request.
    """
    configured = os.environ.get("SITE_URL", "").strip().rstrip("/")
    return configured or request.host_url.rstrip("/")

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

@old_auth.route("/signup", methods=["GET", "POST"])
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

@old_auth.route("/login", methods=["GET", "POST"])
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
        "options": {"redirect_to": site_url() + "/auth/callback"},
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

@old_auth.route("/logout")
def logout():
    session.clear()
    return redirect("/")