from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from flask import Blueprint, jsonify, request, session
from postgrest.exceptions import APIError

from api import public_client
from api_auth import is_logged_in, login_required, user_client

api_write = Blueprint("api_write", __name__, url_prefix="/api")
EVENT_CATEGORIES = ["tech", "cultural", "sports", "talk"]
IST = ZoneInfo("Asia/Kolkata")
DAILY_LIMIT = 10
EVENT_FIELDS = ("id, title, category, description, starts_at, ends_at, going_count, "
                "latitude, longitude, place_name, locations(name, latitude, longitude)")

def bad(message, code=400):
    return jsonify({"error": message}), code

def json_body():
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}

def parse_time(value):
    dt = datetime.fromisoformat(value)
    return dt if dt.tzinfo else dt.replace(tzinfo=IST)

def my_interests(client):
    rows = (client.table("user_interests").select("category")
            .eq("user_id", session["user_id"]).execute().data)
    return [r["category"] for r in rows]

def shape_event(e):
    if e["locations"]:
        place = e["locations"]
    elif e["latitude"] is not None and e["longitude"] is not None:
        place = {"name": e["place_name"] or "Pinned spot",
                 "latitude": e["latitude"], "longitude": e["longitude"]}
    else:
        place = None
    return {"id": e["id"], "title": e["title"], "category": e["category"],
            "description": e["description"], "starts_at": e["starts_at"],
            "ends_at": e["ends_at"], "place": place,
            "going_count": e["going_count"], "going": False}

def mark_going(client, events):
    """Sets going = True on the events the logged-in user has joined."""
    ids = [e["id"] for e in events]
    joined = set()
    if ids:
        rows = (client.table("event_attendees").select("event_id")
                .eq("user_id", session["user_id"]).in_("event_id", ids).execute().data)
        joined = {r["event_id"] for r in rows}
    for e in events:
        e["going"] = e["id"] in joined
    return events

def upcoming_events(client, categories=None):
    """Approved events that have not ended yet."""
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    query = (client.table("events").select(EVENT_FIELDS)
             .eq("approved", True)
             .or_(f"starts_at.gte.{now},ends_at.gte.{now}")
             .order("starts_at"))
    if categories is not None:
        query = query.in_("category", categories)
    return [shape_event(e) for e in query.limit(100).execute().data]

# ---------- submitting: one form for events and bhandaras ----------

def over_limit(client, table):
    since = (datetime.now(timezone.utc) - timedelta(days=1)).strftime("%Y-%m-%dT%H:%M:%SZ")
    result = (client.table(table).select("id", count="exact")
              .eq("submitted_by", session["user_id"])
              .gte("created_at", since).limit(1).execute())
    return (result.count or 0) >= DAILY_LIMIT

def save(table, row):
    client = user_client()
    if over_limit(client, table):
        return bad(f"You can submit up to {DAILY_LIMIT} per day. Try again tomorrow.", 429)
    try:
        client.table(table).insert(row).execute()
    except APIError as e:
        return bad(e.message)
    return jsonify({"message": "Submitted! It is now live."})

def handle_submission(data):
    allowed = EVENT_CATEGORIES + ["bhandara"]
    category = data.get("category")
    if category not in allowed:
        return bad("category must be one of: " + ", ".join(allowed))

    try:
        starts = parse_time(data["starts_at"])
        ends = parse_time(data["ends_at"]) if data.get("ends_at") else None
        row = {"starts_at": starts.isoformat()}
        if ends:
            row["ends_at"] = ends.isoformat()
        if data.get("location_id"):
            row["location_id"] = int(data["location_id"])
        elif data.get("latitude") is not None and data.get("longitude") is not None:
            row["latitude"] = float(data["latitude"])
            row["longitude"] = float(data["longitude"])
            row["place_name"] = str(data.get("place_name") or "")[:100]
    except (KeyError, ValueError, TypeError):
        return bad("Check starts_at, ends_at (ISO times) and the location")

    now = datetime.now(IST)
    if ends and ends <= starts:
        return bad("End time must be after the start time")

    if category == "bhandara":
        if not ends:
            return bad("A bhandara needs an end time")
        if ends <= now:
            return bad("End time must be in the future")
        if "location_id" not in row and "latitude" not in row:
            return bad("Choose a location or pin one on the map")
        row["food_details"] = str(data.get("food_details") or data.get("description") or "")[:200]
        return save("bhandaras", row)

    title = str(data.get("title") or "").strip()
    if not 1 <= len(title) <= 100:
        return bad("Title must be 1 to 100 characters")
    if starts <= now:
        return bad("Start time must be in the future")
    row.update(title=title, category=category,
               description=str(data.get("description") or "")[:500])
    return save("events", row)

