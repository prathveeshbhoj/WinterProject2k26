# Campus Pulse

A campus app for IIT Delhi: a bhandara tracker, events with personalised recommendations,
friends and messaging.

- `frontend/`: the website (React + Vite)
- the Python files in this folder: the backend (Flask + Supabase). See `API.md` for every endpoint.

## First-time setup (Mac/Linux)

```
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cd frontend && npm install && cd ..
```

Create a `.env` file in this folder:

```
SUPABASE_URL=ask the backend owner
SUPABASE_KEY=publishable key only
FLASK_SECRET_KEY=any long random text
SITE_URL=http://localhost:5173
```

Never commit `.env`, and never use a key that starts with `sb_secret_`.

## Run it (two terminals)

```
# terminal 1, in this folder
source venv/bin/activate
python web.py

# terminal 2
cd frontend
npm run dev
```

Open http://localhost:5173. The old plain test pages are still at http://127.0.0.1:5001/old/map,
`/old/login` and so on.

## Putting it online (Render)

Flask serves the built React site, so there is one address for everything.

- Build command: `./build.sh`
- Start command: `gunicorn web:app`
- Environment variables: `SUPABASE_URL`, `SUPABASE_KEY`, `FLASK_SECRET_KEY`, `PRODUCTION=1`,
  `SITE_URL=https://your-app.onrender.com` (your real address) and `PYTHON_VERSION` (the version you
  use locally; check with `python --version`). Also set `NODE_VERSION` if the build log complains
  about Node.
- In Supabase, under Authentication, URL Configuration: set Site URL to your real address and add
  `https://your-app.onrender.com/**` (and `http://localhost:5173/**` for development) to Redirect URLs.
- To test the online build on your own computer, run `cd frontend && npm run build`, then
  `python web.py` and open http://127.0.0.1:5001.

## Email confirmation links

The link in the confirmation email lands on `/api/confirm`. Supabase's default email template
puts the login tokens after a `#`, which a server cannot read, so the app then sends the person to
the login page ("your email is confirmed, please log in"). To log them in straight away instead,
edit the **Confirm signup** template in Supabase (Authentication, Emails) so the button links to:

```
{{ .SiteURL }}/api/confirm?token_hash={{ .TokenHash }}&type=email
```
