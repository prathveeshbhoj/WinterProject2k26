import os
from datetime import datetime, timezone
from html import escape

import folium
from dotenv import load_dotenv
from flask import Flask
from supabase import create_client

load_dotenv()
supabase = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_KEY"])

app = Flask(__name__)

@app.route("/")
def home():
    now = datetime.now(timezone.utc).isoformat()
    result = (supabase.table("bhandaras")
        .select("food_details, locations(name, latitude, longitude)")
        .gt("ends_at", now)
        .execute())

    campus_map = folium.Map(location=[28.545, 77.192], zoom_start=16)

    for b in result.data:
        place = b["locations"]
        lat, lng = place["latitude"], place["longitude"]
        link = f"https://www.google.com/maps/dir/?api=1&destination={lat},{lng}"
        popup = (f"<b>{escape(place['name'])}</b><br>"
                 f"{escape(b['food_details'] or '')}<br>"
                 f"<a href='{link}' target='_blank'>Directions</a>")
        folium.Marker([lat, lng], popup=folium.Popup(popup, max_width=250)).add_to(campus_map)

    return campus_map.get_root().render()

if __name__ == "__main__":
    app.run(debug=True, port=5001)