import os
from datetime import datetime, timezone
from html import escape
from pathlib import Path
from zoneinfo import ZoneInfo

from flask import jsonify, session
from auth import auth, old_auth
from flask import send_from_directory
from werkzeug.middleware.proxy_fix import ProxyFix

from api_write import api_write, upcoming_events

import folium
from dotenv import load_dotenv
from flask import Flask
from supabase import create_client

from submit import submit_bp
from events import events_bp
from api import api_bp
from api_auth import api_auth
from social import social

load_dotenv()
supabase = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_KEY"])

app = Flask(__name__)
app.secret_key = os.environ["FLASK_SECRET_KEY"]

# Online, the host sits in front of Flask. ProxyFix makes Flask see the real https address.
app.wsgi_app = ProxyFix(app.wsgi_app, x_proto=1, x_host=1)
# Login cookies only travel over https once PRODUCTION=1 is set (locally it stays off).
app.config["SESSION_COOKIE_SECURE"] = os.environ.get("PRODUCTION") == "1"
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"

app.register_blueprint(auth)        # /login/google and /auth/callback
app.register_blueprint(api_bp)
app.register_blueprint(api_auth)
app.register_blueprint(social)
app.register_blueprint(api_write)

# The old plain test pages live under /old, so the React app owns every other page.
app.register_blueprint(old_auth)                       # /old/login, /old/signup, /old/logout
app.register_blueprint(submit_bp, url_prefix="/old")   # /old/submit
app.register_blueprint(events_bp, url_prefix="/old")   # /old/events

@app.route("/old/submit-event")
def submit_event_page():
    return send_from_directory("static", "submit-event.html")

@app.route("/old/my-submissions")
def my_submissions_page():
    return send_from_directory("static", "my-submissions.html")

IST = ZoneInfo("Asia/Kolkata")

# pin color on the map, and the matching color dot in the legend
PIN_COLORS = {"bhandara": "orange", "tech": "blue", "cultural": "purple",
              "sports": "green", "talk": "cadetblue"}
LEGEND_COLORS = {"bhandara": "#F69730", "tech": "#38AADD", "cultural": "#D252B9",
                 "sports": "#72AF26", "talk": "#436978"}

def when(timestamp):
    return datetime.fromisoformat(timestamp).astimezone(IST).strftime("%d %b, %I:%M %p")

@app.route("/old/map")
def old_map():
    now = datetime.now(timezone.utc).isoformat()
    bhandaras = (supabase.table("bhandaras")
        .select("food_details, ends_at, latitude, longitude, place_name, "
                "locations(name, latitude, longitude)")
        .gt("ends_at", now)
        .execute().data)

    campus_map = folium.Map(location=[28.545, 77.192], zoom_start=16)

    for b in bhandaras:
        if b["locations"]:
            place = b["locations"]
        else:
            place = {"name": b["place_name"] or "Pinned spot",
                     "latitude": b["latitude"], "longitude": b["longitude"]}
        lat, lng = place["latitude"], place["longitude"]
        link = f"https://www.google.com/maps/dir/?api=1&destination={lat},{lng}"
        popup = (f"<b>Bhandara: {escape(place['name'])}</b><br>"
                 f"{escape(b['food_details'] or '')}<br>"
                 f"Until {when(b['ends_at'])}<br>"
                 f"<a href='{link}' target='_blank'>Directions</a>")
        folium.Marker([lat, lng], popup=folium.Popup(popup, max_width=250),
                      icon=folium.Icon(color=PIN_COLORS["bhandara"])).add_to(campus_map)

    for e in upcoming_events(supabase):
        place = e["place"]
        if not place:
            continue  # an event with no location has no pin
        lat, lng = place["latitude"], place["longitude"]
        link = f"https://www.google.com/maps/dir/?api=1&destination={lat},{lng}"
        time_text = when(e["starts_at"])
        if e["ends_at"]:
            time_text += " to " + when(e["ends_at"])
        popup = (f"<b>{escape(e['title'])}</b> ({escape(e['category'])})<br>"
                 f"{escape(place['name'])}<br>"
                 f"{time_text}<br>"
                 f"{escape(e['description'] or '')}<br>"
                 f"{e['going_count']} going<br>"
                 f"<a href='{link}' target='_blank'>Directions</a>")
        folium.Marker([lat, lng], popup=folium.Popup(popup, max_width=250),
                      icon=folium.Icon(color=PIN_COLORS.get(e["category"], "gray"))
                      ).add_to(campus_map)

    # legend
    legend = "".join(
        f"<div><span style='display:inline-block;width:12px;height:12px;border-radius:50%;"
        f"background:{color};margin-right:6px'></span>{name}</div>"
        for name, color in LEGEND_COLORS.items())
    campus_map.get_root().html.add_child(folium.Element(
        f"<div style='position:fixed;bottom:20px;left:10px;z-index:9999;"
        f"background:white;color:black;padding:8px;font-size:13px'>{legend}</div>"))

    # login bar
    if "username" in session:
        bar = f"Hi {escape(session['username'])} | <a href='/old/submit-event'>Submit event</a> | <a href='/old/my-submissions'>My submissions</a> | <a href='/old/logout'>Log out</a>"
    else:
        bar = "<a href='/old/login'>Log in</a> | <a href='/old/signup'>Sign up</a>"
    campus_map.get_root().html.add_child(folium.Element(
        f"<div style='position:fixed;top:10px;right:10px;z-index:9999;"
        f"background:white;color:black;padding:8px'>{bar}</div>"))

    return campus_map.get_root().render()

# ---------- the React website (built into frontend/dist) ----------

FRONTEND_DIST = Path(__file__).parent / "frontend" / "dist"

@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def frontend(path):
    # an API address nobody built, or an old page that doesn't exist: no website page for it
    if path.split("/")[0] in ("api", "old"):
        return jsonify({"error": "not found"}), 404
    if path and (FRONTEND_DIST / path).is_file():
        return send_from_directory(FRONTEND_DIST, path)
    if (FRONTEND_DIST / "index.html").is_file():
        # every other address is a React page (/login, /submit-event, ...)
        return send_from_directory(FRONTEND_DIST, "index.html")
    return ("The website has not been built yet. In the frontend folder, "
            "run: npm install && npm run build", 404)

if __name__ == "__main__":
    app.run(debug=True, port=5001)