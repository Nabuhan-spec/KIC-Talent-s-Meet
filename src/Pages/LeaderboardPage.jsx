import { useState, useMemo, useEffect, useRef } from 'react'
import { useFest } from '../context/festcontext'

const CATEGORIES = ['All', 'BAKALOORIYA', 'ULYA', 'SANAVIYYA', 'House', 'General']

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Animated number that eases from its previous value to the new one
function CountUp({ value, duration = 900 }) {
  const [display, setDisplay] = useState(0)
  const fromRef = useRef(0)

  useEffect(() => {
    const from = fromRef.current
    const to = Number(value) || 0
    const total = prefersReducedMotion() ? 0 : duration
    const startedAt = performance.now()
    let frame

    const tick = (now) => {
      const progress = total === 0 ? 1 : Math.min((now - startedAt) / total, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      const current = Math.round(from + (to - from) * eased)
      setDisplay(current)
      fromRef.current = current
      if (progress < 1) frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value, duration])

  return <>{display}</>
}

function TeamAvatar({ team, size = 'md' }) {
  if (team.logo_url) {
    return (
      <img
        src={team.logo_url}
        alt={team.name}
        className={`lb-avatar lb-avatar-${size}`}
        loading="lazy"
      />
    )
  }

  const initials = String(team.name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('')

  return (
    <span className={`lb-avatar lb-avatar-${size} lb-avatar-initials`}>
      {initials}
    </span>
  )
}

function MemberAvatar({ member, size = 'md' }) {
  const [failedPhotoUrl, setFailedPhotoUrl] = useState('')
  const name = String(member?.name || '').trim() || '?'
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('')

  if (member?.photo_url && failedPhotoUrl !== member.photo_url) {
    return (
      <img
        src={member.photo_url}
        alt=""
        className={`lb-member-avatar lb-member-avatar-${size}`}
        loading="lazy"
        onError={() => setFailedPhotoUrl(member.photo_url)}
      />
    )
  }

  return (
    <span className={`lb-member-avatar lb-member-avatar-${size} lb-member-avatar-initials`} aria-hidden="true">
      {initials}
    </span>
  )
}

function Medals({ gold, silver, bronze }) {
  return (
    <div className="lb-medals" aria-label={`${gold} first, ${silver} second, ${bronze} third places`}>
      <span className="lb-medal lb-medal-gold" title="First places">{gold}</span>
      <span className="lb-medal lb-medal-silver" title="Second places">{silver}</span>
      <span className="lb-medal lb-medal-bronze" title="Third places">{bronze}</span>
    </div>
  )
}

const positionLabel = (position) => {
  const p = Number(position)
  if (p === 1) return '1st'
  if (p === 2) return '2nd'
  if (p === 3) return '3rd'
  return Number.isFinite(p) ? `${p}th` : '—'
}

const formatEventDate = (value) => {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

export default function LeaderboardPage() {
  const { teams, results, events, members, refreshData } = useFest()
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [search, setSearch] = useState('')
  const [refreshing, setRefreshing] = useState(false)

  const eventById = useMemo(
    () => new Map(events.map((ev) => [ev.id, ev])),
    [events]
  )

  // Results belonging to the selected category
  const scopedResults = useMemo(() => {
    if (selectedCategory === 'All') return results
    return results.filter(
      (r) => eventById.get(r.event_id)?.category === selectedCategory
    )
  }, [results, eventById, selectedCategory])

  // Team totals, sorted by points then gold / silver / bronze
  const teamStandings = useMemo(() => {
    const sorted = teams
      .map((team) => {
        const teamResults = scopedResults.filter((r) => r.team_id === team.id)
        return {
          ...team,
          totalPoints: teamResults.reduce((sum, r) => sum + Number(r.points || 0), 0),
          firstPlaces: teamResults.filter((r) => Number(r.position) === 1).length,
          secondPlaces: teamResults.filter((r) => Number(r.position) === 2).length,
          thirdPlaces: teamResults.filter((r) => Number(r.position) === 3).length,
        }
      })
      .sort(
        (a, b) =>
          b.totalPoints - a.totalPoints ||
          b.firstPlaces - a.firstPlaces ||
          b.secondPlaces - a.secondPlaces ||
          b.thirdPlaces - a.thirdPlaces ||
          String(a.name).localeCompare(String(b.name))
      )

    // Shared rank when teams are fully tied (1, 1, 3 ...)
    return sorted.map((team, index) => {
      const prev = sorted[index - 1]
      const tied =
        prev &&
        prev.totalPoints === team.totalPoints &&
        prev.firstPlaces === team.firstPlaces &&
        prev.secondPlaces === team.secondPlaces &&
        prev.thirdPlaces === team.thirdPlaces
      return { ...team, tied }
    }).reduce((acc, team, index) => {
      const rank = team.tied ? acc[index - 1].rank : index + 1
      acc.push({ ...team, rank })
      return acc
    }, [])
  }, [teams, scopedResults])

  const leaderPoints = teamStandings[0]?.totalPoints || 0
  const hasScores = leaderPoints > 0
  const podium = hasScores ? teamStandings.slice(0, 3) : []

  // Events in this category that have published results
  const eventsWithResults = useMemo(() => {
    const term = search.trim().toLowerCase()
    return events
      .filter((ev) => selectedCategory === 'All' || ev.category === selectedCategory)
      .filter((ev) => !term || String(ev.name || '').toLowerCase().includes(term))
      .map((ev) => ({
        ...ev,
        eventResults: results
          .filter((r) => r.event_id === ev.id)
          .sort((a, b) => (Number(a.position) || 99) - (Number(b.position) || 99)),
      }))
      .filter((ev) => ev.eventResults.length > 0)
      .sort((a, b) => {
        if (!a.event_date) return 1
        if (!b.event_date) return -1
        return new Date(b.event_date) - new Date(a.event_date)
      })
  }, [events, results, selectedCategory, search])

  const stats = useMemo(() => {
    const categoryEvents = events.filter(
      (ev) => selectedCategory === 'All' || ev.category === selectedCategory
    )
    const decided = new Set(
      scopedResults.map((r) => r.event_id).filter((id) => eventById.has(id))
    ).size
    const pointsAwarded = scopedResults.reduce((sum, r) => sum + Number(r.points || 0), 0)
    const lead =
      teamStandings.length > 1
        ? teamStandings[0].totalPoints - teamStandings[1].totalPoints
        : 0
    return { total: categoryEvents.length, decided, pointsAwarded, lead }
  }, [events, scopedResults, eventById, teamStandings, selectedCategory])

  // Top individual scorers (results linked to a member)
  const topPerformers = useMemo(() => {
    const byMember = new Map()
    scopedResults.forEach((r) => {
      if (!r.member_id) return
      const entry = byMember.get(r.member_id) || { points: 0, gold: 0, teamId: r.team_id }
      entry.points += Number(r.points || 0)
      if (Number(r.position) === 1) entry.gold += 1
      byMember.set(r.member_id, entry)
    })

    return [...byMember.entries()]
      .map(([memberId, entry]) => {
        const member = members.find((m) => m.id === memberId)
        return {
          id: memberId,
          name: member?.name || 'Participant',
          photoUrl: member?.photo_url || '',
          teamId: member?.team_id || entry.teamId,
          ...entry,
        }
      })
      .sort((a, b) => b.points - a.points || b.gold - a.gold)
      .slice(0, 5)
  }, [scopedResults, members])

  const getMember = (id) => members.find((member) => member.id === id)
  const getTeam = (id) => teams.find((team) => team.id === id)
  const getMemberName = (id) => getMember(id)?.name
  const getTeamName = (id) => getTeam(id)?.name || 'Team'

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      await refreshData()
    } finally {
      setRefreshing(false)
    }
  }

  const progress = stats.total ? Math.round((stats.decided / stats.total) * 100) : 0

  return (
    <div className="lb-page">
      <div className="lb-ambient" aria-hidden="true" />

      <div className="lb-inner">
        {/* Header */}
        <header className="lb-header">
          <div>
            <div className="lb-kicker">
              <span className="lb-live-dot" /> Live standings
            </div>
            <h1>
              Results &amp; <span>Leaderboard</span>
            </h1>
            <p>Team scores and event podiums, updated as results are published.</p>
          </div>

          <button
            type="button"
            className="lb-refresh"
            onClick={handleRefresh}
            disabled={refreshing}
          >
            <span className={refreshing ? 'lb-spin' : ''} aria-hidden="true">↻</span>
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
        </header>

        {/* Category filter */}
        <div className="lb-filter" role="tablist" aria-label="Filter by category">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={selectedCategory === cat}
              className={`lb-filter-btn ${selectedCategory === cat ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Stats strip */}
        <section className="lb-stats">
          <div className="lb-stat lb-stat-progress">
            <span className="lb-stat-label">Events decided</span>
            <strong>
              <CountUp value={stats.decided} />
              <small> / {stats.total}</small>
            </strong>
            <div className="lb-progress" aria-hidden="true">
              <div
                key={selectedCategory}
                className="lb-progress-fill"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
          <div className="lb-stat">
            <span className="lb-stat-label">Points awarded</span>
            <strong><CountUp value={stats.pointsAwarded} /></strong>
          </div>
          <div className="lb-stat">
            <span className="lb-stat-label">Lead margin</span>
            <strong>
              {hasScores ? <>+<CountUp value={stats.lead} /></> : '—'}
            </strong>
          </div>
          <div className="lb-stat">
            <span className="lb-stat-label">Teams</span>
            <strong>{teams.length}</strong>
          </div>
        </section>

        {/* Podium */}
        {teamStandings.length === 0 ? (
          <div className="lb-empty">No teams created yet.</div>
        ) : !hasScores ? (
          <div className="lb-empty lb-empty-podium">
            <span className="lb-empty-icon" aria-hidden="true">◇</span>
            <h3>The podium is waiting</h3>
            <p>
              {selectedCategory === 'All'
                ? 'Standings appear here once the first result is published.'
                : `No ${selectedCategory} results have been published yet.`}
            </p>
          </div>
        ) : (
          <section className="lb-podium" key={`podium-${selectedCategory}`}>
            {podium.map((team, index) => (
              <article
                key={team.id}
                className={`lb-podium-card lb-place-${index + 1}`}
                style={{ '--delay': `${[2, 1, 0][index] * 140}ms` }}
              >
                <div className="lb-podium-rank">
                  {team.rank === 1 ? 'Leader' : `#${team.rank}`}
                </div>
                <TeamAvatar team={team} size="lg" />
                <h2>{team.name}</h2>
                <div className="lb-podium-points">
                  <CountUp value={team.totalPoints} />
                  <span>pts</span>
                </div>
                <Medals
                  gold={team.firstPlaces}
                  silver={team.secondPlaces}
                  bronze={team.thirdPlaces}
                />
                <div className="lb-podium-base" aria-hidden="true">
                  {index + 1}
                </div>
              </article>
            ))}
          </section>
        )}

        {/* Full standings */}
        {teamStandings.length > 0 && (
          <section className="lb-panel">
            <div className="lb-panel-head">
              <h2>Team standings</h2>
              <span className="lb-panel-meta">{selectedCategory}</span>
            </div>

            <ol className="lb-table" key={`table-${selectedCategory}`}>
              {teamStandings.map((team, index) => {
                const pct = leaderPoints ? (team.totalPoints / leaderPoints) * 100 : 0
                const gap = leaderPoints - team.totalPoints
                return (
                  <li
                    key={team.id}
                    className={`lb-row ${hasScores && team.rank === 1 ? 'lb-row-leader' : ''}`}
                    style={{ '--delay': `${index * 60}ms` }}
                  >
                    <span className="lb-row-rank">{team.rank}</span>
                    <TeamAvatar team={team} size="sm" />
                    <div className="lb-row-main">
                      <div className="lb-row-top">
                        <strong>{team.name}</strong>
                        <Medals
                          gold={team.firstPlaces}
                          silver={team.secondPlaces}
                          bronze={team.thirdPlaces}
                        />
                      </div>
                      <div className="lb-bar" aria-hidden="true">
                        <div className="lb-bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <div className="lb-row-score">
                      <strong>{team.totalPoints}</strong>
                      <span>
                        {!hasScores || gap === 0 ? 'pts' : `−${gap}`}
                      </span>
                    </div>
                  </li>
                )
              })}
            </ol>
          </section>
        )}

        {/* Top individual performers */}
        {topPerformers.length > 0 && (
          <section className="lb-panel">
            <div className="lb-panel-head">
              <h2>Top performers</h2>
              <span className="lb-panel-meta">Individual points</span>
            </div>
            <ol className="lb-performers">
              {topPerformers.map((person, index) => (
                <li key={person.id} className="lb-performer" style={{ '--delay': `${index * 60}ms` }}>
                  <span className="lb-performer-rank">{index + 1}</span>
                  <MemberAvatar member={{ name: person.name, photo_url: person.photoUrl }} />
                  <div className="lb-performer-info">
                    <strong>{person.name}</strong>
                    <span>{getTeamName(person.teamId)}</span>
                  </div>
                  {person.gold > 0 && (
                    <span className="lb-medal lb-medal-gold" title="First places">{person.gold}</span>
                  )}
                  <span className="lb-performer-points">{person.points} pts</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* Event-by-event results */}
        <section className="lb-results">
          <div className="lb-panel-head lb-results-head">
            <h2>Published results</h2>
            <input
              type="search"
              className="lb-search"
              placeholder="Search events…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search published results by event name"
            />
          </div>

          {eventsWithResults.length === 0 ? (
            <div className="lb-empty">
              {search.trim()
                ? `No published results match “${search.trim()}”.`
                : `No results published for ${selectedCategory} yet.`}
            </div>
          ) : (
            <div className="lb-results-grid">
              {eventsWithResults.map((ev) => (
                <article className="lb-result-card" key={ev.id}>
                  <div className="lb-result-top">
                    <span className="lb-chip">{ev.category}</span>
                    {formatEventDate(ev.event_date) && (
                      <span className="lb-result-date">{formatEventDate(ev.event_date)}</span>
                    )}
                  </div>
                  <h3>{ev.name}</h3>
                  <ul className="lb-result-list">
                    {ev.eventResults.map((r) => {
                      const place = Number(r.position)
                      return (
                        <li
                          key={r.id}
                          className={`lb-result-row ${place <= 3 ? `lb-pos-${place}` : ''}`}
                        >
                          <span className="lb-pos">{positionLabel(r.position)}</span>
                          {r.member_id ? (
                            <MemberAvatar member={getMember(r.member_id)} size="sm" />
                          ) : (
                            <TeamAvatar team={getTeam(r.team_id) || { name: getTeamName(r.team_id) }} size="sm" />
                          )}
                          <div className="lb-result-who">
                            <strong>{getMemberName(r.member_id) || getTeamName(r.team_id)}</strong>
                            {r.member_id && <span>{getTeamName(r.team_id)}</span>}
                          </div>
                          <span className="lb-result-points">+{Number(r.points || 0)}</span>
                        </li>
                      )
                    })}
                  </ul>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

