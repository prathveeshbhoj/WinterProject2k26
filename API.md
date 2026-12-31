# Campus app: API guide for the frontend

Everything is JSON. All URLs start with `/api` and are relative to the site address
(`http://localhost:5173` while developing the React app). Errors look like `{"error": "message"}` with a
matching status: 400 bad input, 401 not logged in, 403 not allowed, 404 not found, 409 already exists.

## Running it locally

The website is the React app in `frontend/`. Run it next to the Flask backend, in two terminals:

1. Ask the backend owner for `SUPABASE_URL` and `SUPABASE_KEY` (the publishable key). Make your own
   `FLASK_SECRET_KEY` (any long random text). Put them in a `.env` file in the project root, with
   `SITE_URL=http://localhost:5173`. Never commit `.env`.
2. Terminal 1, in the project root: `python web.py` (see README.md for the first-time setup).
3. Terminal 2: `cd frontend && npm install && npm run dev`, then open `http://localhost:5173`.
4. Open the site at `http://localhost:5173` only. The dev server forwards `/api`, `/login/google`
   and `/auth` to Flask (see `frontend/vite.config.js`), so the login cookie stays on one address.

Everyone on the team shares one development database, so test data is visible to all of you.

**Log in with Google while developing.** Email sign-up needs a confirmation email, and those only
reach a few addresses until the backend owner finishes setting up email sending. The backend owner
must also have `http://localhost:5173/**` in Supabase's Redirect URLs.

The plain HTML examples in `static/` (and the old Flask pages under `/old/...`) still work and show
how each endpoint is used, but the React app is the real website.

## Quick start

```html
<script src="/static/api.js"></script>
<script>
  (async () => {
    const me = await campus.me();            // also stores the CSRF token for you
    if (!me.logged_in) { /* show your login screen */ return; }
    console.log("Hi", me.username);
    const bhandaras = await campus.bhandaras();
  })();
</script>
```

`api.js` wraps every endpoint below. Each function returns the parsed JSON, or throws an `Error`
whose `message` is safe to show the user. `error.status` holds the HTTP status.

## Login

1. On page load, call `GET /api/me`. If `logged_in` is false, show a login screen.
2. Email and password: `POST /api/login`. Google: send the browser to `/login/google`
   (a normal page navigation, not `fetch`). It comes back to `/` when done. Then call `/api/me` again.
3. Every request that is not a GET must send the header `X-CSRF-Token` with the value from
   `/api/me` or `/api/login`. `api.js` does this for you.
4. If any call returns 401, the user is logged out. Show the login screen.
5. Logins are renewed automatically while the user is active.

| Endpoint | Body | Returns |
|---|---|---|
| `GET /api/me` | | `{"logged_in": false}` or `{"logged_in": true, "user_id", "username", "csrf"}` |
| `POST /api/signup` | `{username, email, password}` | `{"message": "..."}` |
| `POST /api/login` | `{email, password}` | `{"username", "csrf"}`, or 401 with a message |
| `POST /api/resend-confirmation` | `{email}` | Sends the confirmation email again. Always answers with a generic message |
| `POST /api/logout` | | `{"ok": true}` |

The link in the confirmation email goes to `/api/confirm`, which logs the user in and redirects to `/`.
If the link can't log them in, it redirects to `/login?confirmed=1` (the account is confirmed, so ask them
to log in) or `/login?confirm=failed` (the link expired or is invalid, so offer to resend it).

## Bhandaras and places

| Endpoint | Login? | Notes |
|---|---|---|
| `GET /api/locations?q=&type=` | no | Campus places. `type` is `hostel`, `lecture_hall`, `department`, `landmark` or `other` |
| `GET /api/bhandaras` | no | Approved bhandaras that have not ended |
| `POST /api/bhandaras` | yes | Submit a new one (below) |

Locations: `[{"id", "name", "type", "latitude", "longitude"}]`

Bhandaras: `[{"id", "place": {"name", "latitude", "longitude"}, "food", "starts_at", "ends_at", "ongoing"}]`
`ongoing` is true once it has started. Times are UTC ISO strings, so show them with `new Date(value)`.

Submit body, using either a saved place or a pinned spot:

```json
{ "location_id": 3, "starts_at": "2026-12-12T19:00", "ends_at": "2026-12-12T21:00", "food_details": "Puri sabzi" }
{ "latitude": 28.545, "longitude": 77.192, "place_name": "Near the library", "starts_at": "...", "ends_at": "..." }
```

Times without a timezone are treated as IST. `food_details` is capped at 200 characters.
New submissions go live straight away. Each user can submit up to 10 per day (the API returns 429 after that).

## Events and interests

Event categories (also used for interests) are `tech`, `cultural`, `sports` and `talk`.
When **submitting**, `bhandara` is accepted too (see below).

| Endpoint | Login? | Notes |
|---|---|---|
| `GET /api/events/all?category=` | no | Approved events that have not ended. `category` is optional |
| `GET /api/events/recommended` | yes | Same, limited to the user's interests |
| `POST /api/events` | yes | Submit an event, or a bhandara (below) |
| `POST /api/events/<id>/going` | yes | "I'm going". Returns `{"going": true, "going_count": n}`. Safe to call twice |
| `DELETE /api/events/<id>/going` | yes | Undo it. Returns `{"going": false, "going_count": n}` |
| `GET /api/interests` | yes | `["tech", "sports"]` |
| `PUT /api/interests` | yes | Body `{"categories": ["tech"]}`. Replaces the list and returns it |

