import uuid
from datetime import datetime, timezone

from flask import Blueprint, jsonify, request, session
from postgrest.exceptions import APIError

from api_auth import login_required, user_client

social = Blueprint("social", __name__, url_prefix="/api")

def parse_uuid(value):
    try:
        return str(uuid.UUID(value))
    except (ValueError, AttributeError, TypeError):
        return None

def bad(message, code=400):
    return jsonify({"error": message}), code

def other_user():
    return parse_uuid((request.get_json(silent=True) or {}).get("user_id"))

# ---------- friends ----------

@social.route("/users/search")
@login_required
def search_users():
    q = request.args.get("q", "").strip()
    if len(q) < 2:
        return jsonify([])
    rows = (user_client().table("profiles").select("id, username")
            .ilike("username", f"%{q}%")
            .neq("id", session["user_id"])
            .order("username").limit(10).execute().data)
    return jsonify(rows)

@social.route("/friends")
@login_required
def friends():
    me = session["user_id"]
    rows = (user_client().table("friendships")
            .select("user_id, friend_id, status, "
                    "sender:profiles!friendships_user_id_fkey(id, username), "
                    "receiver:profiles!friendships_friend_id_fkey(id, username)")
            .execute().data)
    result = {"friends": [], "incoming": [], "outgoing": []}
    for r in rows:
        i_sent = r["user_id"] == me
        person = r["receiver"] if i_sent else r["sender"]
        if r["status"] == "accepted":
            result["friends"].append(person)
        elif i_sent:
            result["outgoing"].append(person)
        else:
            result["incoming"].append(person)
    return jsonify(result)

@social.route("/friends/request", methods=["POST"])
@login_required
def friend_request():
    target = other_user()
    if not target or target == session["user_id"]:
        return bad("Invalid user")
    try:
        user_client().table("friendships").insert(
            {"user_id": session["user_id"], "friend_id": target}).execute()
    except APIError as e:
        if e.code == "23505":
            return bad("Request already exists", 409)
        if e.code == "23503":
            return bad("User not found", 404)
        return bad(e.message)
    return jsonify({"ok": True})

@social.route("/friends/accept", methods=["POST"])
@login_required
def friend_accept():
    sender = other_user()
    if not sender:
        return bad("Invalid user")
    res = (user_client().table("friendships").update({"status": "accepted"})
           .eq("user_id", sender).eq("friend_id", session["user_id"]).execute())
    if not res.data:
        return bad("No pending request from that user", 404)
    return jsonify({"ok": True})

@social.route("/friends/remove", methods=["POST"])
@login_required
def friend_remove():
    other = other_user()
    if not other:
        return bad("Invalid user")
    me = session["user_id"]
    (user_client().table("friendships").delete()
     .or_(f"and(user_id.eq.{me},friend_id.eq.{other}),"
          f"and(user_id.eq.{other},friend_id.eq.{me})")
     .execute())
    return jsonify({"ok": True})

# ---------- messages ----------

@social.route("/messages/<friend_id>")
@login_required
def get_messages(friend_id):
    other = parse_uuid(friend_id)
    if not other:
        return bad("Invalid user")
    me = session["user_id"]
    after = request.args.get("after", type=int)
    query = (user_client().table("messages")
             .select("id, sender_id, body, created_at, read_at")
             .or_(f"and(sender_id.eq.{me},recipient_id.eq.{other}),"
                  f"and(sender_id.eq.{other},recipient_id.eq.{me})"))
    if after:  # only messages newer than the last one the page has
        rows = query.gt("id", after).order("id").limit(100).execute().data
    else:      # first load: the latest 50, oldest first
        rows = query.order("id", desc=True).limit(50).execute().data
        rows.reverse()
    return jsonify(rows)

@social.route("/messages/<friend_id>", methods=["POST"])
@login_required
def send_message(friend_id):
    other = parse_uuid(friend_id)
    if not other:
        return bad("Invalid user")
    body = ((request.get_json(silent=True) or {}).get("body") or "").strip()
    if not 1 <= len(body) <= 1000:
        return bad("Message must be 1 to 1000 characters")
    try:
        row = (user_client().table("messages").insert(
            {"sender_id": session["user_id"], "recipient_id": other, "body": body}
        ).execute().data[0])
    except APIError as e:
        if e.code in ("42501", "23503"):  # not friends, or no such user
            return bad("You can only message your friends", 403)
        return bad(e.message)
    return jsonify(row)

@social.route("/messages/<friend_id>/read", methods=["POST"])
@login_required
def mark_read(friend_id):
    other = parse_uuid(friend_id)
    if not other:
        return bad("Invalid user")
    (user_client().table("messages")
     .update({"read_at": datetime.now(timezone.utc).isoformat()})
     .eq("sender_id", other).eq("recipient_id", session["user_id"])
     .is_("read_at", "null").execute())
    return jsonify({"ok": True})

@social.route("/unread")
@login_required
def unread():
    rows = (user_client().table("messages").select("sender_id")
            .eq("recipient_id", session["user_id"]).is_("read_at", "null")
            .limit(1000).execute().data)
    counts = {}
    for r in rows:
        counts[r["sender_id"]] = counts.get(r["sender_id"], 0) + 1
    return jsonify(counts)