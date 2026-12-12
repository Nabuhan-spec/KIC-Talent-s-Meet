import ThemeMusic from '../components/ThemeMusic'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useFest } from '../context/festcontext'
import ConstellationCanvas from '../components/ConstellationCanvas'
import './HomePage.css'


const categories = [
  { name: 'BAKALOORIYA', icon: '🎓', color: 'purple', count: 'BAKALOORIYA Division' },
  { name: 'ULYA', icon: '⚡', color: 'orange', count: 'ULYA Division' },
  { name: 'SANAVIYYA', icon: '🌟', color: 'pink', count: 'SANAVIYYA Division' },
  { name: 'HOUSE', icon: '🏆', color: 'blue', count: 'House Events' },
  { name: 'GENERAL', icon: '🎭', color: 'green', count: 'Open to Everyone' },
]

const features = [
  { icon: '👥', title: 'Our Teams', desc: 'Explore teams, divisions and participating students.', link: '/teams' },
  { icon: '🎤', title: 'Events', desc: 'Discover competitions, categories and event details.', link: '/events' },
  { icon: '🏅', title: 'Leaderboard', desc: 'Follow team scores and competition standings.', link: '/leaderboard' },
  { icon: '📸', title: 'Photo Studio', desc: 'Create your own fest profile picture with custom frames.', link: '/studio' },
]

