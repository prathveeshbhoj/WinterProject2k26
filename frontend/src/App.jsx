
import { useState, useEffect } from 'react'
import { Link, Routes, Route } from 'react-router-dom'
import { apiGet } from './api'
import { useAuth } from './context/AuthContext'
import SiteNavbar from './components/SiteNavbar'
import './App.css'

import Login from './pages/LoginPage'
import Signup from './pages/Signup'
import SubmitBhandara from './pages/SubmitBhandara'
import SubmitEvent from './pages/SubmitEvent'
import Bhandaras from './pages/Bhandaras'
import MySubmissions from './pages/MySubmissions'
import EventPreferences from './pages/EventPreferences'

// Sample campus locations
const campusPlaces = [
  {
    id: 1,
    name: 'Main Building',
    description: 'Administrative and academic centre',
  },
  {
    id: 2,
    name: 'Central Library',
    description: 'Library and study spaces',
  },
  {
    id: 3,
    name: 'Student Activity Centre',
    description: 'Student activities and facilities',
  },
  {
    id: 4,
    name: 'Sports Complex',
    description: 'Sports and recreation',
  },
]

const categoryLabels = {
  tech: 'TECHNOLOGY',
  cultural: 'CULTURAL',
  sports: 'SPORTS',
  talk: 'TALKS',
}

function formatTime(date) {
  if (!date) return ''

  return new Date(date).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  })
}