@api_write.route("/events", methods=["POST"])
@login_required
def submit_event():
    return handle_submission(json_body())

@api_write.route("/bhandaras", methods=["POST"])
@login_required
def submit_bhandara():
    data = json_body()
    data["category"] = "bhandara"
    return handle_submission(data)

# ---------- events lists ----------

@api_write.route("/events/all")
def all_events():
    category = request.args.get("category", "")
    categories = [category] if category in EVENT_CATEGORIES else None
    if is_logged_in():
        client = user_client()
        return jsonify(mark_going(client, upcoming_events(client, categories)))
    return jsonify(upcoming_events(public_client(), categories))

@api_write.route("/events/recommended")
@login_required
def recommended_events():
    client = user_client()
    interests = my_interests(client)
    if not interests:
        return jsonify([])
    return jsonify(mark_going(client, upcoming_events(client, interests)))

# ---------- I'm going ----------

def going_response(client, event_id, going):
    rows = client.table("events").select("going_count").eq("id", event_id).execute().data
    return jsonify({"going": going, "going_count": rows[0]["going_count"] if rows else 0})

@api_write.route("/events/<int:event_id>/going", methods=["POST"])
@login_required
def join_event(event_id):
    client = user_client()
    try:
        client.table("event_attendees").insert(
            {"event_id": event_id, "user_id": session["user_id"]}).execute()
    except APIError as e:
        if e.code == "23503":
            return bad("Event not found", 404)
        if e.code != "23505":  # 23505 = already going, which is fine
            return bad(e.message)
    return going_response(client, event_id, True)

@api_write.route("/events/<int:event_id>/going", methods=["DELETE"])
@login_required
def leave_event(event_id):
    client = user_client()
    (client.table("event_attendees").delete()
     .eq("event_id", event_id).eq("user_id", session["user_id"]).execute())
    return going_response(client, event_id, False)

# ---------- interests ----------

@api_write.route("/interests")
@login_required
def get_my_interests():
    return jsonify(my_interests(user_client()))

@api_write.route("/interests", methods=["PUT"])
@login_required
def set_my_interests():
    categories = json_body().get("categories")
    if not isinstance(categories, list):
        return bad("categories must be a list")
    chosen = sorted({c for c in categories if c in EVENT_CATEGORIES})
    client = user_client()
    client.table("user_interests").delete().eq("user_id", session["user_id"]).execute()
    if chosen:
        client.table("user_interests").insert(
            [{"user_id": session["user_id"], "category": c} for c in chosen]).execute()
    return jsonify(chosen)

# ---------- my submissions ----------

def pick_place(row):
    if row["locations"]:
        return row["locations"]
    if row["latitude"] is not None and row["longitude"] is not None:
        return {"name": row["place_name"] or "Pinned spot",
                "latitude": row["latitude"], "longitude": row["longitude"]}
    return None

@api_write.route("/my-submissions")
@login_required
def my_submissions():
    client = user_client()
    me = session["user_id"]
    bhandaras = (client.table("bhandaras")
                 .select("id, starts_at, ends_at, food_details, approved, latitude, "
                         "longitude, place_name, locations(name, latitude, longitude)")
                 .eq("submitted_by", me).order("starts_at", desc=True)
                 .limit(50).execute().data)
    events = (client.table("events").select(EVENT_FIELDS + ", approved")
              .eq("submitted_by", me).order("starts_at", desc=True)
              .limit(50).execute().data)
    return jsonify({
        "bhandaras": [{"id": b["id"], "place": pick_place(b), "food": b["food_details"],
                       "starts_at": b["starts_at"], "ends_at": b["ends_at"],
                       "hidden": not b["approved"]} for b in bhandaras],
        "events": mark_going(client, [{**shape_event(e), "hidden": not e["approved"]}
                                      for e in events]),
    })

def delete_mine(table, row_id):
    result = user_client().table(table).delete().eq("id", row_id).execute()
    if not result.data:
        return bad("Not found, or it isn't yours", 404)
    return jsonify({"ok": True})

@api_write.route("/bhandaras/<int:row_id>", methods=["DELETE"])
@login_required
def delete_bhandara(row_id):
    return delete_mine("bhandaras", row_id)

@api_write.route("/events/<int:row_id>", methods=["DELETE"])
@login_required
def delete_event(row_id):
    return delete_mine("events", row_id)