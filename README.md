# Campus app

## Setup (Mac/Linux)
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt

Create a `.env` file:

SUPABASE_URL=ask the backend owner
SUPABASE_KEY=publishable key only
FLASK_SECRET_KEY=any long random text

## Run
python web.py
Open http://127.0.0.1:5001

## API
- GET /api/locations (optional ?q= and ?type=)
- GET /api/bhandaras
- GET /api/events (login required)