function Home() {
  const { isAuthenticated } = useAuth()

  const [searchQuery, setSearchQuery] = useState('')

  const [bhandaras, setBhandaras] = useState([])
  const [bhandarasLoading, setBhandarasLoading] = useState(true)

  const [events, setEvents] = useState([])
  const [eventsLoading, setEventsLoading] = useState(true)

  const [recommendedEvents, setRecommendedEvents] = useState([])
  const [recommendedLoading, setRecommendedLoading] = useState(false)

  useEffect(() => {
    async function fetchBhandaras() {
      try {
        const data = await apiGet('/api/bhandaras')
        setBhandaras(data)
      } catch (error) {
        console.error('Could not fetch bhandaras:', error)
      } finally {
        setBhandarasLoading(false)
      }
    }

    async function fetchEvents() {
      try {
        const data = await apiGet('/api/events/all')
        setEvents(data)
      } catch (error) {
        console.error('Could not fetch events:', error)
      } finally {
        setEventsLoading(false)
      }
    }

    fetchBhandaras()
    fetchEvents()
  }, [])

  // Fetch personalized recommendations when the user is logged in
  useEffect(() => {
    if (!isAuthenticated) {
      setRecommendedEvents([])
      setRecommendedLoading(false)
      return
    }

    async function fetchRecommendedEvents() {
      setRecommendedLoading(true)

      try {
        const data = await apiGet('/api/events/recommended')
        setRecommendedEvents(
          Array.isArray(data) ? data : data.events || []
        )
      } catch (error) {
        console.error('Could not fetch recommended events:', error)
        setRecommendedEvents([])
      } finally {
        setRecommendedLoading(false)
      }
    }

    fetchRecommendedEvents()
  }, [isAuthenticated])

  const query = searchQuery.trim().toLowerCase()

  const filteredBhandaras = bhandaras.filter((item) =>
    `${item.place?.name || ''} ${item.food || ''}`
      .toLowerCase()
      .includes(query)
  )

  const filteredEvents = events.filter((item) =>
    `${item.title} ${item.category} ${item.description} ${item.place?.name || ''}`
      .toLowerCase()
      .includes(query)
  )

  const filteredRecommendedEvents = recommendedEvents.filter((item) =>
    `${item.title} ${item.category} ${item.description} ${item.place?.name || ''}`
      .toLowerCase()
      .includes(query)
  )

  const filteredPlaces = campusPlaces.filter((item) =>
    `${item.name} ${item.description}`.toLowerCase().includes(query)
  )

  const handleSearch = (event) => {
    event.preventDefault()
    document.getElementById('bhandaras')?.scrollIntoView({
      behavior: 'smooth',
    })
  }

  const chooseSearch = (value) => {
    setSearchQuery(value)
    document.getElementById('bhandaras')?.scrollIntoView({
      behavior: 'smooth',
    })
  }

  return (
    <div className="app">
      <SiteNavbar />

      <main>
        {/* HERO */}
        <section className="hero" id="home">
          <div className="hero-content">
            <span className="hero-tag">
              ✦ YOUR IIT DELHI CAMPUS COMPANION
            </span>

            <h1>
              Campus life,
              <br />
              <span>never missed.</span>
            </h1>

            <p>
              Discover bhandaras, explore campus events,
              and stay connected with everything happening
              around IIT Delhi.
            </p>

            <form className="search-box" onSubmit={handleSearch}>
              <span>⌕</span>
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search events, bhandaras, locations..."
              />
              <button type="submit">Search</button>
            </form>

            <div className="popular-searches">
              <span>Popular:</span>

              <button type="button" onClick={() => chooseSearch('bhandara')}>
                Bhandaras
              </button>

              <button type="button" onClick={() => chooseSearch('tech')}>
                Tech Events
              </button>

              <button type="button" onClick={() => chooseSearch('cultural')}>
                Cultural Fests
              </button>

              <button type="button" onClick={() => chooseSearch('sports')}>
                Sports
              </button>

              {query && (
                <button type="button" onClick={() => setSearchQuery('')}>
                  Clear search
                </button>
              )}
            </div>
          </div>
        </section>

        {/* QUICK ACCESS */}
        <section className="quick-access section">
          <div className="container">
            <div className="section-header">
              <div>
                <h2 className="section-title">Explore Campus</h2>
                <p className="section-subtitle">
                  Everything you need, just a click away.
                </p>
              </div>
            </div>

            <div className="quick-grid">
              <a href="#events" className="quick-card">
                <div className="quick-icon">📅</div>
                <h3>Happening Today</h3>
                <p>See what's happening around campus today.</p>
              </a>

              <a href="#bhandaras" className="quick-card">
                <div className="quick-icon">🍽️</div>
                <h3>Food Around Campus</h3>
                <p>Find recently reported bhandaras and food spots.</p>
              </a>

              <a href="#events" className="quick-card">
                <div className="quick-icon">🎉</div>
                <h3>Upcoming Events</h3>
                <p>Stay updated on events happening this week.</p>
              </a>

              <a href="#campus-map" className="quick-card">
                <div className="quick-icon">🧭</div>
                <h3>Explore IIT Delhi</h3>
                <p>Discover places and facilities across campus.</p>
              </a>
            </div>
          </div>
        </section>

        {/* BHANDARAS */}
        <section className="section bhandara-section" id="bhandaras">
          <div className="container">
            <div className="section-header">
              <div>
                <span className="hero-tag">CAMPUS FOOD UPDATES</span>
                <h2 className="section-title">Bhandaras around campus</h2>
                <p className="section-subtitle">
                  Find out where food is being served around IIT Delhi.
                </p>
              </div>

              <Link to="/submit-bhandara" className="section-action-button">
                + Report a Bhandara
              </Link>
            </div>

            {bhandarasLoading ? (
              <p className="empty-message">Loading bhandaras...</p>
            ) : filteredBhandaras.length === 0 ? (
              <p className="empty-message">
                No matching bhandaras found.
              </p>
            ) : (
              <div className="bhandara-list">
                {filteredBhandaras.slice(0, 3).map((item) => (
                  <div className="bhandara-card" key={item.id}>
                    <div className="bhandara-details">
                      <h3>{item.place.name}</h3>
                      <p>{item.food || 'Food details not provided.'}</p>

                      <p>
                        {new Date(item.starts_at).toLocaleString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                        {' – '}
                        {new Date(item.ends_at).toLocaleString('en-IN', {
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </p>

                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${item.place.latitude},${item.place.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="map-link"
                      >
                        📍 Get Directions ↗
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {!bhandarasLoading && filteredBhandaras.length > 3 && (
              <div className="view-all-bhandaras">
                <Link to="/bhandaras" className="section-action-button">
                  View All Bhandaras →
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* PERSONALIZED RECOMMENDATIONS */}
        {isAuthenticated && (
          <section className="section events-section" id="recommended">
            <div className="container">
              <div className="section-header">
                <div>
                  <span className="hero-tag">PICKED FOR YOU</span>
                  <h2 className="section-title">Recommended for You</h2>
                  <p className="section-subtitle">
                    Campus events based on your interests.
                  </p>
                </div>

                <Link
                  to="/event-preferences"
                  className="section-action-button"
                >
                  ⚙ Edit Interests
                </Link>
              </div>

              {recommendedLoading ? (
                <p className="empty-message">
                  Finding events for you...
                </p>
              ) : filteredRecommendedEvents.length === 0 ? (
                <p className="empty-message">
                  No matching recommendations right now.
                  Try changing your interests or check back later.
                </p>
              ) : (
                <div className="events-grid">
                  {filteredRecommendedEvents.map((item) => {
                    const eventDate = new Date(item.starts_at)

                    return (
                      <div className="event-card" key={item.id}>
                        <div className="event-date">
                          <span>
                            {eventDate.toLocaleDateString('en-IN', {
                              month: 'short',
                            }).toUpperCase()}
                          </span>
                          <strong>{eventDate.getDate()}</strong>
                        </div>

                        <div className="event-info">
                          <span className="event-category">
                            {categoryLabels[item.category] || item.category.toUpperCase()}
                          </span>

                          <h3>{item.title}</h3>
                          <p>{item.description}</p>

                          <div className="event-meta">
                            <span>🕒 {formatTime(item.starts_at)}</span>
                            <span>
                              📍 {item.place?.name || 'Location not specified'}
                            </span>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {/* ALL EVENTS */}
        <section className="section events-section" id="events">
          <div className="container">
            <div className="section-header">
              <div>
                <span className="hero-tag">WHAT'S HAPPENING</span>
                <h2 className="section-title">Campus events</h2>
                <p className="section-subtitle">
                  Discover activities, competitions and gatherings around IIT Delhi.
                </p>
              </div>

              <Link to="/submit-event" className="section-action-button">
                + Submit an Event
              </Link>
            </div>

            {eventsLoading ? (
              <p className="empty-message">Loading events...</p>
            ) : filteredEvents.length === 0 ? (
              <p className="empty-message">
                No matching events found.
              </p>
            ) : (
              <div className="events-grid">
                {filteredEvents.map((item) => {
                  const eventDate = new Date(item.starts_at)

                  return (
                    <div className="event-card" key={item.id}>
                      <div className="event-date">
                        <span>
                          {eventDate.toLocaleDateString('en-IN', {
                            month: 'short',
                          }).toUpperCase()}
                        </span>
                        <strong>{eventDate.getDate()}</strong>
                      </div>

                      <div className="event-info">
                        <span className="event-category">
                          {categoryLabels[item.category] || item.category.toUpperCase()}
                        </span>

                        <h3>{item.title}</h3>
                        <p>{item.description}</p>

                        <div className="event-meta">
                          <span>🕒 {formatTime(item.starts_at)}</span>
                          <span>
                            📍 {item.place?.name || 'Location not specified'}
                          </span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </section>

        {/* CAMPUS MAP */}
        <section className="section campus-map-section" id="campus-map">
          <div className="container">
            <div className="section-header">
              <div>
                <span className="hero-tag">FIND YOUR WAY</span>
                <h2 className="section-title">Explore IIT Delhi</h2>
                <p className="section-subtitle">
                  Find important places across the campus.
                </p>
              </div>
            </div>

            <div className="map-content">
              <div className="map-intro">
                <h3>Everything on campus, easier to find.</h3>
                <p>
                  Quickly locate academic buildings, hostels,
                  food spots and other important places.
                </p>

                <a
                  href="https://www.google.com/maps/search/?api=1&query=IIT+Delhi"
                  target="_blank"
                  rel="noreferrer"
                  className="map-main-button"
                >
                  Open IIT Delhi on Google Maps ↗
                </a>
              </div>

              <div className="map-places">
                {filteredPlaces.map((place) => (
                  <a
                    key={place.id}
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      `${place.name} IIT Delhi`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="map-place"
                  >
                    <span>📍</span>
                    <div>
                      <h4>{place.name}</h4>
                      <p>{place.description}</p>
                    </div>
                    <span className="place-arrow">↗</span>
                  </a>
                ))}

                {filteredPlaces.length === 0 && (
                  <p className="empty-message">
                    No matching campus locations found.
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="footer">
        <div className="container">
          <div className="footer-content">
            <div className="footer-brand">
              <h2>✦ Campus<span>Pulse</span></h2>
              <p>
                Your companion to everything happening
                around IIT Delhi.
              </p>
            </div>

            <div className="footer-links">
              <h3>Explore</h3>
              <a href="#home">Home</a>
              <a href="#bhandaras">Bhandaras</a>
              <a href="#events">Events</a>
              <a href="#campus-map">Campus Map</a>
            </div>

            <div className="footer-links">
              <h3>About</h3>
              <a href="#home">About Campus Pulse</a>
              <a href="#home">Contact</a>
              <a href="#home">Share Feedback</a>
            </div>
          </div>

          <div className="footer-bottom">
            <p>© 2026 Campus Pulse. Made for the IIT Delhi community.</p>
          </div>
        </div>
      </footer>
    </div>
  )
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/submit-bhandara" element={<SubmitBhandara />} />
      <Route path="/submit-event" element={<SubmitEvent />} />
      <Route path="/bhandaras" element={<Bhandaras />} />
      <Route path="/my-submissions" element={<MySubmissions />} />
      <Route path="/event-preferences" element={<EventPreferences />} />
    </Routes>
  )
}

export default App
