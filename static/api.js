// Helper for talking to the campus app backend. See API.md for the details.
//
//   <script src="/static/api.js"></script>
//   const me = await campus.me();
//
// Every function returns the parsed JSON, or throws an Error whose message is safe
// to show the user. error.status holds the HTTP status (401 = not logged in).

let csrfToken = "";

async function api(path, method = "GET", body = null) {
  const options = { method, headers: { "Content-Type": "application/json" } };
  if (method !== "GET") options.headers["X-CSRF-Token"] = csrfToken;
  if (body) options.body = JSON.stringify(body);

  const res = await fetch("/api" + path, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || "Something went wrong");
    err.status = res.status;
    throw err;
  }
  return data;
}

const campus = {
  // ----- login -----
  async me() {
    const me = await api("/me");
    csrfToken = me.csrf || "";
    return me; // { logged_in, user_id, username, csrf }
  },
  async login(email, password) {
    const result = await api("/login", "POST", { email, password });
    csrfToken = result.csrf;
    return result;
  },
  signup: (username, email, password) => api("/signup", "POST", { username, email, password }),
  logout: () => api("/logout", "POST"),
  loginWithGoogle: () => { window.location.href = "/login/google"; },

  // ----- bhandaras and places -----
  locations: (q = "", type = "") =>
    api(`/locations?q=${encodeURIComponent(q)}&type=${encodeURIComponent(type)}`),
  bhandaras: () => api("/bhandaras"),
  // data: { location_id } or { latitude, longitude, place_name }, plus starts_at, ends_at, food_details
  submitBhandara: (data) => api("/bhandaras", "POST", data),

  // ----- events and interests -----
  events: (category = "") => api(`/events/all?category=${encodeURIComponent(category)}`),
  recommendedEvents: () => api("/events/recommended"),
  // data: { title, category, starts_at, description, ends_at } plus location_id, or latitude,
  // longitude and place_name for a pinned spot. Category "bhandara" is saved as a bhandara:
  // ends_at and a location are required, and description becomes the food details.
  submitEvent: (data) => api("/events", "POST", data),
  interests: () => api("/interests"),
  setInterests: (categories) => api("/interests", "PUT", { categories }),
  imGoing: (eventId) => api(`/events/${eventId}/going`, "POST"),     // { going: true, going_count }
  notGoing: (eventId) => api(`/events/${eventId}/going`, "DELETE"),  // { going: false, going_count }

  // ----- friends -----
  searchUsers: (q) => api(`/users/search?q=${encodeURIComponent(q)}`),
  friends: () => api("/friends"), // { friends, incoming, outgoing }
  requestFriend: (userId) => api("/friends/request", "POST", { user_id: userId }),
  acceptFriend: (senderId) => api("/friends/accept", "POST", { user_id: senderId }),
  removeFriend: (userId) => api("/friends/remove", "POST", { user_id: userId }),

  // ----- messages -----
  // First load: messages(friendId). While polling: messages(friendId, lastMessageId).
  messages: (friendId, afterId = 0) =>
    api(`/messages/${friendId}` + (afterId ? `?after=${afterId}` : "")),
  sendMessage: (friendId, body) => api(`/messages/${friendId}`, "POST", { body }),
  markRead: (friendId) => api(`/messages/${friendId}/read`, "POST"),
  unread: () => api("/unread"), // { friendId: count }

  // ----- my submissions -----
  mySubmissions: () => api("/my-submissions"), // { bhandaras: [...], events: [...] }
  deleteBhandara: (id) => api(`/bhandaras/${id}`, "DELETE"),
  deleteEvent: (id) => api(`/events/${id}`, "DELETE"),
};
