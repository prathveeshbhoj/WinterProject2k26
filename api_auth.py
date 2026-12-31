import os
import secrets
import time
from functools import wraps

from flask import Blueprint, jsonify, redirect, request, session
from supabase import create_client
from supabase_auth.errors import AuthError

from auth import finish_login, new_client, site_url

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
            "options": {
                "data": {"username": data.get("username", "")},
                "email_redirect_to": site_url() + "/api/confirm",
            },
        })
    except AuthError as e:
        return jsonify({"error": e.message}), 400
    return jsonify({"message": "Account created. Check your email to confirm it, then log in."})

@api_auth.route("/resend-confirmation", methods=["POST"])
def resend_confirmation():
    email = str((request.get_json(silent=True) or {}).get("email", "")).strip()
    if not email:
        return jsonify({"error": "Email is required."}), 400
    try:
        new_client().auth.resend({
            "type": "signup",
            "email": email,
            "options": {"email_redirect_to": site_url() + "/api/confirm"},
        })
    except AuthError as e:
        return jsonify({"error": e.message}), 400
    return jsonify({"message": "If the account is eligible, a confirmation email has been sent."})

@api_auth.route("/confirm")
def confirm_email():
    """Where the link in the confirmation email lands. Always ends in a redirect."""
    code = request.args.get("code")
    token_hash = request.args.get("token_hash")
    token_type = request.args.get("type")

    if not code and not (token_hash and token_type):
        # Supabase's default email link confirms the account first and then puts the
        # login tokens after a "#", which a server can never see. So arriving here
        # with nothing usually means the account is confirmed already: ask them to log in.
        return redirect("/login?confirmed=1")

    client = new_client()
    try:
        if code:
            result = client.auth.exchange_code_for_session({"auth_code": code})
        else:
            result = client.auth.verify_otp({"token_hash": token_hash, "type": token_type})
    except AuthError:
        return redirect("/login?confirm=failed")

    finish_login(client, result.user, result.session)
    return redirect("/")

@api_auth.route("/logout", methods=["POST"])
@login_required
def api_logout():
    session.clear()
    return jsonify({"ok": True})