import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useFest } from '../context/festcontext'
import { getYouTubeVideoId } from '../lib/youtube'

export default function LivePage() {
  const { settings, loading, error } = useFest()
  const liveUrl = settings?.youtube_live_url?.trim() || ''
  const videoId = getYouTubeVideoId(liveUrl)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  return (
    <section className="live-page">
      <header className="live-heading">
        <div className="section-kicker">IQDAM 2K26 · LIVE COVERAGE</div>
        <h1>Watch <span>live.</span></h1>
        <p>Join the festival from wherever you are.</p>
      </header>

      {loading ? (
        <div className="live-message" role="status">Loading the stream…</div>
      ) : error ? (
        <div className="live-message live-message-error" role="alert">
          The stream could not be loaded. Please try again later.
        </div>
      ) : videoId ? (
        <div className="live-content">
          <div className="live-player">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${videoId}`}
              title="IQDAM 2K26 YouTube live stream"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>

          <aside className="live-details">
            <span className="live-platform">YOUTUBE STREAM</span>
            <h2>{settings?.festival_name || 'IQDAM 2K26'}</h2>
            <p>Watch the festival broadcast here, or open the stream directly on YouTube.</p>
            <a
              className="primary-button"
              href={`https://www.youtube.com/watch?v=${videoId}`}
              target="_blank"
              rel="noreferrer"
            >
              Open on YouTube <span aria-hidden="true">↗</span>
            </a>
          </aside>
        </div>
      ) : liveUrl ? (
        <div className="live-message live-message-error" role="alert">
          <h2>Stream link unavailable</h2>
          <p>The configured link is not a supported YouTube video URL. Please contact the organisers.</p>
        </div>
      ) : (
        <div className="live-message">
          <span className="live-platform">STREAM LINK PENDING</span>
          <h2>The broadcast will appear here.</h2>
          <p>Organisers will publish the YouTube stream link before the broadcast begins.</p>
          <Link to="/events" className="secondary-button">Explore Festival Events</Link>
        </div>
      )}
    </section>
  )
}
