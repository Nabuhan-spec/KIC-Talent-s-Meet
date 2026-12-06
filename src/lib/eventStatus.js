export const getEventEndTime = (event) => {
  if (!event?.event_date) return null

  const start = new Date(event.event_date).getTime()
  if (!Number.isFinite(start)) return null

  const durationMinutes = Number(event.duration_minutes)
  if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) return null

  return start + durationMinutes * 60 * 1000
}

export const getEventState = (event, now = Date.now()) => {
  if (String(event?.status || '').toLowerCase() === 'completed') {
    return 'completed'
  }

  if (!event?.event_date) return 'unscheduled'

  const start = new Date(event.event_date).getTime()
  if (!Number.isFinite(start)) return 'unscheduled'

  if (now < start) return 'upcoming'

  const end = getEventEndTime(event)
  if (end !== null && now >= end) return 'completed'

  return 'ongoing'
}
