
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CalendarDays,
  Clock,
  MapPin,
  CalendarPlus,
} from 'lucide-react'
import { apiGet, apiPost } from '../api'
import '../styles/SubmitEvent.css'

const categories = [
  { label: 'Technical', value: 'tech' },
  { label: 'Cultural', value: 'cultural' },
  { label: 'Sports', value: 'sports' },
  { label: 'Talks', value: 'talk' },
]

function SubmitEvent() {
  const [formData, setFormData] = useState({
    title: '',
    category: '',
    description: '',
    date: '',
    startTime: '',
    endTime: '',
    locationId: '',
  })

  const [locations, setLocations] = useState([])
  const [loadingLocations, setLoadingLocations] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)

  useEffect(() => {
    async function fetchLocations() {
      try {
        const data = await apiGet('/api/locations')
        setLocations(data)
      } catch (err) {
        setMessage(err.message || 'Could not load campus locations.')
        setError(true)
      } finally {
        setLoadingLocations(false)
      }
    }

    fetchLocations()
  }, [])

  const handleChange = (event) => {
    const { name, value } = event.target

    setFormData((current) => ({
      ...current,
      [name]: value,
    }))

    setMessage('')
    setError(false)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    setMessage('')
    setError(false)

    if (!formData.locationId) {
      setMessage('Please select an event location.')
      setError(true)
      return
    }

    const startsAt = new Date(
      `${formData.date}T${formData.startTime}:00`
    )

    const endsAt = new Date(
      `${formData.date}T${formData.endTime}:00`
    )

    if (endsAt <= startsAt) {
      setMessage('End time must be after start time.')
      setError(true)
      return
    }

    if (startsAt <= new Date()) {
      setMessage('Please select a future date and time.')
      setError(true)
      return
    }

    setSubmitting(true)

    try {
      const result = await apiPost('/api/events', {
        title: formData.title.trim(),
        category: formData.category,
        description: formData.description.trim(),
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString(),
        location_id: Number(formData.locationId),
      })

      setMessage(result.message || 'Event submitted successfully!')
      setError(false)

      setFormData({
        title: '',
        category: '',
        description: '',
        date: '',
        startTime: '',
        endTime: '',
        locationId: '',
      })
    } catch (err) {
      setMessage(err.message || 'Could not submit event. Please try again.')
      setError(true)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="event-submit-page">
      <div className="event-submit-container">

        <Link to="/" className="event-submit-back">
          ← Back to Campus Pulse
        </Link>

        <div className="event-submit-heading">
          <div className="event-submit-icon">
            <CalendarPlus size={27} />
          </div>

          <h1>Submit an Event</h1>

          <p>
            Share an upcoming event with the IIT Delhi community.
          </p>
        </div>

        <form className="event-submit-form" onSubmit={handleSubmit}>

          <div className="event-form-field">
            <label htmlFor="title">Event Title</label>
            <input
              id="title"
              name="title"
              type="text"
              placeholder="Enter the event name"
              value={formData.title}
              onChange={handleChange}
              maxLength={100}
              required
            />
          </div>

          <div className="event-form-field">
            <label htmlFor="category">Event Category</label>
            <select
              id="category"
              name="category"
              value={formData.category}
              onChange={handleChange}
              required
            >
              <option value="">Select a category</option>
              {categories.map((category) => (
                <option key={category.value} value={category.value}>
                  {category.label}
                </option>
              ))}
            </select>
          </div>

          <div className="event-form-field">
            <label htmlFor="description">Event Description</label>
            <textarea
              id="description"
              name="description"
              placeholder="Tell students what the event is about..."
              rows="4"
              value={formData.description}
              onChange={handleChange}
              maxLength={500}
              required
            />
          </div>

          <div className="event-form-row">
            <div className="event-form-field">
              <label htmlFor="date">
                <CalendarDays size={16} /> Date
              </label>
              <input
                id="date"
                name="date"
                type="date"
                min={new Date().toLocaleDateString('en-CA')}
                value={formData.date}
                onChange={handleChange}
                required
              />
            </div>

            <div className="event-form-field">
              <label htmlFor="locationId">
                <MapPin size={16} /> Venue
              </label>
              <select
                id="locationId"
                name="locationId"
                value={formData.locationId}
                onChange={handleChange}
                required
                disabled={loadingLocations || locations.length === 0}
              >
                <option value="">
                  {loadingLocations
                    ? 'Loading locations...'
                    : locations.length === 0
                      ? 'No locations available'
                      : 'Select a venue'}
                </option>

                {locations.map((location) => (
                  <option key={location.id} value={location.id}>
                    {location.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="event-form-row">
            <div className="event-form-field">
              <label htmlFor="startTime">
                <Clock size={16} /> Start Time
              </label>
              <input
                id="startTime"
                name="startTime"
                type="time"
                value={formData.startTime}
                onChange={handleChange}
                required
              />
            </div>

            <div className="event-form-field">
              <label htmlFor="endTime">
                <Clock size={16} /> End Time
              </label>
              <input
                id="endTime"
                name="endTime"
                type="time"
                value={formData.endTime}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          {message && (
            <p
              className="event-form-message"
              role="status"
              style={{ color: error ? '#dc2626' : '#16a34a' }}
            >
              {message}
            </p>
          )}

          <button
            type="submit"
            className="event-submit-button"
            disabled={submitting || loadingLocations || locations.length === 0}
          >
            {submitting ? 'Submitting...' : 'Submit Event'}
          </button>

          <p className="event-submit-note">
            Please make sure all event details are accurate.
          </p>

        </form>
      </div>
    </div>
  )
}

export default SubmitEvent
