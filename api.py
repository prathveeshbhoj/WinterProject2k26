import os
from datetime import datetime, timezone

from flask import Blueprint, jsonify, request
from supabase import create_client

api_bp = Blueprint("api", __name__, url_prefix="/api")

def public_client():
    return create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_KEY"])

@api_bp.route("/locations")
def locations():
    q = request.args.get("q", "").strip()
    kind = request.args.get("type", "")

    query = public_client().table("locations").select("id, name, type, latitude, longitude")
    if q:
        query = query.ilike("name", f"%{q}%")  # ignores upper/lowercase
    if kind:
        query = query.eq("type", kind)

    return jsonify(query.order("name").execute().data)

@api_bp.route("/bhandaras")
def bhandaras():
    now = datetime.now(timezone.utc)
    rows = (public_client().table("bhandaras")
            .select("id, starts_at, ends_at, food_details, latitude, longitude, "
                    "place_name, locations(name, latitude, longitude)")
            .eq("approved", True)
            .gt("ends_at", now.isoformat())
            .order("starts_at")
            .execute().data)

    result = []
    for b in rows:
        place = b["locations"] or {
            "name": b["place_name"] or "Pinned spot",
            "latitude": b["latitude"],
            "longitude": b["longitude"],
        }
        result.append({
            "id": b["id"],
            "place": place,
            "food": b["food_details"],
            "starts_at": b["starts_at"],
            "ends_at": b["ends_at"],
            "ongoing": datetime.fromisoformat(b["starts_at"]) <= now,
        })
    return jsonify(result)