
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { apiPost } from '../api'
import '../styles/Signup.css'

function Signup() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [interests, setInterests] = useState([])
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const categories = [
    { name: 'Sports', value: 'sports', icon: '🏆', description: 'Sports events and competitions' },
    { name: 'Cultural', value: 'cultural', icon: '🎭', description: 'Festivals, music and dance' },
    { name: 'Technology', value: 'tech', icon: '💻', description: 'Hackathons and tech events' },
    { name: 'Talks', value: 'talk', icon: '🎤', description: 'Guest lectures and discussions' },
  ]

  const toggleInterest = (category) => {
    setInterests((current) =>
      current.includes(category)
        ? current.filter((item) => item !== category)
        : [...current, category]
    )
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setMessage('')
    setError('')

    if (interests.length === 0) {
      setError('Please select at least one interest.')
      return
    }

    setLoading(true)

    try {
      const data = await apiPost('/api/signup', {
        username: name,
        email,
        password,
      })

      setMessage(data.message || 'Account created. Check your email to confirm it, then log in.')
      setPassword('')
    } catch (err) {
      setError(err.message || 'Signup failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="signup-page">
      <div className="signup-card">

        <Link to="/" className="signup-logo">
          ✦ Campus<span>Pulse</span>
        </Link>

        <div className="signup-heading">
          <h1>Join Campus Pulse</h1>
          <p>Create your account and stay updated with campus life.</p>
        </div>

        <form onSubmit={handleSubmit}>
          <label htmlFor="name">Full Name</label>
          <input
            id="name"
            type="text"
            placeholder="Enter your full name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />

          <label htmlFor="signup-email">IIT Delhi Email</label>
          <input
            id="signup-email"
            type="email"
            placeholder="Enter your IIT Delhi email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          <label htmlFor="signup-password">Password</label>
          <input
            id="signup-password"
            type="password"
            placeholder="Create a password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={8}
            required
          />

          <div className="interest-heading">
            <h3>What are you interested in?</h3>
            <p>Select the categories you'd like to receive updates about.</p>
          </div>

          <div className="interest-grid">
            {categories.map((category) => (
              <button
                type="button"
                key={category.value}
                className={`interest-option ${
                  interests.includes(category.value) ? 'selected' : ''
                }`}
                onClick={() => toggleInterest(category.value)}
                aria-pressed={interests.includes(category.value)}
              >
                <span className="interest-icon">{category.icon}</span>
                <span className="interest-name">{category.name}</span>
                <span className="interest-description">
                  {category.description}
                </span>
                <span className="interest-check">
                  {interests.includes(category.value) ? '✓' : '+'}
                </span>
              </button>
            ))}
          </div>

          {error && <p className="auth-error">{error}</p>}
          {message && <p className="signup-success">{message}</p>}

          <button type="submit" className="signup-submit" disabled={loading}>
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="signup-switch">
          Already have an account? <Link to="/login">Log in</Link>
        </p>

        <Link to="/" className="signup-back">
          ← Back to homepage
        </Link>
      </div>
    </div>
  )
}

export default Signup
