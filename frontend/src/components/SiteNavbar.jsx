
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import {
  Sparkles,
  House,
  Utensils,
  CalendarDays,
  MapPinned,
  Compass,
  Menu,
  X,
  ClipboardList,
  SlidersHorizontal
} from 'lucide-react'

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)

  const { user, isAuthenticated, logout } = useAuth()

  const navLinks = [
    { name: 'Home', href: '#home', icon: House },
    { name: 'Bhandaras', href: '#bhandaras', icon: Utensils },
    { name: 'Events', href: '#events', icon: CalendarDays },
    { name: 'Campus Map', href: '#campus-map', icon: MapPinned },
  ]

  async function handleLogout() {
    try {
      await logout()
      setMenuOpen(false)
    } catch (error) {
      alert(error.message || 'Could not log out. Please try again.')
    }
  }

  return (
    <header className="navbar">
      <div className="navbar-container">

        <a href="#home" className="navbar-logo">
          <span className="logo-icon">
            <Sparkles size={23} />
          </span>
          <span>
            Campus<span className="logo-highlight">Pulse</span>
          </span>
        </a>

        <nav className="nav-links">
          {navLinks.map((link) => (
            <a key={link.name} href={link.href} className="nav-link">
              {link.name}
            </a>
          ))}
        </nav>

        <div className="nav-actions">
          {isAuthenticated ? (
            <>
              <Link to="/event-preferences" className="login-link">
                Event Preferences
              </Link>

              <Link to="/my-submissions" className="login-link">
                My Submissions
              </Link>

              <span className="login-link">
                Hi, {user?.username || 'there'}
              </span>

              <button
                type="button"
                className="login-link"
                onClick={handleLogout}
              >
                Log Out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="login-link">
                Login
              </Link>

              <Link to="/signup" className="signup-link">
                Sign Up
              </Link>
            </>
          )}

          <a href="#campus-map" className="explore-button">
            <Compass size={17} />
            Explore Campus
          </a>
        </div>

        <button
          className="mobile-menu-button"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>

      </div>

      {menuOpen && (
        <nav className="mobile-nav">
          {navLinks.map((link) => {
            const Icon = link.icon

            return (
              <a
                key={link.name}
                href={link.href}
                className="mobile-nav-link"
                onClick={() => setMenuOpen(false)}
              >
                <Icon size={18} />
                {link.name}
              </a>
            )
          })}

          {isAuthenticated ? (
            <>
              <Link
                to="/event-preferences"
                className="mobile-nav-link"
                onClick={() => setMenuOpen(false)}
              >
                <SlidersHorizontal size={18} />
                Event Preferences
              </Link>

              <Link
                to="/my-submissions"
                className="mobile-nav-link"
                onClick={() => setMenuOpen(false)}
              >
                <ClipboardList size={18} />
                My Submissions
              </Link>

              <button
                type="button"
                className="mobile-nav-link"
                onClick={handleLogout}
              >
                Log Out
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="mobile-nav-link"
                onClick={() => setMenuOpen(false)}
              >
                Login
              </Link>

              <Link
                to="/signup"
                className="mobile-nav-link"
                onClick={() => setMenuOpen(false)}
              >
                Sign Up
              </Link>
            </>
          )}
        </nav>
      )}
    </header>
  )
}

export default Navbar
