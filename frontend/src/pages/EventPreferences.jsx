import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiGet, apiPut } from '../api'
import { useAuth } from '../context/AuthContext'
import SiteNavbar from '../components/SiteNavbar'
import '../styles/EventPreferences.css'

const categories = [
  { value: 'tech', label: 'Technology', icon: '💻', description: 'Hackathons, coding competitions and tech talks' },
  { value: 'cultural', label: 'Cultural', icon: '🎭', description: 'Festivals, music, dance and performances' },
  { value: 'sports', label: 'Sports', icon: '🏆', description: 'Tournaments, matches and sports activities' },
  { value: 'talk', label: 'Talks', icon: '🎤', description: 'Guest lectures, discussions and seminars' },
]

function EventPreferences() {
  const { isAuthenticated, loading: authLoading } = useAuth()

  const [selected, setSelected] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isAuthenticated) {
      setLoading(false)
      return
    }

    async function fetchPreferences() {
      try {
        const data = await apiGet('/api/interests')
        setSelected(Array.isArray(data) ? data : data.categories || [])
      } catch (err) {
        setError(err.message || 'Could not load your preferences.')
      } finally {
        setLoading(false)
      }
    }

    fetchPreferences()
  }, [isAuthenticated])

  function toggleCategory(category) {
    setSelected((current) =>
      current.includes(category)
        ? current.filter((item) => item !== category)
        : [...current, category]
    )

    setMessage('')
    setError('')
  }

  async function savePreferences() {
    setSaving(true)
    setMessage('')
    setError('')

    try {
      await apiPut('/api/interests', { categories: selected })
      setMessage('Your preferences have been saved!')
    } catch (err) {
      setError(err.message || 'Could not save your preferences.')
    } finally {
      setSaving(false)
    }
  }

  if (authLoading || loading) {
    return (
      <>
        <SiteNavbar />
        <div className="preferences-page">
          <p>Loading your preferences...</p>
        </div>
      </>
    )
  }

  if (!isAuthenticated) {
    return (
      <>
        <SiteNavbar />
        <div className="preferences-page">
          <div className="preferences-container">
            <h1>Choose your interests</h1>
            <p>Please log in to personalize your event recommendations.</p>
            <Link to="/login" className="preferences-save-button">
              Log In
            </Link>
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      <SiteNavbar />

      <main className="preferences-page">
        <div className="preferences-container">
          <span className="hero-tag">PERSONALIZE YOUR CAMPUS EXPERIENCE</span>

          <h1>What interests you?</h1>

          <p className="preferences-description">
            Select the types of events you'd like to discover.
            We'll use your choices to recommend relevant events around IIT Delhi.
          </p>

          <div className="preferences-grid">
            {categories.map((category) => (
              <button
                type="button"
                key={category.value}
                className={`preference-card ${
                  selected.includes(category.value) ? 'selected' : ''
                }`}
                onClick={() => toggleCategory(category.value)}
              >
                <span className="preference-icon">{category.icon}</span>

                <span className="preference-check">
                  {selected.includes(category.value) ? '✓' : ''}
                </span>

                <h3>{category.label}</h3>
                <p>{category.description}</p>
              </button>
            ))}
          </div>

          <p className="preferences-count">
            {selected.length} of 4 interests selected
          </p>

          {message && <p className="preferences-success">{message}</p>}
          {error && <p className="preferences-error">{error}</p>}

          <button
            type="button"
            className="preferences-save-button"
            onClick={savePreferences}
            disabled={saving}
          >
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </main>
    </>
  )
}

export default EventPreferences