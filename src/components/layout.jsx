import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { useFest } from '../context/festcontext'
import {
  requestNotificationPermission,
  restorePushSubscription,
  subscribeToPushNotifications
} from '../lib/notifications'

const socialLinks = [
  {
    name: 'Instagram',
    href: 'https://www.instagram.com/aksakic?cnvx=OHZ0a3JmbmllbW5n',
  },
  {
    name: 'YouTube',
    href: 'https://www.youtube.com/@aksastudentunion',
  },
  {
    name: 'Gmail',
    href: 'mailto:kicartsfest2026@gmail.com',
    external: false,
  },
  {
    name: 'Telegram',
    href: 'https://t.me/+C88n-6ADiOw1NTM1',
  },
]

function FooterSocialIcon({ name }) {
  const sharedProps = {
    'aria-hidden': true,
    fill: 'none',
    focusable: false,
    stroke: 'currentColor',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    strokeWidth: 1.6,
    viewBox: '0 0 24 24',
  }

  if (name === 'Instagram') {
    return (
      <svg {...sharedProps}>
        <rect x="3.25" y="3.25" width="17.5" height="17.5" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.65" cy="6.6" r=".8" fill="currentColor" stroke="none" />
      </svg>
    )
  }

  if (name === 'YouTube') {
    return (
      <svg {...sharedProps}>
        <path d="M21 7.2a2.5 2.5 0 0 0-1.75-1.76C17.7 5 12 5 12 5s-5.7 0-7.25.44A2.5 2.5 0 0 0 3 7.2a26 26 0 0 0-.45 4.8A26 26 0 0 0 3 16.8a2.5 2.5 0 0 0 1.75 1.76C6.3 19 12 19 12 19s5.7 0 7.25-.44A2.5 2.5 0 0 0 21 16.8a26 26 0 0 0 .45-4.8A26 26 0 0 0 21 7.2Z" />
        <path d="m10 9 5 3-5 3V9Z" />
      </svg>
    )
  }

  if (name === 'Gmail') {
    return (
      <svg {...sharedProps}>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m4 7 8 6 8-6" />
        <path d="M4 18v-7m16 7v-7" />
      </svg>
    )
  }

  return (
    <svg {...sharedProps}>
      <path d="m21.4 4.2-3.1 15.1c-.2 1-1 1.3-1.8.8l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1L17.7 7c.4-.3-.1-.5-.5-.2L6.6 13.6l-4.9-1.5c-1.1-.3-1.1-1 .2-1.5l18.6-7.2c.9-.3 1.6.2.9.8Z" />
    </svg>
  )
}

