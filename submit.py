import os
import secrets
import time
from datetime import datetime
from zoneinfo import ZoneInfo

from flask import Blueprint, abort, redirect, render_template_string, request, session
from postgrest.exceptions import APIError
from supabase import create_client

submit_bp = Blueprint("submit", __name__)
IST = ZoneInfo("Asia/Kolkata")

PAGE = """
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>

<h2>Submit a bhandara</h2>
<p>{{ message }}</p>
<form method="post">
  <input type="hidden" name="csrf" value="{{ session['csrf'] }}">
  Location:
  <select name="location_id" id="location">
    <option value="">Pin on the map</option>
    {% for place in places %}
    <option value="{{ place.id }}">{{ place.name }}</option>
    {% endfor %}
  </select>
  <p>Or click the map to drop a pin:</p>
  <div id="map" style="height:350px;max-width:600px"></div>
  <input type="hidden" name="latitude" id="lat">
  <input type="hidden" name="longitude" id="lng">
  Name of pinned spot: <input name="place_name" maxlength="100"><br>
  Starts: <input type="datetime-local" name="starts_at" required><br>
  Ends: <input type="datetime-local" name="ends_at" required><br>
  Food: <input name="food_details" maxlength="200"><br>
  <button>Submit</button>
</form>
<a href="/">Back to map</a>

<script>
  const map = L.map("map").setView([28.545, 77.192], 16);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",
              {attribution: "&copy; OpenStreetMap contributors"}).addTo(map);
  let pin;
  map.on("click", function (e) {
    if (pin) pin.setLatLng(e.latlng);
    else pin = L.marker(e.latlng).addTo(map);
    document.getElementById("lat").value = e.latlng.lat;
    document.getElementById("lng").value = e.latlng.lng;
    document.getElementById("location").value = "";
  });
</script>
"""
@submit_bp.route("/submit", methods=["GET", "POST"])
def submit():
    if "access_token" not in session or time.time() > session["expires_at"]:
        session.clear()
        return redirect("/login")

    client = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_KEY"])
    client.postgrest.auth(session["access_token"])  # act as this user
    message = ""

    if request.method == "POST":
        # reject forms that did not come from our page
        if request.form.get("csrf") != session.get("csrf"):
            abort(400)

        starts = datetime.fromisoformat(request.form["starts_at"]).replace(tzinfo=IST)
        ends = datetime.fromisoformat(request.form["ends_at"]).replace(tzinfo=IST)

        if ends <= starts or ends <= datetime.now(IST):
            message = "End time must be after the start time and in the future."
        else:
            location_id = request.form["location_id"]
            row = {
                "starts_at": starts.isoformat(),
                "ends_at": ends.isoformat(),
                "food_details": request.form["food_details"],
            }
            if location_id:
                row["location_id"] = int(location_id)
            elif request.form["latitude"] and request.form["longitude"]:
                row["latitude"] = float(request.form["latitude"])
                row["longitude"] = float(request.form["longitude"])
                row["place_name"] = request.form["place_name"]

            if "location_id" not in row and "latitude" not in row:
                message = "Choose a location or click the map."
            else:
                try:
                    client.table("bhandaras").insert(row).execute()
                    message = "Submitted! It will appear after approval."
                except APIError as e:
                    message = e.message
    session.setdefault("csrf", secrets.token_hex(16))
    places = client.table("locations").select("id, name").order("name").execute().data
    return render_template_string(PAGE, places=places, message=message)