Event: `{"id", "title", "category", "description", "starts_at", "ends_at" (or null), "place": {"name", "latitude", "longitude"} or null, "going_count", "going"}`

`going_count` is how many people said they're going. `going` is whether the logged-in user did
(always false when nobody is logged in). The API only gives counts, never names.
`static/events.html` is a plain working example with the buttons.

Submit body. The location is optional, so leave it out for an online event:

```json
{ "title": "Intro to robotics", "category": "tech", "starts_at": "2026-12-15T17:00",
  "ends_at": "2026-12-15T19:00", "description": "Bring a laptop", "location_id": 3 }
```

Instead of `location_id` you can send `latitude`, `longitude` and `place_name`, as for bhandaras.
`ends_at` is optional. Times without a timezone are treated as IST. The title is capped at 100
characters and the description at 500. New events go live straight away, with the same limit
of 10 per day. `static/submit-event.html` is a plain working example of the form.

**Bhandaras use the same endpoint.** Send `"category": "bhandara"` and it is saved as a bhandara,
so it shows in `GET /api/bhandaras` and on the map, not in the events lists. For a bhandara the
`title` is not needed, `ends_at` and a location (a saved place or a pin) are required, and
`description` is saved as the food details (or send `food_details`). `POST /api/bhandaras` still
works and does the same thing. This means the frontend needs only one "Submit" form.

## My submissions

| Endpoint | Notes |
|---|---|
| `GET /api/my-submissions` | `{"bhandaras": [...], "events": [...]}`: everything this user submitted, newest first (up to 50 of each). `hidden` is true if the backend owner took it down |
| `DELETE /api/bhandaras/<id>` | Delete one of your own bhandaras. 404 if it doesn't exist or isn't yours |
| `DELETE /api/events/<id>` | The same, for events |

Bhandara item: `{"id", "place", "food", "starts_at", "ends_at", "hidden"}`. Event items have the same
fields as in the events lists, plus `hidden`. `static/my-submissions.html` is a plain working example.

## Friends

| Endpoint | Body | Notes |
|---|---|---|
| `GET /api/users/search?q=` | | Usernames containing `q` (at least 2 characters), max 10, excluding you. `[{"id", "username"}]` |
| `GET /api/friends` | | `{"friends": [...], "incoming": [...], "outgoing": [...]}`, each a list of `{id, username}` |
| `POST /api/friends/request` | `{user_id}` | Send a request. 409 if one already exists |
| `POST /api/friends/accept` | `{user_id}` | `user_id` is the **sender's** id, taken from `incoming` |
| `POST /api/friends/remove` | `{user_id}` | Cancel a request, decline one, or unfriend |

## Messages

You can only message accepted friends. Anything else returns 403.

| Endpoint | Notes |
|---|---|
| `GET /api/messages/<friend_id>` | Latest 50, oldest first |
| `GET /api/messages/<friend_id>?after=<id>` | Only messages newer than `<id>` (up to 100) |
| `POST /api/messages/<friend_id>` | Body `{"body": "text"}`, 1 to 1000 characters. Returns the saved message |
| `POST /api/messages/<friend_id>/read` | Marks that friend's messages as read |
| `GET /api/unread` | `{"<friend_id>": count}`. Friends with no unread messages are left out |

Message: `{"id", "sender_id", "body", "created_at", "read_at"}`. A message is yours when
`sender_id` equals `me.user_id`.

New messages arrive by polling. While a chat is open, call
`messages(friendId, lastId)` every 3 seconds or so. Call `unread()` every 10 to 15 seconds
for the badges. Stop polling when the tab is hidden.

## Rules

- **Show message text with `textContent`, never `innerHTML`.** Otherwise someone can send a
  message containing a script that runs in their friend's browser. The same goes for
  usernames, food details and event titles.
- Do not call Supabase directly and do not store tokens yourself. Go through this API.
- Never ask for or use any Supabase key beginning with `sb_secret_`.
- Do not hard-code user ids or the site address. Use relative URLs like `/api/me`.

## How the React app talks to the backend

`frontend/vite.config.js` already forwards `/api`, `/login/google` and `/auth` to Flask, so call the
API with relative URLs (`fetch("/api/me")`) and send cookies (`credentials: "include"`). Online, Flask
serves the built React app itself, so everything lives on one address and nothing else is needed.

Pages the React app owns: `/`, `/login`, `/signup`, `/submit-bhandara`, `/submit-event`, `/bhandaras`,
`/my-submissions`, `/event-preferences`, and any new page you add. The backend never serves a page at
those addresses. Don't create a React route that starts with `/api/` or `/old/`.

## Not built yet

- Editing profiles, uploading pictures, deleting messages.
- Moderation tools. Everything goes live immediately; the backend owner hides a bad submission by
  setting `approved` to false in Supabase.
- Instant message delivery. For now it is polling.
- A map with pins in the React app (the old Flask map is at `/old/map`). The data is in `/api/bhandaras` and `/api/events/all`.
- Friends, messages and "I'm going" screens in the React app. The endpoints above are ready.
