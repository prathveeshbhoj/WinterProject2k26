import os

from flask import Blueprint, redirect, render_template_string, request, session
from postgrest.exceptions import APIError
from supabase import create_client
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
<a href="/signup">Sign up</a> | <a href="/login">Log in</a> | <a href="/">Map</a>
"""

def new_client():
    # A fresh client each time, so users never share a login
    return create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_KEY"])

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
            message = "Account created. Confirm your email if asked, then log in."
        except AuthError as e:
            message = e.message
    return render_template_string(PAGE, title="Sign up", message=message)

@auth.route("/login", methods=["GET", "POST"])
def login():
    message = ""
    if request.method == "POST":
        client = new_client()
        try:
            user = client.auth.sign_in_with_password({
                "email": request.form["email"],
                "password": request.form["password"],
            }).user

            found = client.table("profiles").select("username").eq("id", user.id).execute()
            if found.data:
                username = found.data[0]["username"]
            else:
                username = user.user_metadata.get("username") or f"user-{user.id[:8]}"
                try:
                    client.table("profiles").insert({"id": user.id, "username": username}).execute()
                except APIError as e:
                    if e.code != "23505":  # 23505 = already taken
                        raise
                    username = f"{username}-{user.id[:8]}"
                    client.table("profiles").insert({"id": user.id, "username": username}).execute()
            session["access_token"] = client.auth.get_session().access_token
            session["expires_at"] = client.auth.get_session().expires_at
            session["user_id"] = user.id
            session["username"] = username
            return redirect("/")
        except AuthError as e:
            message = e.message
    return render_template_string(PAGE, title="Log in", message=message)

@auth.route("/logout")
def logout():
    session.clear()
    return redirect("/")