import os
import secrets
import time
from datetime import datetime, timezone

from flask import Blueprint, abort, jsonify, redirect, render_template_string, request, session
from supabase import create_client

events_bp = Blueprint("events", __name__)
CATEGORIES = ["tech", "cultural", "sports", "talk"]

PAGE = """
<h2>My interests</h2>
<form method="post">
  <input type="hidden" name="csrf" value="{{ session['csrf'] }}">
  {% for c in categories %}
  <label><input type="checkbox" name="interest" value="{{ c }}"
    {% if c in chosen %}checked{% endif %}> {{ c }}</label><br>
  {% endfor %}
  <button>Save</button>
</form>

<h2>Recommended events</h2>
{% for e in events %}
  <p><b>{{ e.title }}</b> ({{ e.category }})<br>
  {{ e.starts_at }} {% if e.locations %}at {{ e.locations.name }}{% endif %}<br>
  {{ e.description or "" }}</p>
{% else %}
  <p>No matching events yet.</p>
{% endfor %}
<a href="/">Back to map</a>
"""

def logged_in():
    return "access_token" in session and time.time() < session["expires_at"]

def user_client():
    client = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_KEY"])
    client.postgrest.auth(session["access_token"])
    return client

def get_interests(client):
    rows = (client.table("user_interests").select("category")
            .eq("user_id", session["user_id"]).execute().data)
    return [r["category"] for r in rows]

def get_recommended(client, interests):
    if not interests:
        return []
    return (client.table("events")
            .select("id, title, category, starts_at, description, locations(name)")
            .in_("category", interests)
            .gte("starts_at", datetime.now(timezone.utc).isoformat())
            .order("starts_at")
            .execute().data)

@events_bp.route("/events", methods=["GET", "POST"])
def events_page():
    if not logged_in():
        session.clear()
        return redirect("/login")
    client = user_client()

    if request.method == "POST":
        if request.form.get("csrf") != session.get("csrf"):
            abort(400)
        chosen = set(request.form.getlist("interest")) & set(CATEGORIES)
        client.table("user_interests").delete().eq("user_id", session["user_id"]).execute()
        if chosen:
            client.table("user_interests").insert(
                [{"user_id": session["user_id"], "category": c} for c in chosen]
            ).execute()
        return redirect("/old/events")

    session.setdefault("csrf", secrets.token_hex(16))
    interests = get_interests(client)
    return render_template_string(PAGE, categories=CATEGORIES, chosen=interests,
                                  events=get_recommended(client, interests))

@events_bp.route("/api/events")
def events_api():
    if not logged_in():
        return jsonify({"error": "login required"}), 401
    client = user_client()
    return jsonify(get_recommended(client, get_interests(client)))