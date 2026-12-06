const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/

export function getYouTubeVideoId(value) {
  if (typeof value !== 'string' || !value.trim()) return null

  let url
  try {
    url = new URL(value.trim())
  } catch {
    return null
  }

  if (!['http:', 'https:'].includes(url.protocol)) return null

  const hostname = url.hostname.toLowerCase().replace(/^www\./, '')
  let videoId = null

  if (hostname === 'youtu.be') {
    videoId = url.pathname.split('/').filter(Boolean)[0]
  } else if (['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(hostname)) {
    if (url.pathname === '/watch') {
      videoId = url.searchParams.get('v')
    } else {
      const pathParts = url.pathname.split('/').filter(Boolean)
      if (['embed', 'live', 'shorts', 'v'].includes(pathParts[0])) {
        videoId = pathParts[1]
      }
    }
  }

  return videoId && VIDEO_ID_PATTERN.test(videoId) ? videoId : null
}
