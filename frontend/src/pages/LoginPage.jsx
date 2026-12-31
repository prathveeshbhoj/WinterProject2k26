
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { apiPost } from '../api'
import '../styles/Login.css'

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [resending, setResending] = useState(false)

  const { login } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setMessage('')
    setSubmitting(true)

    try {
      await login(email, password)
      navigate('/')
    } catch (err) {
      setError(err.message || 'Login failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleResend = async () => {
    setError('')
    setMessage('')

    if (!email.trim()) {
      setError('Enter your email address first.')
      return
    }

    setResending(true)

    try {
      const data = await apiPost('/api/resend-confirmation', { email })
      setMessage(data.message)
    } catch (err) {
      setError(err.message || 'Could not resend confirmation email.')
    } finally {
      setResending(false)
    }
  }

  const handleGoogleLogin = () => {
    window.location.href = '/login/google'
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <Link to="/" className="auth-logo">
          ✦ Campus<span>Pulse</span>
        </Link>

        <div className="auth-heading">
          <h1>Welcome back!</h1>
          <p>Sign in to stay connected with your campus.</p>
        </div>

        <form onSubmit={handleSubmit}>
          <label htmlFor="email">IIT Delhi Email</label>
          <input
            id="email"
            type="email"
            placeholder="Enter your email address"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            placeholder="Enter your password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />

          {error && <p className="auth-error" role="alert">{error}</p>}
          {message && <p className="signup-success" role="status">{message}</p>}

          <button
            type="submit"
            className="auth-submit"
            disabled={submitting}
          >
            {submitting ? 'Logging in...' : 'Log In'}
          </button>
        </form>

        <button
          type="button"
          className="resend-link"
          onClick={handleResend}
          disabled={resending}
        >
          {resending ? 'Sending...' : 'Resend confirmation email'}
        </button>

        <p className="auth-switch">
          Don't have an account? <Link to="/signup">Sign up</Link>
        </p>

        <button
          type="button"
          className="auth-submit"
          onClick={handleGoogleLogin}
        >
          Continue with Google
        </button>

        <Link to="/" className="back-home">
          ← Back to homepage
        </Link>
      </div>
    </div>
  )
}

export default Login
