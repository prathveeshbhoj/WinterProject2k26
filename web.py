import os
from datetime import datetime, timezone
from html import escape

from flask import session
from auth import auth
from flask import send_from_directory

from api_write import api_write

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
app.register_blueprint(auth)
app.register_blueprint(submit_bp)
app.register_blueprint(events_bp)
app.register_blueprint(api_bp)
app.register_blueprint(api_auth)
app.register_blueprint(social)
app.register_blueprint(api_write)

@app.route("/submit-event")
def submit_event_page():
    return send_from_directory("static", "submit-event.html")

@app.route("/my-submissions")
def my_submissions_page():
    return send_from_directory("static", "my-submissions.html")

@app.route("/")
def home():
    now = datetime.now(timezone.utc).isoformat()
    result = (supabase.table("bhandaras")
        .select("food_details, latitude, longitude, place_name, locations(name, latitude, longitude)")
        .gt("ends_at", now)
        .execute())

    campus_map = folium.Map(location=[28.545, 77.192], zoom_start=16)

    for b in result.data:
        if b["locations"]:
            place = b["locations"]
        else:
            place = {"name": b["place_name"] or "Pinned spot",
                     "latitude": b["latitude"], "longitude": b["longitude"]}
        lat, lng = place["latitude"], place["longitude"]
        link = f"https://www.google.com/maps/dir/?api=1&destination={lat},{lng}"
        popup = (f"<b>{escape(place['name'])}</b><br>"
                 f"{escape(b['food_details'] or '')}<br>"
                 f"<a href='{link}' target='_blank'>Directions</a>")
        folium.Marker([lat, lng], popup=folium.Popup(popup, max_width=250)).add_to(campus_map)

    if "username" in session:
        bar = f"Hi {escape(session['username'])} | <a href='/submit-event'>Submit event</a> | <a href='/my-submissions'>My submissions</a> | <a href='/logout'>Log out</a>"
    else:
        bar = "<a href='/login'>Log in</a> | <a href='/signup'>Sign up</a>"
    campus_map.get_root().html.add_child(folium.Element(
        f"<div style='position:fixed;top:10px;right:10px;z-index:9999;"
        f"background:white;color:black;padding:8px'>{bar}</div>"))
    return campus_map.get_root().render()

if __name__ == "__main__":
    app.run(debug=True, port=5001)