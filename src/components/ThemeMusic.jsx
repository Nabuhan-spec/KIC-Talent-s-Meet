
import { useState } from 'react'
import './ThemeMusic.css'

export default function ThemeMusic() {
  const [playing, setPlaying] = useState(false)

  const toggleMusic = () => {
    setPlaying(prev => !prev)
  }

  return (
    <div className={`theme-music ${playing ? 'is-playing' : ''}`}>

      <div className="mascot">
        <img
          src={playing ? '/mascot-singing.png' : '/mascot.png'}
          alt="IQDAM student mascot"
          className="mascot-image"
        />
        
        {playing && (
          <div className="music-notes" aria-hidden="true">
            <span>♪</span>
            <span>♫</span>
            <span>♪</span>
          </div>
        )}
      </div>

      <button
        type="button"
        className="music-play-button"
        onClick={toggleMusic}
        aria-label={playing ? 'Pause' : 'Play'}
      >
        {playing ? 'Ⅱ' : '▶'}
      </button>

    </div>
  )
}
