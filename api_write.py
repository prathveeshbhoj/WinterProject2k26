from datetime import datetime, timezone
from zoneinfo import ZoneInfo

from flask import Blueprint, jsonify, request, session
from postgrest.exceptions import APIError

from api import public_client
from api_auth import login_required, user_client
from events import get_recommended

api_write = Blueprint("api_write", __name__, url_prefix="/api")
CATEGORIES = ["tech", "cultural", "sports", "talk"]
IST = ZoneInfo("Asia/Kolkata")

def bad(message, code=400):
    return jsonify({"error": message}), code

def parse_time(value):
    dt = datetime.fromisoformat(value)
    return dt if dt.tzinfo else dt.replace(tzinfo=IST)

def my_interests(client):
    rows = (client.table("user_interests").select("category")
            .eq("user_id", session["user_id"]).execute().data)
    return [r["category"] for r in rows]

@api_write.route("/bhandaras", methods=["POST"])
@login_required
def submit_bhandara():
    data = request.get_json(silent=True) or {}
    try:
        starts = parse_time(data["starts_at"])
        ends = parse_time(data["ends_at"])
        row = {
            "starts_at": starts.isoformat(),
            "ends_at": ends.isoformat(),
            "food_details": str(data.get("food_details") or "")[:200],
        }
        if data.get("location_id"):
            row["location_id"] = int(data["location_id"])
        elif data.get("latitude") is not None and data.get("longitude") is not None:
            row["latitude"] = float(data["latitude"])
            row["longitude"] = float(data["longitude"])
            row["place_name"] = str(data.get("place_name") or "")[:100]
        else:
            return bad("Send location_id, or latitude and longitude")
    except (KeyError, ValueError, TypeError):
        return bad("Check starts_at, ends_at (ISO times) and the location")

    if ends <= starts or ends <= datetime.now(IST):
        return bad("End time must be after the start time and in the future")
    try:
        user_client().table("bhandaras").insert(row).execute()
    except APIError as e:
        return bad(e.message)
    return jsonify({"message": "Submitted! It will appear after approval."})

@api_write.route("/interests")
@login_required
def get_my_interests():
    return jsonify(my_interests(user_client()))

@api_write.route("/interests", methods=["PUT"])
@login_required
def set_my_interests():
    categories = (request.get_json(silent=True) or {}).get("categories")
    if not isinstance(categories, list):
        return bad("categories must be a list")
    chosen = sorted({c for c in categories if c in CATEGORIES})
    client = user_client()
    client.table("user_interests").delete().eq("user_id", session["user_id"]).execute()
    if chosen:
        client.table("user_interests").insert(
            [{"user_id": session["user_id"], "category": c} for c in chosen]).execute()
    return jsonify(chosen)

@api_write.route("/events/all")
def all_events():
    query = (public_client().table("events")
             .select("id, title, category, starts_at, description, "
                     "locations(name, latitude, longitude)")
             .gte("starts_at", datetime.now(timezone.utc).isoformat())
             .order("starts_at"))
    category = request.args.get("category", "")
    if category in CATEGORIES:
        query = query.eq("category", category)
    return jsonify(query.limit(100).execute().data)

@api_write.route("/events/recommended")
@login_required
def recommended_events():
    client = user_client()
    return jsonify(get_recommended(client, my_interests(client)))