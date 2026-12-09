import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useFest } from '../context/festcontext'
import { supabase } from '../lib/supabase'

const TEAM_MEMBER_PHOTO_BUCKET = 'team-member-photos'
const TEAM_ACCOUNT_AVATAR_BUCKET = 'team-account-avatars'
const IMAGE_EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}
const MAX_TEAM_IMAGE_BYTES = 5 * 1024 * 1024

const EMPTY_MEMBER = {
  name: '',
  class_name: '',
  division_id: '',
  chest_number: '',
  bio: '',
  photo_url: '',
}

const formatDate = (value) =>
  value ? new Date(value).toLocaleString() : 'Not available'

const getImageExtension = (file) => {
  const extension = IMAGE_EXTENSIONS[file.type]
  if (!extension) throw new Error('Choose a JPEG, PNG, or WebP image.')
  if (file.size > MAX_TEAM_IMAGE_BYTES) {
    throw new Error('Images must be 5 MB or smaller.')
  }
  return extension
}

const getOwnedMemberPhotoPath = (photoUrl, teamId, userId) => {
  if (typeof photoUrl !== 'string') return ''

  const publicUrl = supabase.storage
    .from(TEAM_MEMBER_PHOTO_BUCKET)
    .getPublicUrl('').data.publicUrl
  const prefix = publicUrl.endsWith('/') ? publicUrl : `${publicUrl}/`
  if (!photoUrl.startsWith(prefix)) return ''

  const path = photoUrl.slice(prefix.length).split('?')[0]
  return path.startsWith(`${teamId}/${userId}/`) ? path : ''
}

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
  const [memberPhotoFile, setMemberPhotoFile] = useState(null)
  const [memberPhotoPreview, setMemberPhotoPreview] = useState('')
  const memberPhotoInputRef = useRef(null)
  const memberPhotoPreviewRef = useRef('')
  const accountPhotoInputRef = useRef(null)
  const [accountAvatar, setAccountAvatar] = useState({ path: '', url: '' })
  const [editingMemberId, setEditingMemberId] = useState(null)
  const [selectedEventId, setSelectedEventId] = useState('')
  const [selectedMemberId, setSelectedMemberId] = useState('')
  const [editingParticipantId, setEditingParticipantId] = useState(null)
  const [submissionControl, setSubmissionControl] = useState(null)
  const [activity, setActivity] = useState([])
  const [dashboardError, setDashboardError] = useState('')
  const [dashboardLoading, setDashboardLoading] = useState(true)

  const teamId = teamAccount?.team_id
  const currentUserId = session?.user?.id
  const accountAvatarPath = session?.user?.user_metadata?.team_account_avatar_path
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
  const activeAccountAvatarUrl =
    accountAvatar.path === accountAvatarPath ? accountAvatar.url : ''

  useEffect(() => () => {
    if (memberPhotoPreviewRef.current) {
      URL.revokeObjectURL(memberPhotoPreviewRef.current)
    }
  }, [])

  useEffect(() => {
    if (
      typeof accountAvatarPath !== 'string'
      || !currentUserId
      || !accountAvatarPath.startsWith(`${currentUserId}/`)
    ) return

    let active = true
    const loadAvatar = async () => {
      const { data, error } = await supabase.storage
        .from(TEAM_ACCOUNT_AVATAR_BUCKET)
        .createSignedUrl(accountAvatarPath, 60 * 60)
      if (error) throw error
      if (active) setAccountAvatar({ path: accountAvatarPath, url: data.signedUrl })
    }

    loadAvatar().catch((error) => {
      if (active) setDashboardError(error.message || 'Unable to load the account photo.')
    })

    return () => { active = false }
  }, [accountAvatarPath, currentUserId])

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

  const clearMemberPhotoSelection = () => {
    if (memberPhotoPreviewRef.current) {
      URL.revokeObjectURL(memberPhotoPreviewRef.current)
    }
    memberPhotoPreviewRef.current = ''
    setMemberPhotoFile(null)
    setMemberPhotoPreview('')
    if (memberPhotoInputRef.current) memberPhotoInputRef.current.value = ''
  }

  const handleMemberPhotoChange = (event) => {
    const file = event.currentTarget.files?.[0]
    if (!file) return

    try {
      getImageExtension(file)
    } catch (error) {
      clearMemberPhotoSelection()
      setDashboardError(error.message || 'Unable to use this image.')
      return
    }

    if (memberPhotoPreviewRef.current) {
      URL.revokeObjectURL(memberPhotoPreviewRef.current)
    }
    const preview = URL.createObjectURL(file)
    memberPhotoPreviewRef.current = preview
    setMemberPhotoFile(file)
    setMemberPhotoPreview(preview)
    setDashboardError('')
  }

  const uploadAccountAvatar = async (event) => {
    const file = event.currentTarget.files?.[0]
    if (!file) return

    setWorking(true)
    setDashboardError('')
    setMessage('')
    try {
      getImageExtension(file)
      if (!currentUserId || !session?.user) {
        throw new Error('Sign in with an active team account to upload a photo.')
      }

      const path = `${currentUserId}/profile`
      const { error: uploadError } = await supabase.storage
        .from(TEAM_ACCOUNT_AVATAR_BUCKET)
        .upload(path, file, {
          cacheControl: '3600',
          contentType: file.type,
          upsert: true,
        })
      if (uploadError) throw uploadError

      const { error: profileError } = await supabase.auth.updateUser({
        data: {
          ...session.user.user_metadata,
          team_account_avatar_path: path,
        },
      })
      if (profileError) throw profileError

      const { data, error: signedUrlError } = await supabase.storage
        .from(TEAM_ACCOUNT_AVATAR_BUCKET)
        .createSignedUrl(path, 60 * 60)
      if (signedUrlError) throw signedUrlError

      setAccountAvatar({ path, url: data.signedUrl })
      setMessage('Team account photo updated.')
    } catch (error) {
      setDashboardError(error.message || 'Unable to update the team account photo.')
    } finally {
      setWorking(false)
      if (accountPhotoInputRef.current) accountPhotoInputRef.current.value = ''
    }
  }

  const saveMember = async (event) => {
    event.preventDefault()
    if (!canEditMembers || !teamId) return
    setWorking(true)
    setMessage('')
    setDashboardError('')
    let uploadedPhotoPath = ''
    try {
      if (memberPhotoFile && !currentUserId) {
        throw new Error('Sign in with an active team account to upload a member photo.')
      }

      const previousPhotoPath = memberPhotoFile
        ? getOwnedMemberPhotoPath(memberForm.photo_url, teamId, currentUserId)
        : ''
      let photoUrl = memberForm.photo_url || null
      if (memberPhotoFile) {
        const extension = getImageExtension(memberPhotoFile)
        uploadedPhotoPath = `${teamId}/${currentUserId}/${crypto.randomUUID()}.${extension}`
        const { error: uploadError } = await supabase.storage
          .from(TEAM_MEMBER_PHOTO_BUCKET)
          .upload(uploadedPhotoPath, memberPhotoFile, {
            cacheControl: '3600',
            contentType: memberPhotoFile.type,
            upsert: false,
          })
        if (uploadError) throw uploadError

        const { data } = supabase.storage
          .from(TEAM_MEMBER_PHOTO_BUCKET)
          .getPublicUrl(uploadedPhotoPath)
        photoUrl = data.publicUrl
      }

      const payload = {
        ...memberForm,
        team_id: teamId,
        division_id: memberForm.division_id || null,
        chest_number: memberForm.chest_number.trim() || null,
        photo_url: photoUrl,
      }
      const result = editingMemberId
        ? await supabase.from('members').update(payload).eq('id', editingMemberId)
        : await supabase.from('members').insert([payload])
      if (result.error) {
        if (uploadedPhotoPath) {
          const { error: cleanupError } = await supabase.storage
            .from(TEAM_MEMBER_PHOTO_BUCKET)
            .remove([uploadedPhotoPath])
          if (cleanupError) {
            console.error('Unable to remove a team photo after its member save failed:', cleanupError)
            throw new Error(`${result.error.message} The uploaded photo could not be removed from storage.`)
          }
        }
        throw result.error
      }
      uploadedPhotoPath = ''
      let cleanupWarning = false
      if (previousPhotoPath) {
        const { error: cleanupError } = await supabase.storage
          .from(TEAM_MEMBER_PHOTO_BUCKET)
          .remove([previousPhotoPath])
        if (cleanupError) {
          console.error('Unable to remove a replaced team member photo:', cleanupError)
          cleanupWarning = true
        }
      }
      await refreshData()
      await reloadDashboard()
      setMemberForm(EMPTY_MEMBER)
      clearMemberPhotoSelection()
      setEditingMemberId(null)
      const savedMessage = editingMemberId ? 'Member details updated.' : 'Member added.'
      setMessage(cleanupWarning ? `${savedMessage} The previous photo could not be removed.` : savedMessage)
    } catch (error) {
      setDashboardError(error.message || 'Unable to save member.')
    } finally {
      setWorking(false)
    }
  }

  const editMember = (member) => {
    clearMemberPhotoSelection()
    setEditingMemberId(member.id)
    setMemberForm({
      name: member.name || '',
      class_name: member.class_name || '',
      division_id: member.division_id || '',
      chest_number: member.chest_number || '',
      bio: member.bio || '',
      photo_url: member.photo_url || '',
    })
  }

  const removeMember = async (member) => {
    if (!canEditMembers || !window.confirm(`Remove ${member.name} from the team?`)) return
    setWorking(true)
    setDashboardError('')
    try {
      const photoPath = getOwnedMemberPhotoPath(member.photo_url, teamId, currentUserId)
      const { error } = await supabase.from('members').delete().eq('id', member.id)
      if (error) throw error
      let cleanupWarning = false
      if (photoPath) {
        const { error: cleanupError } = await supabase.storage
          .from(TEAM_MEMBER_PHOTO_BUCKET)
          .remove([photoPath])
        if (cleanupError) {
          console.error('Unable to remove a team member photo after its member was removed:', cleanupError)
          cleanupWarning = true
        }
      }
      await refreshData()
      await reloadDashboard()
      setMessage(cleanupWarning ? 'Member removed. The photo could not be removed from storage.' : 'Member removed.')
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
      <div className="team-dashboard-page">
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
      </div>
    )
  }

  if (isAdmin) {
    return (
      <div className="team-dashboard-page">
        <section className="team-login-panel">
          <span className="section-kicker">ADMIN ACCOUNT</span>
          <h1>Administrator <span>Access.</span></h1>
          <p>Use the Admin Dashboard to manage festival and team submissions.</p>
          <Link className="primary-button" to="/admin">Open Admin Dashboard</Link>
        </section>
      </div>
    )
  }

  if (!teamAccount) {
    return (
      <div className="team-dashboard-page">
        <section className="team-login-panel">
          <span className="section-kicker">TEAM ACCESS</span>
          <h1>Account <span>Unavailable.</span></h1>
          <p>This account does not have an active team role. Contact the festival administrator.</p>
          <button type="button" className="secondary-button" onClick={signOut}>Sign Out</button>
        </section>
      </div>
    )
  }

  if (dashboardLoading) {
    return <div className="team-dashboard-page"><p role="status">Loading team workspace…</p></div>
  }

  return (
    <div className="team-dashboard-page">
      <header className="team-dashboard-header">
        <div>
          <span className="section-kicker">TEAM WORKSPACE</span>
          <h1>{ownTeam?.name || teamAccount.team_name}</h1>
          <p>Signed in as <strong>{teamAccount.designation}</strong></p>
        </div>
        <div className="team-account-profile">
          <div className="team-account-avatar">
            {activeAccountAvatarUrl ? (
              <img src={activeAccountAvatarUrl} alt={`${teamAccount.designation} profile`} />
            ) : (
              <span aria-hidden="true">
                {teamAccount.designation.split(' ').map((word) => word[0]).join('').slice(0, 2)}
              </span>
            )}
          </div>
          <div className="team-account-photo-controls">
            <label htmlFor="team-account-photo">Account photo</label>
            <input
              ref={accountPhotoInputRef}
              id="team-account-photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={uploadAccountAvatar}
              disabled={working}
            />
            <small>Private to your team account · 5 MB max</small>
          </div>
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
            <div className="team-member-photo-control">
              <div className="team-member-photo-preview">
                {memberPhotoPreview || memberForm.photo_url ? (
                  <img
                    src={memberPhotoPreview || memberForm.photo_url}
                    alt=""
                  />
                ) : (
                  <span aria-hidden="true">Photo</span>
                )}
              </div>
              <div>
                <label htmlFor="team-member-photo">Member photo <span>(optional)</span></label>
                <input
                  ref={memberPhotoInputRef}
                  id="team-member-photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleMemberPhotoChange}
                  disabled={working}
                  aria-describedby="team-member-photo-help"
                />
                <small id="team-member-photo-help">
                  Public in festival member listings · JPEG, PNG, or WebP · 5 MB max
                </small>
              </div>
            </div>
            <div className="team-form-actions">
              <button type="submit" className="primary-button" disabled={working}>
                {working ? 'Saving…' : editingMemberId ? 'Save Member' : 'Add Member'}
              </button>
              {editingMemberId && (
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => {
                    setEditingMemberId(null)
                    setMemberForm(EMPTY_MEMBER)
                    clearMemberPhotoSelection()
                  }}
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
                  <td>
                    <span className="team-member-name-cell">
                      {member.photo_url ? (
                        <img src={member.photo_url} alt="" loading="lazy" />
                      ) : (
                        <span className="team-member-avatar-fallback" aria-hidden="true">
                          {member.name?.trim()?.[0] || '?'}
                        </span>
                      )}
                      {member.name}
                    </span>
                  </td>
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
    </div>
  )
}
