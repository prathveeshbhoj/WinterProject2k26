
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Utensils, MapPin, Clock, Plus, RefreshCw } from 'lucide-react'
import { apiGet } from '../api'
import '../styles/Bhandaras.css'

function formatDateTime(value) {
  return new Date(value).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function Bhandaras() {
  const [bhandaras, setBhandaras] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function fetchBhandaras() {
    setLoading(true)
    setError('')

    try {
      const data = await apiGet('/api/bhandaras')
      setBhandaras(data)
    } catch (err) {
      setError(err.message || 'Could not load bhandaras.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchBhandaras()
  }, [])

  return (
    <div className="bhandaras-page">
      <div className="bhandaras-container">
        <div className="bhandaras-header">
          <div>
            <span className="bhandaras-eyebrow">CAMPUS FOOD UPDATES</span>
            <h1>Find a Bhandara</h1>
            <p>Discover what's being served around IIT Delhi.</p>
          </div>

          <Link to="/submit-bhandara" className="add-bhandara-button">
            <Plus size={18} />
            Report Bhandara
          </Link>
        </div>

        {loading && (
          <p className="bhandaras-message">Loading bhandaras...</p>
        )}

        {error && (
          <div className="bhandaras-error">
            <p>{error}</p>
            <button onClick={fetchBhandaras}>
              <RefreshCw size={16} /> Try again
            </button>
          </div>
        )}

        {!loading && !error && bhandaras.length === 0 && (
          <div className="bhandaras-empty">
            <Utensils size={36} />
            <h2>No active bhandaras right now</h2>
            <p>Check back later for food updates around campus.</p>
          </div>
        )}

        {!loading && !error && bhandaras.length > 0 && (
          <div className="bhandara-grid">
            {bhandaras.map((item) => {
              const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${item.place.latitude},${item.place.longitude}`

              return (
                <article className="bhandara-card" key={item.id}>
                  <div className="bhandara-card-top">
                    <span className="bhandara-icon">
                      <Utensils size={21} />
                    </span>

                    <span className={`bhandara-status ${item.ongoing ? 'ongoing' : ''}`}>
                      {item.ongoing ? 'Happening now' : 'Upcoming'}
                    </span>
                  </div>

                  <h2>{item.place.name}</h2>
                  <p className="bhandara-food">{item.food || 'Food details not provided.'}</p>

                  <div className="bhandara-detail">
                    <Clock size={16} />
                    <span>
                      {formatDateTime(item.starts_at)}
                      {' – '}
                      {formatDateTime(item.ends_at)}
                    </span>
                  </div>

                  <div className="bhandara-detail">
                    <MapPin size={16} />
                    <span>{item.place.name}</span>
                  </div>

                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="bhandara-directions"
                  >
                    Get Directions ↗
                  </a>
                </article>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export default Bhandaras