export default function Layout() {
  const { settings, isAdmin, teamAccount, loading, initialLoadComplete } = useFest()
  const [menuOpen, setMenuOpen] = useState(false)
  const [notificationStatus, setNotificationStatus] = useState(() => {
    if (!('Notification' in window)) return 'unsupported'
    if (!('PushManager' in window)) return 'unsupported'
    return Notification.permission
  })
  const [installPrompt, setInstallPrompt] = useState(null)
  const [isScrolled, setIsScrolled] = useState(false)

  const appName = 'IQDAM 2K26'
  const showInitialLoader = loading && !initialLoadComplete

  useEffect(() => {
    let active = true
    if (!('Notification' in window)) return undefined

    if (Notification.permission === 'granted') {
      restorePushSubscription()
        .then((isSubscribed) => {
          if (active && !isSubscribed) setNotificationStatus('needs-subscription')
        })
        .catch((error) => {
          console.error('Unable to restore push subscription:', error)
          if (active) setNotificationStatus('needs-subscription')
        })
    }

    return () => {
      active = false
    }
  }, [])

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
    try {
      const permission = await requestNotificationPermission()
      setNotificationStatus(permission)
      if (permission === 'granted') {
        await subscribeToPushNotifications()
        setNotificationStatus('granted')
      }
    } catch (error) {
      console.error('Unable to enable push notifications:', error)
      setNotificationStatus('needs-subscription')
      window.alert(error.message || 'Unable to enable notifications on this device.')
    }
  }

  const installApp = async () => {
    if (!installPrompt) return
    await installPrompt.prompt()
    await installPrompt.userChoice
    setInstallPrompt(null)
  }

  return (
    <div className="site-wrapper" aria-busy={showInitialLoader}>
      {showInitialLoader && (
        <div className="iqdam-loader" role="status" aria-live="polite" aria-atomic="true">
          <div className="iqdam-loader__content">
            <div className="iqdam-loader__mark" aria-hidden="true">
              <img src="/iqdam-symbol.png" alt="" className="iqdam-loader__logo" />
              <span className="iqdam-loader__water" />
            </div>
            <div className="iqdam-loader__identity">
              <strong>IQDAM <span>2K26</span></strong>
              <span>PROGRESS WITH PURPOSE</span>
            </div>
            <p className="iqdam-loader__status">Preparing the festival experience</p>
            <div className="iqdam-loader__progress" aria-hidden="true"><span /></div>
          </div>
        </div>
      )}
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <nav className={`navbar ${isScrolled ? 'navbar-scrolled' : ''}`}>
        <Link to="/" className="brand" onClick={() => setMenuOpen(false)}>
          <img src="/iqdam-symbol.png" alt="" className="brand-logo-img" />
          <span>{appName}</span>
        </Link>

        <div id="primary-navigation" className={`nav-links ${menuOpen ? 'mobile-open' : ''}`}>
          <NavLink to="/" end onClick={() => setMenuOpen(false)}>Home</NavLink>
          <NavLink to="/events" onClick={() => setMenuOpen(false)}>Events</NavLink>
          <NavLink to="/teams" onClick={() => setMenuOpen(false)}>Teams</NavLink>
          <NavLink to="/leaderboard" onClick={() => setMenuOpen(false)}>Leaderboard</NavLink>
          <NavLink to="/officials" onClick={() => setMenuOpen(false)}>Officials</NavLink>
          <NavLink to="/studio" onClick={() => setMenuOpen(false)}>Photo Studio</NavLink>
          <NavLink to="/live" onClick={() => setMenuOpen(false)}>Watch Live</NavLink>
          <NavLink to="/team-login" onClick={() => setMenuOpen(false)}>
            {teamAccount ? 'Team Dashboard' : 'Team Login'}
          </NavLink>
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
              <span className="notification-toggle-label">
                {notificationStatus === 'needs-subscription' ? 'Enable Alerts' : 'Alerts'}
              </span>
            </button>
          )}
          <Link to="/studio" className="nav-button">Photo Studio ↗</Link>
          <button
            type="button"
            className="mobile-menu-toggle"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle Menu"
            aria-controls="primary-navigation"
            aria-expanded={menuOpen}
          >
            {menuOpen ? '✕' : '☰'}
          </button>
        </div>
      </nav>

      <main id="main-content" className="main-content">
        <Outlet />
      </main>

      <footer className="footer">
        <div className="footer-main">
          <div className="footer-identity">
            <Link to="/" className="brand">
              <img src="/iqdam-symbol.png" alt="" className="brand-logo-img" />
              <span>{appName}</span>
            </Link>
            <span className="footer-tagline">PROGRESS WITH PURPOSE</span>
            <p className="footer-description">
              A celebration of talent, ideas, and the people moving forward with purpose.
            </p>
          </div>

          <div className="footer-column">
            <h2 className="footer-heading">Explore</h2>
            <nav className="footer-links" aria-label="Footer navigation">
              <Link to="/events">Events</Link>
              <Link to="/teams">Teams</Link>
              <Link to="/live">Watch Live</Link>
              <Link to="/leaderboard">Leaderboard</Link>
              <Link to="/officials">Officials</Link>
              <Link to="/team-login">{teamAccount ? 'Team Dashboard' : 'Team Login'}</Link>
              <Link to="/admin">{isAdmin ? 'Dashboard' : 'Admin'}</Link>
            </nav>
          </div>

          <div className="footer-column footer-social-column">
            <h2 className="footer-heading">Stay connected</h2>
            <p className="footer-social-copy">Follow the IQDAM experience across our channels.</p>
            <div className="footer-socials">
              {socialLinks.map(({ name, href, external = true }) => (
                <a
                  className="footer-social-link"
                  href={href}
                  key={name}
                  aria-label={name === 'Gmail'
                    ? 'Email kicartsfest2026@gmail.com'
                    : `${name} (opens in a new tab)`}
                  target={external ? '_blank' : undefined}
                  rel={external ? 'noopener noreferrer' : undefined}
                  title={name === 'Gmail' ? 'Email us' : name}
                >
                  <FooterSocialIcon name={name} />
                </a>
              ))}
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} • {settings?.venue || 'COLLEGE ARTS FESTIVAL'}</span>
          <span className="footer-bottom-note">IQDAM 2K26 · KARNATAKA ISLAMIC ACADEMY</span>
        </div>
      </footer>
    </div>
  )
}