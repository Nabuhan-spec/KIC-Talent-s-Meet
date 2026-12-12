
import { useRef, useState } from 'react'
import './ThemeMusic.css'

export default function ThemeMusic() {
  const [playing, setPlaying] = useState(false)
  const audioRef = useRef(null)

  const toggleMusic = async () => {
    const audio = audioRef.current

    if (!audio) return

    if (playing) {
      audio.pause()
      setPlaying(false)
    } else {
      try {
        await audio.play()
        setPlaying(true)
      } catch (error) {
        console.error('Unable to play theme song:', error)
      }
    }
  }

  const handleSongEnd = () => {
    setPlaying(false)
  }

  return (
    <div className={`theme-music ${playing ? 'is-playing' : ''}`}>
      <audio
        ref={audioRef}
        src="/iqdam-theme.mp3"
        preload="none"
        onEnded={handleSongEnd}
      />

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
        aria-label={playing ? 'Pause theme song' : 'Play theme song'}
      >
        {playing ? 'Ⅱ' : '▶'}
      </button>
    </div>
  )
}