export default function HomePage() {
  const { settings, teams, announcements, events } = useFest()
  
  const heroRef = useRef(null)

  useEffect(() => {
    const hero = heroRef.current
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (!hero || motionPreference.matches) return undefined

    const handlePointerMove = (event) => {
      const bounds = hero.getBoundingClientRect()
      const x = (event.clientX - bounds.left) / bounds.width - 0.5
      const y = (event.clientY - bounds.top) / bounds.height - 0.5

      hero.querySelectorAll('[data-parallax]').forEach((element) => {
        const depth = Number(element.dataset.parallax)
        element.style.translate = `${x * depth * -22}px ${y * depth * -18}px`
      })
    }

    const resetParallax = () => {
      hero.querySelectorAll('[data-parallax]').forEach((element) => {
        element.style.translate = ''
      })
    }

    hero.addEventListener('pointermove', handlePointerMove, { passive: true })
    hero.addEventListener('pointerleave', resetParallax)

    return () => {
      hero.removeEventListener('pointermove', handlePointerMove)
      hero.removeEventListener('pointerleave', resetParallax)
    }
  }, [])

  const teamOne = teams[0]
  const teamTwo = teams[1]

  return (
    <>
      <ThemeMusic />
      <section className="iqdam-hero" id="home" ref={heroRef}>
        <div className="iqdam-hero__atmosphere" aria-hidden="true" />
        <div className="iqdam-hero__planes" aria-hidden="true">
          <span className="iqdam-hero__plane iqdam-hero__plane--far" />
          <span className="iqdam-hero__plane iqdam-hero__plane--mid" />
          <span className="iqdam-hero__plane iqdam-hero__plane--near" />
        </div>
        <ConstellationCanvas />

        <div className="iqdam-scene" aria-hidden="true">
          <div className="iqdam-scene__horizon" />
          <div className="iqdam-shape iqdam-shape--frame" data-parallax="1.2">
            <span />
          </div>
          <div className="iqdam-shape iqdam-shape--orb" data-parallax="-0.8" />
          <div className="iqdam-shape iqdam-shape--cube" data-parallax="0.6">
            <i /><i /><i /><i /><i /><i />
          </div>
          {settings?.banner_url && (
            <div className="iqdam-poster" data-parallax="1.5">
              <img src={settings.banner_url} alt="" />
            </div>
          )}
        </div>

        <div className="iqdam-hero__content">
          <p className="iqdam-hero__eyebrow">
            <span className="iqdam-hero__signal" aria-hidden="true" />
            PRESENTING IQDAM 2026
          </p>

          <h1 className="iqdam-hero__title">
            <span className="visually-hidden">IQDAM</span>
            <span className="iqdam-hero__letters" aria-hidden="true">
              {'IQDAM'.split('').map((letter, index) => (
                <span className="iqdam-hero__letter" key={`${letter}-${index}`} style={{ '--letter-index': index }}>
                  {letter}
                </span>
              ))}
            </span>
          </h1>

          <p className="iqdam-hero__tagline">PROGRESS WITH PURPOSE</p>
          <p className="iqdam-hero__description">
            In a rapidly changing world, progress must be guided by purpose. Move forward with courage, grow with knowledge, and create meaningful impact.
          </p>

          <div className="iqdam-hero__details" aria-label="Festival details">
            {settings?.event_dates && <span>{settings.event_dates}</span>}
            {settings?.venue && <span>{settings.venue}</span>}
          </div>

          <div className="iqdam-hero__actions">
            <Link to="/events" className="iqdam-hero__button iqdam-hero__button--primary">
              Explore Events <span aria-hidden="true">↗</span>
            </Link>
            <Link to="/leaderboard" className="iqdam-hero__button iqdam-hero__button--secondary">
              View Leaderboard
            </Link>
          </div>
        </div>

        <a className="iqdam-hero__scroll" href="#features">
          <span className="iqdam-hero__scroll-line" aria-hidden="true" />
          <span>DISCOVER THE EXPERIENCE</span>
          <span className="iqdam-hero__scroll-arrow" aria-hidden="true">↓</span>
        </a>
      </section>

      {announcements.length > 0 && (
        <section className="announcements-banner">
          <div className="section-kicker">📢 LATEST ANNOUNCEMENTS</div>
          <div className="announcements-grid">
            {announcements.slice(0, 3).map((item) => (
              <div className="announcement-card" key={item.id}>
                <span className="announcement-date">
                  {new Date(item.created_at).toLocaleDateString()}
                </span>
                <h3>{item.title}</h3>
                <p>{item.content}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="intro-section" id="features">
        <div className="section-kicker">THE EXPERIENCE</div>
        <div className="intro-heading">
          <h2>More than a fest.<br /><span>It's an experience.</span></h2>
          <p>
            Everything you need to experience the festival.
            Meet participants, explore competitions, follow results
            and create memories.
          </p>
        </div>

        <div className="feature-grid">
          {features.map((feature, index) => (
            <Link to={feature.link} className="feature-card" key={feature.title}>
              <div className="feature-top">
                <span className="feature-icon">{feature.icon}</span>
                <span className="feature-number">0{index + 1}</span>
              </div>
              <h3>{feature.title}</h3>
              <p>{feature.desc}</p>
              <span className="feature-arrow">↗</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="events-section" id="events">
        <div className="section-kicker">COMPETE • CREATE • CONQUER</div>
        <div className="section-heading">
          <div>
            <h2>Explore the <span>Events.</span></h2>
            <p>Find your stage. Show the world what you can do.</p>
          </div>
          <span className="section-side-note">FIVE CATEGORIES / {events.length} EVENTS</span>
        </div>

        <div className="category-grid">
          {categories.map((category, index) => {
            const catCount = events.filter((e) => e.category === category.name).length
            return (
              <Link
                to={`/events?category=${encodeURIComponent(category.name)}`}
                className={`category-card ${category.color}`}
                key={category.name}
              >
                <span className="category-number">0{index + 1}</span>
                <span className="category-icon">{category.icon}</span>
                <div>
                  <span className="category-count">
                    {catCount > 0 ? `${catCount} Events` : category.count}
                  </span>
                  <h3>{category.name}</h3>
                </div>
                <span className="category-arrow">↗</span>
              </Link>
            )
          })}
        </div>
      </section>

      <section className="teams-section" id="teams">
        <div className="teams-copy">
          <div className="section-kicker">THE SPIRIT OF COMPETITION</div>
          <h2>Different teams.<br /><span>One battlefield.</span></h2>
          <p>
            Discover the teams, meet their members and follow their
            journey throughout the festival.
          </p>
          <Link to="/teams" className="primary-button">Meet the Teams ↗</Link>
        </div>

        <div className="team-placeholder">
          <div className="team-orb orb-purple">
            {teamOne?.logo_url ? (
              <img src={teamOne.logo_url} alt={teamOne.name} className="orb-logo" />
            ) : (
              <span>{teamOne ? teamOne.name : <>TEAM<br />01</>}</span>
            )}
          </div>
          <div className="team-vs">VS</div>
          <div className="team-orb orb-orange">
            {teamTwo?.logo_url ? (
              <img src={teamTwo.logo_url} alt={teamTwo.name} className="orb-logo" />
            ) : (
              <span>{teamTwo ? teamTwo.name : <>TEAM<br />02</>}</span>
            )}
          </div>
          <span className="team-caption">THE RIVALRY BEGINS</span>
        </div>
      </section>

      <section className="closing-section" id="contact">
        <div className="closing-decoration">✳</div>
        <div className="section-kicker">YOUR MOMENT. YOUR STAGE.</div>
        <h2>Make it<br /><span>unforgettable.</span></h2>
        <p>Create your official festival frame in the Photo Studio or check the live leaderboard.</p>
        <div className="hero-actions" style={{ justifyContent: 'center' }}>
          <Link to="/studio" className="primary-button">Open Photo Studio ↗</Link>
          <Link to="/leaderboard" className="secondary-button">View Leaderboard</Link>
        </div>
      </section>
    </>
  )
}