import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { useFest } from '../context/festcontext'
import { requestNotificationPermission } from '../lib/notifications'

export default function Layout() {
  const { settings, isAdmin } = useFest()
  const [menuOpen, setMenuOpen] = useState(false)
  const [notificationStatus, setNotificationStatus] = useState(() => {
    if (!('Notification' in window)) return 'unsupported'
    return Notification.permission
  })
  const [installPrompt, setInstallPrompt] = useState(null)
  const [isScrolled, setIsScrolled] = useState(false)

  const appName = 'IQDAM 2K26'

  useEffect(() => {
    const updateScrollState = () => setIsScrolled(window.scrollY > 24)

    updateScrollState()
    window.addEventListener('scroll', updateScrollState, { passive: true })
    return () => window.removeEventListener('scroll', updateScrollState)
  }, [])

  useEffect(() => {
    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault()
      setInstallPrompt(event)
    }
    const handleAppInstalled = () => setInstallPrompt(null)

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', handleAppInstalled)

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('appinstalled', handleAppInstalled)
    }
  }, [])

  const enableNotifications = async () => {
    const permission = await requestNotificationPermission()
    setNotificationStatus(permission)
  }

  const installApp = async () => {
    if (!installPrompt) return
    await installPrompt.prompt()
    await installPrompt.userChoice
    setInstallPrompt(null)
  }

  return (
    <div className="site-wrapper">
      <nav className={`navbar ${isScrolled ? 'navbar-scrolled' : ''}`}>
        <Link to="/" className="brand" onClick={() => setMenuOpen(false)}>
          <img src="/iqdam-symbol.png" alt="" className="brand-logo-img" />
          <span>{appName}</span>
        </Link>

        <div className={`nav-links ${menuOpen ? 'mobile-open' : ''}`}>
          <NavLink to="/" end onClick={() => setMenuOpen(false)}>Home</NavLink>
          <NavLink to="/events" onClick={() => setMenuOpen(false)}>Events</NavLink>
          <NavLink to="/teams" onClick={() => setMenuOpen(false)}>Teams</NavLink>
          <NavLink to="/leaderboard" onClick={() => setMenuOpen(false)}>Leaderboard</NavLink>
          <NavLink to="/officials" onClick={() => setMenuOpen(false)}>Officials</NavLink>
          <NavLink to="/studio" onClick={() => setMenuOpen(false)}>Photo Studio</NavLink>
          <NavLink to="/live" onClick={() => setMenuOpen(false)}>Watch Live</NavLink>
          {isAdmin && (
            <NavLink to="/admin" className="admin-pill" onClick={() => setMenuOpen(false)}>
              Admin Panel
            </NavLink>
          )}
        </div>

        <div className="nav-right-actions">
          {installPrompt && (
            <button
              type="button"
              className="pwa-install-button"
              onClick={installApp}
              aria-label="Install IQDAM 2K26"
            >
              <span aria-hidden="true">↓</span>
              <span className="pwa-install-label">Install</span>
            </button>
          )}
          {notificationStatus !== 'unsupported' && notificationStatus !== 'granted' && (
            <button
              type="button"
              className="notification-toggle"
              onClick={enableNotifications}
              title="Enable live festival alerts"
              aria-label="Enable live festival alerts"
            >
              <span aria-hidden="true">🔔</span>
              <span className="notification-toggle-label">Alerts</span>
            </button>
          )}
          <Link to="/studio" className="nav-button">Photo Studio ↗</Link>
          <button
            className="mobile-menu-toggle"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle Menu"
          >
            {menuOpen ? '✕' : '☰'}
          </button>
        </div>
      </nav>

      <main className="main-content">
        <Outlet />
      </main>

      <footer className="footer">
        <div className="footer-identity">
          <Link to="/" className="brand">
            <img src="/iqdam-symbol.png" alt="" className="brand-logo-img" />
            <span>{appName}</span>
          </Link>
          <span className="footer-tagline">PROGRESS WITH PURPOSE</span>
        </div>
        <span>© {new Date().getFullYear()} • {settings?.venue || 'COLLEGE ARTS FESTIVAL'}</span>
        <div className="footer-links">
          <Link to="/live">Watch Live</Link>
          <Link to="/leaderboard">Leaderboard</Link>
          <Link to="/officials">Officials</Link>
          <Link to="/admin">{isAdmin ? 'Dashboard' : 'Admin'}</Link>
        </div>
      </footer>
    </div>
  )
}