
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Utensils,
  CalendarDays,
  MapPin,
  Clock,
  Trash2,
  RefreshCw,
} from 'lucide-react'
import { apiGet, apiDelete } from '../api'
import '../styles/MySubmissions.css'

function formatDateTime(value) {
  if (!value) return 'Not specified'

  return new Date(value).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function Status({ hidden }) {
  return (
    <span className={`submission-status ${hidden ? 'pending' : 'approved'}`}>
      {hidden ? 'Hidden by admin' : 'Live'}
    </span>
  )
}

function MySubmissions() {
  const [submissions, setSubmissions] = useState({
    bhandaras: [],
    events: [],
  })

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState('')

  async function fetchSubmissions() {
    setLoading(true)
    setError('')

    try {
      const data = await apiGet('/api/my-submissions')
      setSubmissions(data)
    } catch (err) {
      setError(err.message || 'Could not load your submissions.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchSubmissions()
  }, [])

  async function handleDelete(type, id) {
    const confirmed = window.confirm(
      'Are you sure you want to delete this submission?'
    )

    if (!confirmed) return

    const key = `${type}-${id}`
    setDeleting(key)
    setError('')

    try {
      const endpoint =
        type === 'bhandara'
          ? `/api/bhandaras/${id}`
          : `/api/events/${id}`

      await apiDelete(endpoint)

      setSubmissions((current) => ({
        ...current,
        [type === 'bhandara' ? 'bhandaras' : 'events']:
          current[type === 'bhandara' ? 'bhandaras' : 'events'].filter(
            (item) => item.id !== id
          ),
      }))
    } catch (err) {
      setError(err.message || 'Could not delete this submission.')
    } finally {
      setDeleting('')
    }
  }

  const totalCount =
    submissions.bhandaras.length + submissions.events.length

  return (
    <div className="my-submissions-page">
      <div className="my-submissions-container">

        <Link to="/" className="submissions-back">
          ← Back to Campus Pulse
        </Link>

        <div className="my-submissions-heading">
          <span className="submissions-eyebrow">YOUR ACTIVITY</span>
          <h1>My Submissions</h1>
          <p>
            Manage the bhandaras and events you have shared with campus.
          </p>
        </div>

        {loading && (
          <p className="submissions-message">
            Loading your submissions...
          </p>
        )}

        {error && (
          <div className="submissions-error">
            <p>{error}</p>
            <button onClick={fetchSubmissions}>
              <RefreshCw size={16} />
              Try again
            </button>
          </div>
        )}

        {!loading && !error && totalCount === 0 && (
          <div className="submissions-empty">
            <CalendarDays size={38} />
            <h2>You haven't submitted anything yet</h2>
            <p>
              Your submitted bhandaras and events will appear here.
            </p>
            <Link to="/submit-bhandara">
              Report a Bhandara
            </Link>
          </div>
        )}

        {!loading && (
          <>
            <section className="submission-section">
              <div className="submission-section-heading">
                <Utensils size={21} />
                <h2>My Bhandaras</h2>
                <span>{submissions.bhandaras.length}</span>
              </div>

              {submissions.bhandaras.length === 0 ? (
                <p className="no-submissions">
                  You haven't submitted any bhandaras.
                </p>
              ) : (
                <div className="submissions-grid">
                  {submissions.bhandaras.map((item) => (
                    <article className="submission-card" key={item.id}>
                      <div className="submission-card-top">
                        <span className="submission-type">
                          <Utensils size={17} />
                          Bhandara
                        </span>
                        <Status hidden={item.hidden} />
                      </div>

                      <h3>{item.place?.name || 'Unknown location'}</h3>

                      <p className="submission-description">
                        {item.food || 'Food details not provided.'}
                      </p>

                      <div className="submission-detail">
                        <Clock size={15} />
                        <span>
                          {formatDateTime(item.starts_at)}
                          {' – '}
                          {formatDateTime(item.ends_at)}
                        </span>
                      </div>

                      <div className="submission-detail">
                        <MapPin size={15} />
                        <span>{item.place?.name || 'Location unavailable'}</span>
                      </div>

                      <button
                        className="delete-submission-button"
                        onClick={() => handleDelete('bhandara', item.id)}
                        disabled={deleting === `bhandara-${item.id}`}
                      >
                        <Trash2 size={16} />
                        {deleting === `bhandara-${item.id}`
                          ? 'Deleting...'
                          : 'Delete submission'}
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="submission-section">
              <div className="submission-section-heading">
                <CalendarDays size={21} />
                <h2>My Events</h2>
                <span>{submissions.events.length}</span>
              </div>

              {submissions.events.length === 0 ? (
                <p className="no-submissions">
                  You haven't submitted any events.
                </p>
              ) : (
                <div className="submissions-grid">
                  {submissions.events.map((item) => (
                    <article className="submission-card" key={item.id}>
                      <div className="submission-card-top">
                        <span className="submission-type">
                          <CalendarDays size={17} />
                          {item.category}
                        </span>
                        <Status hidden={item.hidden} />
                      </div>

                      <h3>{item.title}</h3>

                      <p className="submission-description">
                        {item.description || 'No description provided.'}
                      </p>

                      <div className="submission-detail">
                        <Clock size={15} />
                        <span>{formatDateTime(item.starts_at)}</span>
                      </div>

                      {item.place && (
                        <div className="submission-detail">
                          <MapPin size={15} />
                          <span>{item.place.name}</span>
                        </div>
                      )}

                      <button
                        className="delete-submission-button"
                        onClick={() => handleDelete('event', item.id)}
                        disabled={deleting === `event-${item.id}`}
                      >
                        <Trash2 size={16} />
                        {deleting === `event-${item.id}`
                          ? 'Deleting...'
                          : 'Delete submission'}
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

      </div>
    </div>
  )
}

export default MySubmissions
