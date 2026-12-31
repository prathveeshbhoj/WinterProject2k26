
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Utensils, MapPin, Clock, CalendarDays } from 'lucide-react'
import { apiGet, apiPost } from '../api'
import '../styles/SubmitBhandara.css'

function extractCoordinates(url) {
  try {
    const decoded = decodeURIComponent(url)

    const patterns = [
      /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
      /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
      /[?&](?:q|query|ll)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    ]

    for (const pattern of patterns) {
      const match = decoded.match(pattern)

      if (match) {
        const latitude = Number(match[1])
        const longitude = Number(match[2])

        if (
          latitude >= -90 && latitude <= 90 &&
          longitude >= -180 && longitude <= 180
        ) {
          return { latitude, longitude }
        }
      }
    }
  } catch {
    return null
  }

  return null
}

function SubmitBhandara() {
  const [locationMode, setLocationMode] = useState('dropdown')
  const [location, setLocation] = useState('')
  const [mapLink, setMapLink] = useState('')
  const [locations, setLocations] = useState([])
  const [locationsLoading, setLocationsLoading] = useState(true)

  const [formData, setFormData] = useState({
    food: '',
    date: '',
    startTime: '',
    endTime: '',
  })

  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    async function fetchLocations() {
      try {
        const data = await apiGet('/api/locations')
        setLocations(data)
      } catch (error) {
        setMessage(error.message || 'Could not load campus locations.')
      } finally {
        setLocationsLoading(false)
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
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setMessage('')
    setSuccess(false)

    if (locationMode === 'dropdown' && !location) {
      setMessage('Please select a campus location.')
      return
    }

    if (locationMode === 'map' && !mapLink.trim()) {
      setMessage('Please paste your Google Maps pin link.')
      return
    }

    const coordinates =
      locationMode === 'map' ? extractCoordinates(mapLink.trim()) : null

    if (locationMode === 'map' && !coordinates) {
      setMessage(
        'Could not find coordinates in that link. Please use a full Google Maps URL containing the pin coordinates, not a shortened sharing link.'
      )
      return
    }

    if (!formData.food.trim()) {
      setMessage('Please describe the food being served.')
      return
    }

    const startsAt = new Date(
      `${formData.date}T${formData.startTime}`
    )

    const endsAt = new Date(
      `${formData.date}T${formData.endTime}`
    )

    if (
      Number.isNaN(startsAt.getTime()) ||
      Number.isNaN(endsAt.getTime())
    ) {
      setMessage('Please enter a valid date and time.')
      return
    }

    if (endsAt <= startsAt) {
      setMessage('End time must be after start time.')
      return
    }

    if (endsAt <= new Date()) {
      setMessage('The end time must be in the future.')
      return
    }

    const submission = {
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
      food_details: formData.food.trim(),
    }

    if (locationMode === 'dropdown') {
      submission.location_id = Number(location)
    } else {
      submission.latitude = coordinates.latitude
      submission.longitude = coordinates.longitude
      submission.place_name = 'Pinned campus location'
    }

    setSubmitting(true)

    try {
      const result = await apiPost('/api/bhandaras', submission)

      setSuccess(true)
      setMessage(result.message || 'Bhandara submitted successfully!')

      setFormData({
        food: '',
        date: '',
        startTime: '',
        endTime: '',
      })

      setLocation('')
      setMapLink('')
    } catch (error) {
      setMessage(error.message || 'Could not submit the bhandara.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="bhandara-submit-page">
      <div className="submit-container">

        <Link to="/" className="submit-back">
          ← Back to Campus Pulse
        </Link>

        <div className="submit-heading">
          <div className="submit-icon">
            <Utensils size={27} />
          </div>

          <h1>Report a Bhandara</h1>

          <p>
            Let fellow students know where food is being served
            around IIT Delhi.
          </p>
        </div>

        <form className="submit-form" onSubmit={handleSubmit}>

          <div className="form-field">
            <label>
              <MapPin size={16} />
              Where is the bhandara?
            </label>

            <div className="location-mode-options">
              <button
                type="button"
                className={locationMode === 'dropdown' ? 'active' : ''}
                onClick={() => {
                  setLocationMode('dropdown')
                  setMessage('')
                }}
              >
                Select Location
              </button>

              <button
                type="button"
                className={locationMode === 'map' ? 'active' : ''}
                onClick={() => {
                  setLocationMode('map')
                  setMessage('')
                }}
              >
                Locate on Map
              </button>
            </div>

            {locationMode === 'dropdown' ? (
              <select
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                required
                disabled={locationsLoading}
              >
                <option value="">
                  {locationsLoading
                    ? 'Loading locations...'
                    : 'Choose a campus location'}
                </option>

                {locations.map((place) => (
                  <option key={place.id} value={place.id}>
                    {place.name}
                  </option>
                ))}
              </select>
            ) : (
              <div className="map-picker">
                <p>
                  Open Google Maps, find the exact spot, drop a pin,
                  select Share and copy the full link.
                </p>

                <a
                  href="https://www.google.com/maps/search/?api=1&query=IIT+Delhi"
                  target="_blank"
                  rel="noreferrer"
                  className="maps-open-button"
                >
                  <MapPin size={17} />
                  Open Google Maps ↗
                </a>

                <input
                  type="url"
                  placeholder="Paste your full Google Maps pin link"
                  value={mapLink}
                  onChange={(event) => setMapLink(event.target.value)}
                  required
                />
              </div>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="food">
              <Utensils size={16} />
              What food is being served?
            </label>

            <textarea
              id="food"
              name="food"
              placeholder="Describe the food available, e.g. chole bhature, samosas, sweets, drinks..."
              value={formData.food}
              onChange={handleChange}
              rows="4"
              required
              maxLength={200}
            />
          </div>

          <div className="form-row">
            <div className="form-field">
              <label htmlFor="date">
                <CalendarDays size={16} />
                Date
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

            <div className="form-field">
              <label htmlFor="startTime">
                <Clock size={16} />
                Start Time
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
          </div>

          <div className="form-field">
            <label htmlFor="endTime">
              <Clock size={16} />
              End Time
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

          {message && (
            <p
              className="form-message"
              role="status"
              style={{ color: success ? 'green' : undefined }}
            >
              {message}
            </p>
          )}

          <button
            type="submit"
            className="submit-button"
            disabled={submitting || locationsLoading}
          >
            {submitting ? 'Submitting...' : 'Submit Bhandara'}
          </button>

          <p className="submit-note">
            Please ensure the location, food details and timings are accurate.
          </p>

        </form>
      </div>
    </div>
  )
}

export default SubmitBhandara
