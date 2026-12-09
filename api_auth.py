import os
import secrets
import time
from functools import wraps

from flask import Blueprint, jsonify, request, session
from supabase import create_client
from supabase_auth.errors import AuthError

from auth import finish_login, new_client

api_auth = Blueprint("api_auth", __name__, url_prefix="/api")

def csrf_token():
    if "csrf" not in session:
        session["csrf"] = secrets.token_hex(16)
    return session["csrf"]

def is_logged_in():
    if "access_token" not in session:
        return False
    if time.time() < session.get("expires_at", 0) - 60:
        return True
    refresh = session.get("refresh_token")  # about to expire: renew it
    if not refresh:
        return False
    try:
        res = new_client().auth.refresh_session(refresh)
    except AuthError:
        return False
    session["access_token"] = res.session.access_token
    session["refresh_token"] = res.session.refresh_token
    session["expires_at"] = res.session.expires_at
    return True

def login_required(view):
    @wraps(view)
    def wrapper(*args, **kwargs):
        if not is_logged_in():
            session.clear()
            return jsonify({"error": "login required"}), 401
        if request.method != "GET":
            # blocks forms submitted from other websites
            if request.headers.get("X-CSRF-Token") != session.get("csrf"):
                return jsonify({"error": "bad csrf token"}), 400
        return view(*args, **kwargs)
    return wrapper

def user_client():
    """A Supabase client that acts as the logged-in user."""
    client = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_KEY"])
    client.postgrest.auth(session["access_token"])
    return client

@api_auth.route("/me")
def me():
    if not is_logged_in():
        return jsonify({"logged_in": False})
    return jsonify({"logged_in": True, "user_id": session["user_id"],
                    "username": session["username"], "csrf": csrf_token()})

@api_auth.route("/login", methods=["POST"])
def api_login():
    data = request.get_json(silent=True) or {}
    client = new_client()
    try:
        result = client.auth.sign_in_with_password(
            {"email": data.get("email", ""), "password": data.get("password", "")})
    except AuthError as e:
        return jsonify({"error": e.message}), 401
    finish_login(client, result.user, result.session)
    return jsonify({"username": session["username"], "csrf": csrf_token()})

@api_auth.route("/signup", methods=["POST"])
def api_signup():
    data = request.get_json(silent=True) or {}
    try:
        new_client().auth.sign_up({
            "email": data.get("email", ""),
            "password": data.get("password", ""),
            "options": {"data": {"username": data.get("username", "")}},
        })
    except AuthError as e:
        return jsonify({"error": e.message}), 400
    return jsonify({"message": "Account created. Check your email to confirm it, then log in."})

@api_auth.route("/logout", methods=["POST"])
@login_required
def api_logout():
    session.clear()
    return jsonify({"ok": True})