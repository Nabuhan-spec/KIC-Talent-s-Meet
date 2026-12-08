import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useFest } from '../context/festcontext'
import { supabase } from '../lib/supabase'

const EMPTY_MEMBER = {
  name: '',
  class_name: '',
  division_id: '',
  chest_number: '',
  bio: '',
}

const formatDate = (value) =>
  value ? new Date(value).toLocaleString() : 'Not available'

const fetchTeamDashboardData = async (teamId) => {
  const [controlResult, activityResult] = await Promise.all([
    supabase
      .from('team_submission_controls')
      .select('*')
      .eq('team_id', teamId)
      .maybeSingle(),
    supabase
      .from('team_activity_log')
      .select('id, actor_email, action, entity_type, entity_id, old_values, new_values, created_at')
      .eq('team_id', teamId)
      .order('created_at', { ascending: false })
      .limit(20),
  ])
  if (controlResult.error) throw controlResult.error
  if (activityResult.error) throw activityResult.error
  return {
    control: controlResult.data,
    activity: activityResult.data || [],
  }
}

export default function TeamDashboard() {
  const {
    session,
    isAdmin,
    teamAccount,
    teams,
    members,
    events,
    participants,
    divisions,
    refreshData,
  } = useFest()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authError, setAuthError] = useState('')
  const [message, setMessage] = useState('')
  const [working, setWorking] = useState(false)
  const [memberSearch, setMemberSearch] = useState('')
  const [memberDivisionFilter, setMemberDivisionFilter] = useState('')
  const [memberForm, setMemberForm] = useState(EMPTY_MEMBER)
  const [editingMemberId, setEditingMemberId] = useState(null)
  const [selectedEventId, setSelectedEventId] = useState('')
  const [selectedMemberId, setSelectedMemberId] = useState('')
  const [editingParticipantId, setEditingParticipantId] = useState(null)
  const [submissionControl, setSubmissionControl] = useState(null)
  const [activity, setActivity] = useState([])
  const [dashboardError, setDashboardError] = useState('')
  const [dashboardLoading, setDashboardLoading] = useState(true)

  const teamId = teamAccount?.team_id
  const ownTeam = teams.find((team) => String(team.id) === String(teamId))
  const teamMembers = useMemo(
    () => members.filter((member) => String(member.team_id) === String(teamId)),
    [members, teamId]
  )
  const teamParticipants = useMemo(
    () =>
      participants.filter((participant) =>
        String(participant.team_id) === String(teamId)
      ),
    [participants, teamId]
  )
  const availableEvents = events.filter(
    (event) => !['cancelled', 'complete', 'completed'].includes(
      String(event.status || '').toLowerCase()
    )
  )
  const filteredMembers = useMemo(() => {
    const query = memberSearch.trim().toLowerCase()
    return teamMembers.filter((member) => (
      (!memberDivisionFilter || String(member.division_id) === memberDivisionFilter)
      && (!query || [member.name, member.class_name, member.chest_number]
        .some((value) => String(value || '').toLowerCase().includes(query)))
    ))
  }, [memberDivisionFilter, memberSearch, teamMembers])
  const memberStatus = submissionControl?.member_registration_state || 'UNKNOWN'
  const eventStatus = submissionControl?.event_registration_state || 'UNKNOWN'
  const canEditMembers = ['OPEN', 'REOPENED'].includes(memberStatus)
  const canEditEvents = ['OPEN', 'REOPENED'].includes(eventStatus)

  const reloadDashboard = useCallback(async () => {
    if (!teamId) return
    try {
      const data = await fetchTeamDashboardData(teamId)
      setDashboardError('')
      setSubmissionControl(data.control)
      setActivity(data.activity)
    } catch (error) {
      setDashboardError(error.message || 'Unable to load team workspace.')
    } finally {
      setDashboardLoading(false)
    }
  }, [teamId])

  useEffect(() => {
    if (!teamId) return
    let active = true
    const load = async () => {
      try {
        const data = await fetchTeamDashboardData(teamId)
        if (!active) return
        setDashboardError('')
        setSubmissionControl(data.control)
        setActivity(data.activity)
      } catch (error) {
        if (active) setDashboardError(error.message || 'Unable to load team workspace.')
      } finally {
        if (active) setDashboardLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [teamId])

  useEffect(() => {
    if (!teamId) return
    let active = true
    const channel = supabase
      .channel(`team-submission-controls-${teamId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'team_submission_controls',
          filter: `team_id=eq.${teamId}`,
        },
        async (payload) => {
          if (!active) return
          setSubmissionControl(payload.new)
          await reloadDashboard()
        }
      )
      .subscribe()

    return () => {
      active = false
      supabase.removeChannel(channel)
    }
  }, [reloadDashboard, teamId])

  const signIn = async (event) => {
    event.preventDefault()
    setAuthError('')
    setWorking(true)
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      if (error) throw error
      await refreshData()
    } catch (error) {
      setAuthError(error.message || 'Unable to sign in.')
    } finally {
      setWorking(false)
    }
  }

  const signOut = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) setDashboardError(error.message)
  }

  const saveMember = async (event) => {
    event.preventDefault()
    if (!canEditMembers || !teamId) return
    setWorking(true)
    setMessage('')
    setDashboardError('')
    try {
      const payload = {
        ...memberForm,
        team_id: teamId,
        division_id: memberForm.division_id || null,
        chest_number: memberForm.chest_number.trim() || null,
      }
      const result = editingMemberId
        ? await supabase.from('members').update(payload).eq('id', editingMemberId)
        : await supabase.from('members').insert([payload])
      if (result.error) throw result.error
      await refreshData()
      await reloadDashboard()
      setMemberForm(EMPTY_MEMBER)
      setEditingMemberId(null)
      setMessage(editingMemberId ? 'Member details updated.' : 'Member added.')
    } catch (error) {
      setDashboardError(error.message || 'Unable to save member.')
    } finally {
      setWorking(false)
    }
  }

  const editMember = (member) => {
    setEditingMemberId(member.id)
    setMemberForm({
      name: member.name || '',
      class_name: member.class_name || '',
      division_id: member.division_id || '',
      chest_number: member.chest_number || '',
      bio: member.bio || '',
    })
  }

  const removeMember = async (member) => {
    if (!canEditMembers || !window.confirm(`Remove ${member.name} from the team?`)) return
    setWorking(true)
    setDashboardError('')
    try {
      const { error } = await supabase.from('members').delete().eq('id', member.id)
      if (error) throw error
      await refreshData()
      await reloadDashboard()
      setMessage('Member removed.')
    } catch (error) {
      setDashboardError(error.message || 'Unable to remove member.')
    } finally {
      setWorking(false)
    }
  }

  const saveParticipant = async (event) => {
    event.preventDefault()
    if (!canEditEvents || !teamId || !selectedEventId || !selectedMemberId) return
    const duplicate = teamParticipants.some(
      (participant) =>
        String(participant.id) !== String(editingParticipantId) &&
        String(participant.event_id) === String(selectedEventId) &&
        String(participant.member_id) === String(selectedMemberId)
    )
    if (duplicate) {
      setDashboardError('This student is already registered for that event.')
      return
    }

    setWorking(true)
    setDashboardError('')
    setMessage('')
    try {
      const payload = {
        event_id: selectedEventId,
        member_id: selectedMemberId,
        team_id: teamId,
      }
      const result = editingParticipantId
        ? await supabase
            .from('participants')
            .update(payload)
            .eq('id', editingParticipantId)
        : await supabase.from('participants').insert([payload])
      if (result.error) throw result.error
      await refreshData()
      await reloadDashboard()
      setSelectedEventId('')
      setSelectedMemberId('')
      setEditingParticipantId(null)
      setMessage(editingParticipantId ? 'Event registration updated.' : 'Participant registered.')
    } catch (error) {
      setDashboardError(error.message || 'Unable to save event registration.')
    } finally {
      setWorking(false)
    }
  }

  const editParticipant = (participant) => {
    setEditingParticipantId(participant.id)
    setSelectedEventId(String(participant.event_id))
    setSelectedMemberId(String(participant.member_id))
  }

  const removeParticipant = async (participant) => {
    if (!canEditEvents || !window.confirm('Remove this event registration?')) return
    setWorking(true)
    setDashboardError('')
    try {
      const { error } = await supabase
        .from('participants')
        .delete()
        .eq('id', participant.id)
      if (error) throw error
      await refreshData()
      await reloadDashboard()
      setMessage('Event registration removed.')
    } catch (error) {
      setDashboardError(error.message || 'Unable to remove event registration.')
    } finally {
      setWorking(false)
    }
  }

  const getActivityDescription = (item) => {
    const values = item.new_values || item.old_values || {}
    if (item.entity_type === 'member') {
      return values.name || `Member ${item.entity_id || ''}`
    }
    if (item.entity_type === 'event_registration') {
      const member = teamMembers.find(
        (entry) => String(entry.id) === String(values.member_id)
      )
      const event = events.find(
        (entry) => String(entry.id) === String(values.event_id)
      )
      return `${member?.name || 'Participant'} · ${event?.name || 'Event'}`
    }
    return 'Submission settings'
  }

  if (!session) {
    return (
      <main className="team-dashboard-page">
        <section className="team-login-panel">
          <span className="section-kicker">TEAM ACCESS</span>
          <h1>Team <span>Login.</span></h1>
          <p>Sign in with the individual credentials issued by the festival administrator.</p>
          {authError && <p className="team-error" role="alert">{authError}</p>}
          <form onSubmit={signIn} className="team-login-form">
            <label>
              Email address
              <input
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
            <label>
              Password
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>
            <button type="submit" className="primary-button" disabled={working}>
              {working ? 'Signing in…' : 'Sign In'}
            </button>
          </form>
        </section>
      </main>
    )
  }

  if (isAdmin) {
    return (
      <main className="team-dashboard-page">
        <section className="team-login-panel">
          <span className="section-kicker">ADMIN ACCOUNT</span>
          <h1>Administrator <span>Access.</span></h1>
          <p>Use the Admin Dashboard to manage festival and team submissions.</p>
          <Link className="primary-button" to="/admin">Open Admin Dashboard</Link>
        </section>
      </main>
    )
  }

  if (!teamAccount) {
    return (
      <main className="team-dashboard-page">
        <section className="team-login-panel">
          <span className="section-kicker">TEAM ACCESS</span>
          <h1>Account <span>Unavailable.</span></h1>
          <p>This account does not have an active team role. Contact the festival administrator.</p>
          <button type="button" className="secondary-button" onClick={signOut}>Sign Out</button>
        </section>
      </main>
    )
  }

  if (dashboardLoading) {
    return <main className="team-dashboard-page"><p role="status">Loading team workspace…</p></main>
  }

  return (
    <main className="team-dashboard-page">
      <header className="team-dashboard-header">
        <div>
          <span className="section-kicker">TEAM WORKSPACE</span>
          <h1>{ownTeam?.name || teamAccount.team_name}</h1>
          <p>Signed in as <strong>{teamAccount.designation}</strong></p>
        </div>
        <button type="button" className="secondary-button" onClick={signOut}>Sign Out</button>
      </header>

      {dashboardError && <p className="team-error" role="alert">{dashboardError}</p>}
      {message && <p className="team-success" role="status">{message}</p>}

      <section className="team-dashboard-stats" aria-label="Team summary">
        <article><span>Team members</span><strong>{teamMembers.length}</strong></article>
        <article><span>Registered participants</span><strong>{teamParticipants.length}</strong></article>
        <article><span>Member registration</span><strong>{memberStatus}</strong></article>
        <article><span>Event participation</span><strong>{eventStatus}</strong></article>
      </section>

      <section className="team-dashboard-section" id="team-members">
        <div className="team-section-heading">
          <div>
            <span className="section-kicker">ROSTER</span>
            <h2>Member Management</h2>
          </div>
          <span className={`team-lock-state ${canEditMembers ? 'is-open' : 'is-locked'}`}>
            {canEditMembers ? 'Registration open' : 'Read-only · Locked by Admin'}
          </span>
        </div>

        {canEditMembers && (
          <form className="team-form-grid" onSubmit={saveMember}>
            <input
              value={memberForm.name}
              onChange={(event) => setMemberForm({ ...memberForm, name: event.target.value })}
              placeholder="Student name"
              aria-label="Student name"
              required
            />
            <input
              value={memberForm.class_name}
              onChange={(event) => setMemberForm({ ...memberForm, class_name: event.target.value })}
              placeholder="Class / department"
              aria-label="Class or department"
            />
            <select
              value={memberForm.division_id}
              onChange={(event) => setMemberForm({ ...memberForm, division_id: event.target.value })}
              aria-label="Division"
            >
              <option value="">Select division</option>
              {divisions.map((division) => (
                <option key={division.id} value={division.id}>{division.name}</option>
              ))}
            </select>
            <input
              value={memberForm.chest_number}
              onChange={(event) => setMemberForm({ ...memberForm, chest_number: event.target.value })}
              placeholder="Chest number (optional)"
              aria-label="Chest number"
            />
            <textarea
              value={memberForm.bio}
              onChange={(event) => setMemberForm({ ...memberForm, bio: event.target.value })}
              placeholder="Additional member details (optional)"
              aria-label="Additional member details"
              rows={2}
            />
            <div className="team-form-actions">
              <button type="submit" className="primary-button" disabled={working}>
                {working ? 'Saving…' : editingMemberId ? 'Save Member' : 'Add Member'}
              </button>
              {editingMemberId && (
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => { setEditingMemberId(null); setMemberForm(EMPTY_MEMBER) }}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        )}

        <div className="team-table-tools">
          <input
            type="search"
            value={memberSearch}
            onChange={(event) => setMemberSearch(event.target.value)}
            placeholder="Search by name, class, or chest number"
            aria-label="Search team members"
          />
          <select
            value={memberDivisionFilter}
            onChange={(event) => setMemberDivisionFilter(event.target.value)}
            aria-label="Filter members by division"
          >
            <option value="">All divisions</option>
            {divisions.map((division) => (
              <option key={division.id} value={division.id}>{division.name}</option>
            ))}
          </select>
          <span>{filteredMembers.length} members</span>
        </div>
        <div className="team-table-wrap">
          <table className="team-data-table">
            <thead><tr><th>Name</th><th>Class</th><th>Division</th><th>Chest number</th><th>Event registrations</th>{canEditMembers && <th>Actions</th>}</tr></thead>
            <tbody>
              {filteredMembers.map((member) => (
                <tr key={member.id}>
                  <td>{member.name}</td>
                  <td>{member.class_name || '—'}</td>
                  <td>{divisions.find((division) => String(division.id) === String(member.division_id))?.name || '—'}</td>
                  <td>{member.chest_number || '—'}</td>
                  <td>{teamParticipants.filter((participant) => String(participant.member_id) === String(member.id)).length}</td>
                  {canEditMembers && (
                    <td className="team-row-actions">
                      <button type="button" onClick={() => editMember(member)}>Edit</button>
                      <button type="button" onClick={() => removeMember(member)} disabled={working}>Remove</button>
                    </td>
                  )}
                </tr>
              ))}
              {filteredMembers.length === 0 && <tr><td colSpan={canEditMembers ? 6 : 5}>No team members found.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="team-dashboard-section" id="event-participation">
        <div className="team-section-heading">
          <div>
            <span className="section-kicker">OFFICIAL FESTIVAL EVENTS</span>
            <h2>Event Participation</h2>
          </div>
          <span className={`team-lock-state ${canEditEvents ? 'is-open' : 'is-locked'}`}>
            {canEditEvents ? 'Registration open' : 'Read-only · Locked by Admin'}
          </span>
        </div>
        {canEditEvents && (
          <form className="team-form-grid team-registration-form" onSubmit={saveParticipant}>
            <select value={selectedEventId} onChange={(event) => setSelectedEventId(event.target.value)} required>
              <option value="">Choose an official event</option>
              {availableEvents.map((festivalEvent) => (
                <option key={festivalEvent.id} value={festivalEvent.id}>
                  {festivalEvent.name} · {festivalEvent.category}
                </option>
              ))}
            </select>
            <select value={selectedMemberId} onChange={(event) => setSelectedMemberId(event.target.value)} required>
              <option value="">Choose a team member</option>
              {teamMembers.map((member) => (
                <option key={member.id} value={member.id}>{member.name}</option>
              ))}
            </select>
            <div className="team-form-actions">
              <button type="submit" className="primary-button" disabled={working || teamMembers.length === 0 || availableEvents.length === 0}>
                {working ? 'Saving…' : editingParticipantId ? 'Save Registration' : 'Register Participant'}
              </button>
              {editingParticipantId && (
                <button type="button" className="secondary-button" onClick={() => {
                  setEditingParticipantId(null)
                  setSelectedEventId('')
                  setSelectedMemberId('')
                }}>Cancel</button>
              )}
            </div>
          </form>
        )}
        <div className="team-table-wrap">
          <table className="team-data-table">
            <thead><tr><th>Event</th><th>Participant</th><th>Category</th><th>Status</th>{canEditEvents && <th>Actions</th>}</tr></thead>
            <tbody>
              {teamParticipants.map((participant) => {
                const participantMember = teamMembers.find((member) => String(member.id) === String(participant.member_id))
                const participantEvent = events.find((festivalEvent) => String(festivalEvent.id) === String(participant.event_id))
                return (
                  <tr key={participant.id}>
                    <td>{participantEvent?.name || 'Event unavailable'}</td>
                    <td>{participantMember?.name || 'Member unavailable'}</td>
                    <td>{participantEvent?.category || '—'}</td>
                    <td>Submitted</td>
                    {canEditEvents && (
                      <td className="team-row-actions">
                        <button type="button" onClick={() => editParticipant(participant)}>Edit</button>
                        <button type="button" onClick={() => removeParticipant(participant)} disabled={working}>Remove</button>
                      </td>
                    )}
                  </tr>
                )
              })}
              {teamParticipants.length === 0 && <tr><td colSpan={canEditEvents ? 5 : 4}>No event participants registered yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="team-dashboard-section">
        <div className="team-section-heading">
          <div><span className="section-kicker">TEAM HISTORY</span><h2>Recent Activity</h2></div>
        </div>
        {activity.length === 0 ? (
          <p className="team-empty-state">No activity has been recorded yet.</p>
        ) : (
          <div className="team-activity-list">
            {activity.map((item) => (
              <article key={item.id}>
                <div>
                  <strong>{item.action} · {item.entity_type.replace('_', ' ')}</strong>
                  <span>{getActivityDescription(item)} · {item.actor_email || 'Festival administrator'}</span>
                  {(item.old_values || item.new_values) && (
                    <details>
                      <summary>View recorded changes</summary>
                      <pre>{JSON.stringify({
                        previous: item.old_values,
                        updated: item.new_values,
                      }, null, 2)}</pre>
                    </details>
                  )}
                </div>
                <time dateTime={item.created_at}>{formatDate(item.created_at)}</time>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}
