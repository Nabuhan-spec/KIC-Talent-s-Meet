
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useFest } from '../context/festcontext'
import { getEventState } from '../lib/eventStatus'
import { getYouTubeVideoId } from '../lib/youtube'

const TABS = [
  'Branding',
  'Live Stream',
  'Website Access',
  'Teams & Divisions',
  'Team Leadership & Access',
  'Team Submission Control',
  'Members',
  'Events & Roster',
  'Results',
  'Officials & News',
  'Photo Frames',
]

const getTeamFunctionErrorMessage = async (error, action) => {
  if (error?.name === 'FunctionsFetchError') {
    const cause = error.cause instanceof Error ? ` (${error.cause.message})` : ''
    return `Cannot reach the team account Edge Function. Deploy manage-team-accounts to the same Supabase project used by this site, then check its URL and CORS/network access.${cause}`
  }

  if (
    error?.name === 'FunctionsHttpError' &&
    typeof error.context?.clone === 'function'
  ) {
    const responseBody = await error.context.clone().text()

    if (responseBody) {
      let payload

      try {
        payload = JSON.parse(responseBody)
      } catch {
        return responseBody
      }

      const message =
        typeof payload?.error === 'string'
          ? payload.error
          : typeof payload?.message === 'string'
            ? payload.message
            : responseBody

      const details = [
        typeof payload?.code === 'string' ? `code ${payload.code}` : '',
        Number.isInteger(payload?.status)
          ? `Auth HTTP ${payload.status}`
          : '',
      ].filter(Boolean)

      return details.length
        ? `${message} (${details.join(', ')})`
        : message
    }
  }

  return error.message || `Unable to ${action} team account.`
}

const toLocalDateTimeInput = (value) => {
  if (!value) return ''

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''

  const pad = (number) => String(number).padStart(2, '0')

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const normalizeEventCategory = (value) => {
  const category = String(value || '').trim().toUpperCase()

  const allowedCategories = [
    'BAKALOORIYA',
    'ULYA',
    'SANAVIYYA',
    'HOUSE',
    'GENERAL',
  ]

  if (!allowedCategories.includes(category)) {
    throw new Error(`Invalid event category: ${category}`)
  }

  return category
}

export default function AdminPage() {
  const {
    session,
    isAdmin,
    settings,
    teams,
    divisions,
    members,
    events,
    participants,
    results,
    officials,
    announcements,
    frames,
    refreshData,
    uploadMedia,
  } = useFest()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [authError, setAuthError] = useState('')
  const [activeTab, setActiveTab] = useState('Branding')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  // FORM STATES
  const [brandForm, setBrandForm] = useState(null)
  const [teamForm, setTeamForm] = useState({
    name: '',
    description: '',
  })
  const [divName, setDivName] = useState('')

  const [memberForm, setMemberForm] = useState({
    name: '',
    class_name: '',
    team_id: '',
    division_id: '',
    chest_number: '',
    bio: '',
  })

  const [eventForm, setEventForm] = useState({
    name: '',
    category: 'BAKALOORIYA',
    description: '',
    venue: '',
    event_date: '',
    duration_minutes: 60,
    event_type: 'stage',
    status: 'upcoming',
  })
const [eventListSearch, setEventListSearch] = useState('')
  const [editingEventId, setEditingEventId] = useState(null)

  // PARTICIPANT REGISTRATION
  const [regCategory, setRegCategory] = useState('')

  const [regForm, setRegForm] = useState({
    event_id: '',
    member_id: '',
  })
const [resultEventSearch, setResultEventSearch] = useState('')
  const [resultForm, setResultForm] = useState({
    event_id: '',
    member_id: '',
    team_id: '',
    position: 1,
    points: 10,
  })
  const [resultSubmitting, setResultSubmitting] = useState(false)

  const [officialForm, setOfficialForm] = useState({
    name: '',
    designation: '',
    class_name: '',
    bio: '',
    display_order: 0,
  })

  const [newsForm, setNewsForm] = useState({
    title: '',
    content: '',
    is_published: true,
  })

  const [frameTitle, setFrameTitle] = useState('')
  const [chestSearch, setChestSearch] = useState('')
  const [chestTeamFilter, setChestTeamFilter] = useState('')
  const [chestDivisionFilter, setChestDivisionFilter] = useState('')
  const [chestStatusFilter, setChestStatusFilter] = useState('all')
  const [chestNumberDrafts, setChestNumberDrafts] = useState({})
  const [chestSavingId, setChestSavingId] = useState(null)
  const [generatingChestNumbers, setGeneratingChestNumbers] = useState(false)

  const [teamAccountForm, setTeamAccountForm] = useState({
    team_id: '',
    designation: 'Leader',
    email: '',
    password: '',
  })

  const [adminTeamAccounts, setAdminTeamAccounts] = useState([])
  const [teamControls, setTeamControls] = useState([])
  const [teamActivity, setTeamActivity] = useState([])
  const [teamAdminLoading, setTeamAdminLoading] = useState(false)
  const [teamAdminError, setTeamAdminError] = useState('')
  const [teamAdminMessage, setTeamAdminMessage] = useState('')
  const [leadershipDrafts, setLeadershipDrafts] = useState({})
  const [replacementPassword, setReplacementPassword] = useState('')
  const [selectedControlTeam, setSelectedControlTeam] = useState('')
  const [selectedActivityTeam, setSelectedActivityTeam] = useState('')

  // LOAD TEAM ADMINISTRATION DATA
  useEffect(() => {
    if (
      !isAdmin ||
      ![
        'Team Leadership & Access',
        'Team Submission Control',
      ].includes(activeTab)
    ) {
      return
    }

    let active = true

    Promise.all([
      supabase
        .from('team_accounts')
        .select('user_id, team_id, designation, email, is_active, created_at')
        .order('created_at', { ascending: false }),

      supabase
        .from('team_submission_controls')
        .select('*')
        .order('team_id'),

      supabase
        .from('team_activity_log')
        .select(
          'id, team_id, actor_email, action, entity_type, entity_id, old_values, new_values, created_at'
        )
        .order('created_at', { ascending: false })
        .limit(250),
    ])
      .then(([accountsResult, controlsResult, activityResult]) => {
        const failed = [
          accountsResult,
          controlsResult,
          activityResult,
        ].find((result) => result.error)

        if (failed) throw failed.error
        if (!active) return

        setAdminTeamAccounts(accountsResult.data || [])
        setTeamControls(controlsResult.data || [])
        setTeamActivity(activityResult.data || [])
      })
      .catch((error) => {
        if (active) {
          setTeamAdminError(
            error.message || 'Unable to load team administration data.'
          )
        }
      })
      .finally(() => {
        if (active) setTeamAdminLoading(false)
      })

    return () => {
      active = false
    }
  }, [activeTab, isAdmin])

  // TEAM SUBMISSION DATA
  const submissionTeam =
    teams.find(
      (team) => String(team.id) === String(selectedControlTeam)
    ) || teams[0]

  const reviewParticipants = submissionTeam
    ? participants.filter(
        (participant) =>
          String(participant.team_id) === String(submissionTeam.id)
      )
    : []

  const reviewDuplicates = reviewParticipants.filter(
    (participant, index) =>
      reviewParticipants.some(
        (other, otherIndex) =>
          otherIndex < index &&
          String(other.event_id) === String(participant.event_id) &&
          String(other.member_id) === String(participant.member_id)
      )
  )

  const reviewMissingEvents = events.filter(
    (event) =>
      !reviewParticipants.some(
        (participant) =>
          String(participant.event_id) === String(event.id)
      )
  )

  const submissionControl = teamControls.find(
    (control) =>
      String(control.team_id) === String(submissionTeam?.id)
  )

  // RESULT PARTICIPANTS
  const resultParticipants = members.filter((member) =>
    participants.some(
      (participant) =>
        String(participant.event_id) === String(resultForm.event_id) &&
        String(participant.member_id) === String(member.id)
    )
  )

  // REGISTRATION CATEGORY FILTERING
  const registrationEvents = regCategory
    ? events.filter(
        (event) =>
          String(event.category || '').trim().toUpperCase() ===
          regCategory
      )
    : []

  const registrationMembers = regCategory
    ? ['HOUSE', 'GENERAL'].includes(regCategory)
      ? members
      : members.filter((member) => {
          const division = divisions.find(
            (division) =>
              String(division.id) === String(member.division_id)
          )

          return (
            String(division?.name || '').trim().toUpperCase() ===
            regCategory
          )
        })
    : []

  // CHEST NUMBER FILTERING
  const normalizedChestSearch = chestSearch.trim().toLowerCase()

  const filteredChestMembers = members.filter((member) => {
    const chestNumber = member.chest_number || ''
    const assigned = Boolean(chestNumber.trim())

    const teamName =
      teams.find(
        (team) => String(team.id) === String(member.team_id)
      )?.name || ''

    const divisionName =
      divisions.find(
        (division) =>
          String(division.id) === String(member.division_id)
      )?.name || ''

    const searchFields = [
      member.name,
      member.class_name,
      teamName,
      divisionName,
      chestNumber,
    ]

    return (
      (!normalizedChestSearch ||
        searchFields.some((value) =>
          (value || '').toLowerCase().includes(normalizedChestSearch)
        )) &&
      (!chestTeamFilter ||
        String(member.team_id) === chestTeamFilter) &&
      (!chestDivisionFilter ||
        String(member.division_id) === chestDivisionFilter) &&
      (chestStatusFilter === 'all' ||
        (chestStatusFilter === 'assigned'
          ? assigned
          : !assigned))
    )
  })

  const assignedChestNumberCount = members.filter((member) =>
    Boolean(member.chest_number?.trim())
  ).length

  // NOTIFICATIONS
  const notify = (text) => {
    setMsg(text)
    setTimeout(() => setMsg(''), 4000)
  }

  // SAVE CHEST NUMBER
  const saveChestNumber = async (member) => {
    const chestNumber = (
      chestNumberDrafts[member.id] ??
      member.chest_number ??
      ''
    ).trim()

    setChestSavingId(member.id)

    try {
      const { data, error } = await supabase
        .from('members')
        .update({
          chest_number: chestNumber || null,
        })
        .eq('id', member.id)
        .select('id')
        .maybeSingle()

      if (error) {
        if (error.code === '23505') {
          throw new Error(
            'That chest number is already assigned to another student.'
          )
        }
        throw error
      }

      if (!data) {
        throw new Error(
          'Student was not updated. Check your admin access and try again.'
        )
      }

      await refreshData()

      setChestNumberDrafts((current) => ({
        ...current,
        [member.id]: chestNumber,
      }))

      notify(
        chestNumber
          ? `✓ Chest number saved for ${member.name}.`
          : `✓ Chest number cleared for ${member.name}.`
      )
    } catch (err) {
      alert(err.message || 'Unable to save chest number.')
    } finally {
      setChestSavingId(null)
    }
  }

  // GENERATE CHEST NUMBERS
  const generateMissingChestNumbers = async () => {
    if (
      !window.confirm(
        'Generate unique chest numbers for all unassigned students?'
      )
    ) {
      return
    }

    setGeneratingChestNumbers(true)

    try {
      const { data, error } = await supabase.rpc(
        'assign_missing_chest_numbers'
      )

      if (error) throw error

      await refreshData()
      setChestNumberDrafts({})

      notify(`✓ Generated chest numbers for ${data} students.`)
    } catch (err) {
      alert(err.message || 'Unable to generate chest numbers.')
    } finally {
      setGeneratingChestNumbers(false)
    }
  }

  // EXPORT CHEST NUMBERS
  const exportChestNumbers = () => {
    const rows = [
      ['Chest Number', 'Student', 'Class', 'Team', 'Division'],
      ...filteredChestMembers.map((member) => [
        member.chest_number || '',
        member.name || '',
        member.class_name || '',
        teams.find(
          (team) => String(team.id) === String(member.team_id)
        )?.name || '',
        divisions.find(
          (division) =>
            String(division.id) === String(member.division_id)
        )?.name || '',
      ]),
    ]

    const csv = rows
      .map((row) =>
        row
          .map(
            (value) =>
              `"${String(value).replace(/"/g, '""')}"`
          )
          .join(',')
      )
      .join('\r\n')

    const url = URL.createObjectURL(
      new Blob(['\uFEFF', csv], {
        type: 'text/csv;charset=utf-8',
      })
    )

    const link = document.createElement('a')
    link.href = url
    link.download = `iqdam-chest-numbers-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`

    document.body.appendChild(link)
    link.click()
    link.remove()

    window.setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  // LOGIN
  const handleLogin = async (e) => {
    e.preventDefault()
    setAuthError('')
    setBusy(true)

    try {
      const { error } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })

      if (error) throw error
    } catch (err) {
      setAuthError(
        err.message || 'Unable to sign in. Please try again.'
      )
    } finally {
      setBusy(false)
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
  }

  // ADMIN LOGIN SCREEN
  if (!session || !isAdmin) {
    return (
      <div className="admin-login-page">
        <div className="admin-login-card">
          <div className="login-brand-mark">Y</div>

          <div className="section-kicker">
            SECURE ADMINISTRATION
          </div>

          <h2>
            Welcome <span>Back.</span>
          </h2>

          <p className="login-description">
            Sign in with your authorised administrator account to
            manage the festival.
          </p>

          {session && !isAdmin && (
            <div className="error-box" role="alert">
              <strong>Access denied</strong>
              <p>
                You are signed in as {session.user.email}, but this
                account is not registered in the admin_users table.
              </p>

              <button
                type="button"
                onClick={handleLogout}
                className="secondary-button login-submit"
              >
                Sign Out
              </button>
            </div>
          )}

          {!session && (
            <form
              onSubmit={handleLogin}
              className="login-form"
            >
              <div className="login-field">
                <label htmlFor="admin-email">
                  Email Address
                </label>

                <input
                  id="admin-email"
                  type="email"
                  className="modern-input"
                  placeholder="admin@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="username"
                  required
                />
              </div>

              <div className="login-field">
                <label htmlFor="admin-password">
                  Password
                </label>

                <div className="password-wrapper">
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    className="modern-input"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                  />

                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() =>
                      setShowPassword((current) => !current)
                    }
                    aria-label={
                      showPassword ? 'Hide password' : 'Show password'
                    }
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              {authError && (
                <div className="error-box" role="alert">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="primary-button login-submit"
              >
                {busy ? 'Signing In...' : 'Sign In to Dashboard'}
                {!busy && <span> ↗</span>}
              </button>
            </form>
          )}

          <div className="login-footer">
            <span className="login-status-dot"></span>
            Authorised organisers only
          </div>
        </div>
      </div>
    )
  }
const toggleMaintenanceMode = async () => {
  if (!isAdmin || busy) return

  const nextMode = !settings?.maintenance_mode

  const confirmed = window.confirm(
    nextMode
      ? 'Enable maintenance mode? Public visitors will no longer be able to access the website.'
      : 'Disable maintenance mode? The public website will become accessible again.'
  )

  if (!confirmed) return

  setBusy(true)
  setMsg('')

  try {
    const { error } = await supabase
      .from('festival_settings')
      .update({
        maintenance_mode: nextMode,
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1)

    if (error) throw error

    await refreshData()

    setMsg(
      nextMode
        ? 'Maintenance mode enabled. Public website is now closed.'
        : 'Maintenance mode disabled. Public website is now open.'
    )
  } catch (error) {
    alert(error.message || 'Unable to update website access.')
  } finally {
    setBusy(false)
  }
}
  const currentBrand = brandForm || settings

  // SAVE FESTIVAL BRANDING
  const saveBranding = async (e) => {
    e.preventDefault()
    setBusy(true)

    try {
      let logo_url = currentBrand.logo_url
      let banner_url = currentBrand.banner_url

      const logoFile = e.target.logoFile?.files?.[0]
      const bannerFile = e.target.bannerFile?.files?.[0]

      if (logoFile) {
        logo_url = await uploadMedia(logoFile, 'branding')
      }

      if (bannerFile) {
        banner_url = await uploadMedia(bannerFile, 'branding')
      }

      const { error } = await supabase
        .from('festival_settings')
        .upsert({
          id: 1,
          festival_name: currentBrand.festival_name,
          tagline: currentBrand.tagline,
          introduction: currentBrand.introduction,
          event_dates: currentBrand.event_dates,
          venue: currentBrand.venue,
          logo_url,
          banner_url,
          updated_at: new Date().toISOString(),
        })

      if (error) throw error

      await refreshData()
      notify('✓ Festival branding updated!')
    } catch (err) {
      alert(err.message)
    } finally {
      setBusy(false)
    }
  }

  // SAVE LIVE STREAM
  const saveLiveStream = async (e) => {
    e.preventDefault()

    const youtube_live_url =
      currentBrand?.youtube_live_url?.trim() || ''

    if (
      youtube_live_url &&
      !getYouTubeVideoId(youtube_live_url)
    ) {
      alert('Enter a valid YouTube video or live URL.')
      return
    }

    setBusy(true)

    try {
      const { error } = await supabase
        .from('festival_settings')
        .upsert({
          id: 1,
          youtube_live_url: youtube_live_url || null,
          updated_at: new Date().toISOString(),
        })

      if (error) throw error

      await refreshData()

      notify(
        youtube_live_url
          ? '✓ YouTube stream link updated!'
          : '✓ YouTube stream link cleared.'
      )
    } catch (err) {
      alert(err.message)
    } finally {
      setBusy(false)
    }
  }

  // ADD TEAM
  const addTeam = async (e) => {
    e.preventDefault()
    setBusy(true)

    try {
      let logo_url = null
      const file = e.target.teamLogo?.files?.[0]

      if (file) {
        logo_url = await uploadMedia(file, 'teams')
      }

      const { error } = await supabase
        .from('teams')
        .insert([{ ...teamForm, logo_url }])

      if (error) throw error

      setTeamForm({
        name: '',
        description: '',
      })

      e.target.reset()

      await refreshData()
      notify('✓ Team added!')
    } catch (err) {
      alert(err.message)
    } finally {
      setBusy(false)
    }
  }

  // SAVE TEAM LEADERSHIP
  const saveTeamLeadership = async (event, team) => {
    event.preventDefault()

    const values = leadershipDrafts[team.id] || team

    setBusy(true)
    setTeamAdminError('')

    try {
      const { error } = await supabase
        .from('teams')
        .update({
          leader_name: values.leader_name?.trim() || null,
          vice_leader_name:
            values.vice_leader_name?.trim() || null,
          team_icon_name:
            values.team_icon_name?.trim() || null,
        })
        .eq('id', team.id)

      if (error) throw error

      await refreshData()
      setTeamAdminMessage(
        `Leadership updated for ${team.name}.`
      )
    } catch (error) {
      setTeamAdminError(
        error.message || 'Unable to update team leadership.'
      )
    } finally {
      setBusy(false)
    }
  }

  // CREATE TEAM ACCOUNT
  const createTeamAccount = async (event) => {
    event.preventDefault()

    setBusy(true)
    setTeamAdminError('')
    setTeamAdminMessage('')

    try {
      const { data, error } =
        await supabase.functions.invoke(
          'manage-team-accounts',
          {
            body: {
              action: 'create',
              ...teamAccountForm,
            },
          }
        )

      if (error) throw error
      if (data?.error) throw new Error(data.error)

      setTeamAccountForm({
        team_id: '',
        designation: 'Leader',
        email: '',
        password: '',
      })

      const { data: accounts, error: accountError } =
        await supabase
          .from('team_accounts')
          .select(
            'user_id, team_id, designation, email, is_active, created_at'
          )
          .order('created_at', { ascending: false })

      if (accountError) throw accountError

      setAdminTeamAccounts(accounts || [])
      setTeamAdminMessage('Individual team account created.')
    } catch (error) {
      setTeamAdminError(
        await getTeamFunctionErrorMessage(error, 'create')
      )
    } finally {
      setBusy(false)
    }
  }

  // MANAGE TEAM ACCOUNT
  const manageTeamAccount = async (action, account) => {
    if (
      action === 'deactivate' &&
      !window.confirm(`Deactivate ${account.email}?`)
    ) {
      return
    }

    if (
      action === 'reset' &&
      replacementPassword.length < 12
    ) {
      setTeamAdminError(
        'Enter a replacement password with at least 12 characters.'
      )
      return
    }

    setBusy(true)
    setTeamAdminError('')
    setTeamAdminMessage('')

    try {
      const { data, error } =
        await supabase.functions.invoke(
          'manage-team-accounts',
          {
            body: {
              action,
              userId: account.user_id,
              password:
                action === 'reset'
                  ? replacementPassword
                  : undefined,
            },
          }
        )

      if (error) throw error
      if (data?.error) throw new Error(data.error)

      setAdminTeamAccounts((current) =>
        current.map((entry) =>
          entry.user_id === account.user_id
            ? {
                ...entry,
                is_active: action === 'activate',
              }
            : entry
        )
      )

      if (action === 'reset') {
        setReplacementPassword('')
      }

      setTeamAdminMessage(
        action === 'reset'
          ? `Password reset for ${account.email}.`
          : `Account ${
              action === 'activate' ? 'activated' : 'deactivated'
            }.`
      )
    } catch (error) {
      setTeamAdminError(
        await getTeamFunctionErrorMessage(error, action)
      )
    } finally {
      setBusy(false)
    }
  }

  // TEAM SUBMISSION STATE
  const setTeamSubmissionState = async (
    team,
    kind,
    state
  ) => {
    const field =
      kind === 'members'
        ? 'member_registration_state'
        : 'event_registration_state'

    const teamRegistrations = participants.filter(
      (participant) =>
        String(participant.team_id) === String(team.id)
    )

    const distinctRegistrations = new Set(
      teamRegistrations.map(
        (participant) =>
          `${participant.event_id}:${participant.member_id}`
      )
    )

    const duplicateCount =
      teamRegistrations.length - distinctRegistrations.size

    const unfilledEvents = events.filter(
      (event) =>
        !teamRegistrations.some(
          (participant) =>
            String(participant.event_id) === String(event.id)
        )
    )

    const lastChange = teamActivity.find(
      (entry) => String(entry.team_id) === String(team.id)
    )?.created_at

    if (state === 'LOCKED') {
      const detail =
        kind === 'events'
          ? `Review: ${teamRegistrations.length} participants, ${duplicateCount} duplicate warnings, ${unfilledEvents.length} events with no registrations. Last change: ${
              lastChange
                ? new Date(lastChange).toLocaleString()
                : 'Not available'
            }.`
          : `Review: ${
              members.filter(
                (member) =>
                  String(member.team_id) === String(team.id)
              ).length
            } team members.`

      if (
        !window.confirm(
          `Lock ${
            kind === 'events'
              ? 'event participation'
              : 'member registration'
          } for ${team.name}?\n\n${detail}\n\nContinue only after reviewing the submission summary.`
        )
      ) {
        return
      }
    }

    setBusy(true)
    setTeamAdminError('')
    setTeamAdminMessage('')

    try {
      const { data, error } = await supabase
        .from('team_submission_controls')
        .update({
          [field]: state,
          updated_at: new Date().toISOString(),
          updated_by: session.user.id,
        })
        .eq('team_id', team.id)
        .select('*')
        .maybeSingle()

      if (error) throw error
      if (!data) {
        throw new Error('Submission settings were not updated.')
      }

      setTeamControls((current) => [
        ...current.filter(
          (control) =>
            String(control.team_id) !== String(team.id)
        ),
        data,
      ])

      setTeamAdminMessage(
        `${team.name}: ${kind} registration is ${state}.`
      )
    } catch (error) {
      setTeamAdminError(
        error.message || 'Unable to update submission control.'
      )
    } finally {
      setBusy(false)
    }
  }

  // DELETE ITEM
  const deleteRow = async (table, id) => {
    if (
      !window.confirm('Are you sure you want to delete this item?')
    ) {
      return
    }

    const { error } = await supabase
      .from(table)
      .delete()
      .eq('id', id)

    if (error) {
      alert(error.message)
    } else {
      await refreshData()
      notify('✓ Deleted successfully.')
    }
  }

  // ADD DIVISION
  const addDivision = async (e) => {
    e.preventDefault()

    if (!divName.trim()) return

    const { error } = await supabase
      .from('divisions')
      .insert([{ name: divName.trim() }])

    if (error) {
      alert(error.message)
    } else {
      setDivName('')
      await refreshData()
      notify('✓ Division added!')
    }
  }

  // ADD MEMBER
  const addMember = async (e) => {
    e.preventDefault()
    setBusy(true)

    try {
      let photo_url = null
      const file = e.target.memberPhoto?.files?.[0]

      if (file) {
        photo_url = await uploadMedia(file, 'members')
      }

      const payload = {
        ...memberForm,
        team_id: memberForm.team_id || null,
        division_id: memberForm.division_id || null,
        chest_number:
          memberForm.chest_number.trim() || null,
        photo_url,
      }

      const { error } = await supabase
        .from('members')
        .insert([payload])

      if (error) throw error

      setMemberForm({
        name: '',
        class_name: '',
        team_id: '',
        division_id: '',
        chest_number: '',
        bio: '',
      })

      e.target.reset()

      await refreshData()
      notify('✓ Student member added!')
    } catch (err) {
      alert(
        err.code === '23505'
          ? 'That chest number is already assigned to another student.'
          : err.message
      )
    } finally {
      setBusy(false)
    }
  }

  // ADD EVENT
  const addEvent = async (e) => {
    e.preventDefault()
    setBusy(true)

    try {
      const payload = {
        ...eventForm,
        name: eventForm.name.trim(),
        category: normalizeEventCategory(eventForm.category),
        duration_minutes:
          Number(eventForm.duration_minutes) || 60,
        event_date: eventForm.event_date
          ? new Date(eventForm.event_date).toISOString()
          : null,
        status: 'upcoming',
      }

      console.log('Creating event:', payload)

      const { error } = await supabase
        .from('events')
        .insert([payload])

      if (error) throw error

      setEventForm({
        name: '',
        category: 'BAKALOORIYA',
        description: '',
        venue: '',
        event_date: '',
        duration_minutes: 60,
        event_type: 'stage',
        status: 'upcoming',
      })

      await refreshData()
      notify('✓ Event created!')
    } catch (err) {
      console.error('Event creation error:', err)
      alert(err.message || 'Unable to create event.')
    } finally {
      setBusy(false)
    }
  }

  // RESET EVENT FORM
  const resetEventForm = () => {
    setEditingEventId(null)

    setEventForm({
      name: '',
      category: 'BAKALOORIYA',
      description: '',
      venue: '',
      event_date: '',
      duration_minutes: 60,
      event_type: 'stage',
      status: 'upcoming',
    })
  }

  // EDIT EVENT
  const editEvent = (event) => {
    setEditingEventId(event.id)

    setEventForm({
      name: event.name || '',
      category: event.category || 'BAKALOORIYA',
      description: event.description || '',
      venue: event.venue || '',
      event_date: toLocalDateTimeInput(event.event_date),
      duration_minutes: event.duration_minutes || 60,
      event_type: event.event_type || 'stage',
      status: event.status || 'upcoming',
    })

    setActiveTab('Events & Roster')
    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    })
  }

  // UPDATE EVENT
  const updateEvent = async (e) => {
    e.preventDefault()
    if (!editingEventId) return

    setBusy(true)

    try {
      const payload = {
        name: eventForm.name.trim(),
        category: normalizeEventCategory(eventForm.category),
        description: eventForm.description,
        venue: eventForm.venue,
        duration_minutes:
          Number(eventForm.duration_minutes) || 60,
        event_type: eventForm.event_type,
        event_date: eventForm.event_date
          ? new Date(eventForm.event_date).toISOString()
          : null,
        status: 'upcoming',
      }

      console.log('Updating event:', payload)

      const { error } = await supabase
        .from('events')
        .update(payload)
        .eq('id', editingEventId)

      if (error) throw error

      await refreshData()
      resetEventForm()
      notify('✓ Event updated successfully!')
    } catch (err) {
      console.error('Event update error:', err)
      alert(err.message || 'Unable to update event.')
    } finally {
      setBusy(false)
    }
  }

  // REGISTER PARTICIPANT
  const registerParticipant = async (e) => {
    e.preventDefault()

    if (
      !regCategory ||
      !regForm.event_id ||
      !regForm.member_id
    ) {
      alert('Please select a category, event, and student.')
      return
    }

    const selectedEvent = registrationEvents.find(
      (event) =>
        String(event.id) === String(regForm.event_id)
    )

    const selectedMember = registrationMembers.find(
      (member) =>
        String(member.id) === String(regForm.member_id)
    )

    if (!selectedEvent) {
      alert(
        'The selected event does not belong to this category.'
      )
      return
    }

    if (!selectedMember) {
      alert(
        'The selected student is not eligible for this category.'
      )
      return
    }

    const { error } = await supabase
      .from('participants')
      .insert([
        {
          event_id: regForm.event_id,
          member_id: regForm.member_id,
        },
      ])

    if (error) {
      alert(error.message)
    } else {
      await refreshData()

      setRegForm({
        event_id: '',
        member_id: '',
      })

      notify('✓ Participant registered to event!')
    }
  }

  // ADD RESULT
 // ADD RESULT - DUPLICATE PROTECTION
const addResult = async (e) => {
  e.preventDefault()

  // Prevent multiple submissions
  if (resultSubmitting) return

  // Validate event
  if (!resultForm.event_id) {
    alert('Please select an event.')
    return
  }

  // Find selected student
  const chosenMember = members.find(
    (member) =>
      String(member.id) === String(resultForm.member_id)
  )

  // Automatically get student's team if no team was selected
  const finalTeamId =
    resultForm.team_id || chosenMember?.team_id || null

  // Require either a student or a team
  if (!resultForm.member_id && !finalTeamId) {
    alert('Please select a student or a team.')
    return
  }

  // Check whether this student/team already has a result
  const alreadyPublished = results.some((result) => {
    // Only compare results from the same event
    if (
      String(result.event_id) !== String(resultForm.event_id)
    ) {
      return false
    }

    // Individual result: check student ID
    if (resultForm.member_id) {
      return (
        String(result.member_id) ===
        String(resultForm.member_id)
      )
    }

    // Team-only result: check team ID
    return (
      !result.member_id &&
      String(result.team_id) === String(finalTeamId)
    )
  })

  if (alreadyPublished) {
    alert(
      'DUPLICATE RESULT BLOCKED!\n\nThis student or team already has a result for this event.'
    )
    return
  }

  setResultSubmitting(true)

  try {
    // Insert result
    const { error } = await supabase
      .from('results')
      .insert([
        {
          event_id: resultForm.event_id,
          member_id: resultForm.member_id || null,
          team_id: finalTeamId,
          position: Number(resultForm.position),
          points: Number(resultForm.points),
        },
      ])

    if (error) {
      // Database duplicate protection
      if (error.code === '23505') {
        throw new Error(
          'DUPLICATE RESULT BLOCKED! This student or team already has a result for this event.'
        )
      }

      throw error
    }

    // Mark event as completed
    const { error: eventError } = await supabase
      .from('events')
      .update({ status: 'completed' })
      .eq('id', resultForm.event_id)

    if (eventError) {
      console.error(
        'Event status update failed:',
        eventError
      )
    }

    // Refresh leaderboard data
    await refreshData()

    // Reset result form
    setResultForm({
      event_id: '',
      member_id: '',
      team_id: '',
      position: 1,
      points: 10,
    })

    notify('✓ Result published & leaderboard updated!')

  } catch (err) {
    alert(err.message || 'Unable to publish result.')
  } finally {
    setResultSubmitting(false)
  }
}

  // ADD OFFICIAL
  const addOfficial = async (e) => {
    e.preventDefault()
    setBusy(true)

    try {
      let photo_url = null
      const file = e.target.officialPhoto?.files?.[0]

      if (file) {
        photo_url = await uploadMedia(file, 'officials')
      }

      const { error } = await supabase
        .from('officials')
        .insert([
          {
            ...officialForm,
            display_order: Number(
              officialForm.display_order || 0
            ),
            photo_url,
          },
        ])

      if (error) throw error

      setOfficialForm({
        name: '',
        designation: '',
        class_name: '',
        bio: '',
        display_order: 0,
      })

      e.target.reset()

      await refreshData()
      notify('✓ Official added!')
    } catch (err) {
      alert(err.message)
    } finally {
      setBusy(false)
    }
  }

  // ADD ANNOUNCEMENT
  const addAnnouncement = async (e) => {
    e.preventDefault()

    const {
      data: announcement,
      error,
    } = await supabase
      .from('announcements')
      .insert([newsForm])
      .select('id')
      .single()

    if (error) {
      alert(error.message)
    } else {
      setNewsForm({
        title: '',
        content: '',
        is_published: true,
      })

      await refreshData()

      try {
        const {
          data: sessionData,
          error: sessionError,
        } = await supabase.auth.getSession()

        if (sessionError) throw sessionError

        if (!sessionData.session) {
          throw new Error('Your admin session has expired.')
        }

        const response = await fetch(
          '/api/push-notifications',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${sessionData.session.access_token}`,
            },
            body: JSON.stringify({
              action: 'publish',
              announcementId: announcement.id,
            }),
          }
        )

        const result = await response.json()

        if (!response.ok) {
          throw new Error(
            result.error ||
              'Push delivery could not be started.'
          )
        }

        const pushStatus = result.subscribers
          ? `Push sent to ${result.sent}/${result.subscribers} device(s)` +
            (result.failed
              ? `; ${result.failed} failed`
              : '') +
            (result.expired
              ? `; ${result.expired} expired subscription(s) removed`
              : '')
          : 'No students are subscribed for push notifications yet'

        notify(`✓ Announcement saved! ${pushStatus}.`)
      } catch (pushError) {
        console.error(
          'Announcement saved, but push delivery failed:',
          pushError
        )

        notify(
          `✓ Announcement saved, but push delivery failed: ${pushError.message}`
        )
      }
    }
  }

  // UPLOAD PHOTO FRAME
  const uploadFrame = async (e) => {
    e.preventDefault()
    setBusy(true)

    try {
      const file = e.target.frameFile?.files?.[0]

      if (!file) {
        throw new Error(
          'Please choose a transparent PNG file.'
        )
      }

      const frame_url = await uploadMedia(file, 'frames')

      const { error } = await supabase
        .from('photo_frames')
        .insert([
          {
            title: frameTitle,
            frame_url,
            is_active: true,
          },
        ])

      if (error) throw error

      setFrameTitle('')
      e.target.reset()

      await refreshData()
      notify('✓ Photo Studio frame uploaded!')
    } catch (err) {
      alert(err.message)
    } finally {
      setBusy(false)
    }
  }

  // ADMIN DASHBOARD
  return (
    <div className="page-container">
      <div className="admin-topbar">
        <div>
          <div className="section-kicker">
            CONTROL CENTER
          </div>

          <h1>
            Admin <span>Dashboard.</span>
          </h1>
        </div>

        <button
          onClick={handleLogout}
          className="secondary-button"
        >
          Sign Out
        </button>
      </div>

      {msg && (
        <div className="toast-banner">{msg}</div>
      )}

      {/* ADMIN NAVIGATION */}
      <div
        className="pill-group"
        style={{ marginBottom: '28px' }}
      >
        {TABS.map((tab) => (
          <button
            key={tab}
            className={`filter-pill ${
              activeTab === tab ? 'active' : ''
            }`}
            onClick={() => {
              if (
                [
                  'Team Leadership & Access',
                  'Team Submission Control',
                ].includes(tab)
              ) {
                setTeamAdminLoading(true)
                setTeamAdminError('')
                setTeamAdminMessage('')
              }

              setActiveTab(tab)
            }}
          >
            {tab}
          </button>
        ))}
      </div>

{/* WEBSITE ACCESS */}
{activeTab === 'Website Access' && (
  <div className="admin-panel-box">
    <h2>Website Access Control</h2>

    <p style={{ marginBottom: '20px' }}>
      Control whether the public can access the festival website.
      The admin dashboard will remain accessible.
    </p>

    <div
      style={{
        padding: '20px',
        borderRadius: '12px',
        background: settings?.maintenance_mode
          ? '#fff0e9'
          : '#edf7ed',
        marginBottom: '20px',
      }}
    >
      <h3>
        Current status:{' '}
        {settings?.maintenance_mode
          ? 'Maintenance Mode ON'
          : 'Website OPEN'}
      </h3>

      <p style={{ marginTop: '8px' }}>
        {settings?.maintenance_mode
          ? 'Public visitors currently see the maintenance page.'
          : 'Public visitors can currently access the website.'}
      </p>
    </div>

    <button
      type="button"
      className="primary-button"
      onClick={toggleMaintenanceMode}
      disabled={busy}
    >
      {busy
        ? 'Updating...'
        : settings?.maintenance_mode
          ? 'Disable Maintenance Mode'
          : 'Enable Maintenance Mode'}
    </button>
  </div>
)}

      {/* 1. BRANDING */}
      {activeTab === 'Branding' && (
        <form
          className="admin-panel-box"
          onSubmit={saveBranding}
        >
          <h2>Festival Identity & Settings</h2>

          <div className="admin-grid-2">
            <label>
              Festival Name
              <input
                type="text"
                value={currentBrand.festival_name || ''}
                onChange={(e) =>
                  setBrandForm({
                    ...currentBrand,
                    festival_name: e.target.value,
                  })
                }
                required
              />
            </label>

            <label>
              Tagline
              <input
                type="text"
                value={currentBrand.tagline || ''}
                onChange={(e) =>
                  setBrandForm({
                    ...currentBrand,
                    tagline: e.target.value,
                  })
                }
              />
            </label>

            <label>
              Festival Dates
              <input
                type="text"
                value={currentBrand.event_dates || ''}
                onChange={(e) =>
                  setBrandForm({
                    ...currentBrand,
                    event_dates: e.target.value,
                  })
                }
              />
            </label>

            <label>
              Venue
              <input
                type="text"
                value={currentBrand.venue || ''}
                onChange={(e) =>
                  setBrandForm({
                    ...currentBrand,
                    venue: e.target.value,
                  })
                }
              />
            </label>

            <label>
              Festival Logo (Image)
              <input
                type="file"
                name="logoFile"
                accept="image/*"
              />
            </label>

            <label>
              Hero Poster / Banner (Image)
              <input
                type="file"
                name="bannerFile"
                accept="image/*"
              />
            </label>
          </div>

          <label>
            Hero Introduction Paragraph
            <textarea
              rows="3"
              value={currentBrand.introduction || ''}
              onChange={(e) =>
                setBrandForm({
                  ...currentBrand,
                  introduction: e.target.value,
                })
              }
            />
          </label>

          <button
            type="submit"
            disabled={busy}
            className="primary-button"
          >
            {busy ? 'Saving...' : 'Save Festival Settings'}
          </button>
        </form>
      )}

      {/* LIVE STREAM */}
      {activeTab === 'Live Stream' && (
        <form
          className="admin-panel-box live-admin-form"
          onSubmit={saveLiveStream}
        >
          <div className="section-kicker">
            PUBLIC BROADCAST
          </div>

          <h2>Manage YouTube Live Stream</h2>

          <p>
            Set or update the YouTube video link shown on the
            public Watch Live page. Clear the field and save to
            remove the stream.
          </p>

          <label htmlFor="youtube-live-url">
            YouTube live video URL
          </label>

          <input
            id="youtube-live-url"
            type="url"
            value={currentBrand?.youtube_live_url || ''}
            placeholder="https://www.youtube.com/live/…"
            onChange={(e) =>
              setBrandForm({
                ...(currentBrand || {}),
                youtube_live_url: e.target.value,
              })
            }
          />

          <small>
            Use a YouTube video link such as youtube.com/live/…,
            youtube.com/watch?v=…, or youtu.be/…
          </small>

          <button
            type="submit"
            disabled={busy}
            className="primary-button"
          >
            {busy ? 'Saving...' : 'Save Stream Link'}
          </button>
        </form>
      )}

      {/* 2. TEAMS & DIVISIONS */}
      {activeTab === 'Teams & Divisions' && (
        <div className="admin-split">
          <div className="admin-panel-box">
            <h2>Add Team</h2>

            <form
              onSubmit={addTeam}
              className="admin-form"
            >
              <input
                type="text"
                placeholder="Team Name (e.g., Phoenix House)"
                value={teamForm.name}
                onChange={(e) =>
                  setTeamForm({
                    ...teamForm,
                    name: e.target.value,
                  })
                }
                required
              />

              <textarea
                rows="2"
                placeholder="Team Motto / Description"
                value={teamForm.description}
                onChange={(e) =>
                  setTeamForm({
                    ...teamForm,
                    description: e.target.value,
                  })
                }
              />

              <label>
                Team Logo
                <input
                  type="file"
                  name="teamLogo"
                  accept="image/*"
                />
              </label>

              <button
                type="submit"
                disabled={busy}
                className="primary-button"
              >
                Add Team
              </button>
            </form>

            <div className="admin-list">
              {teams.map((team) => (
                <div
                  className="admin-list-item"
                  key={team.id}
                >
                  <span>
                    <strong>{team.name}</strong>
                  </span>

                  <button
                    onClick={() =>
                      deleteRow('teams', team.id)
                    }
                    className="delete-btn"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="admin-panel-box">
            <h2>Manage Divisions</h2>

            <form
              onSubmit={addDivision}
              className="admin-form"
            >
              <input
                type="text"
                placeholder="New Division Name"
                value={divName}
                onChange={(e) => setDivName(e.target.value)}
                required
              />

              <button
                type="submit"
                className="primary-button"
              >
                Add Division
              </button>
            </form>

            <div className="admin-list">
              {divisions.map((division) => (
                <div
                  className="admin-list-item"
                  key={division.id}
                >
                  <span>{division.name}</span>

                  <button
                    onClick={() =>
                      deleteRow('divisions', division.id)
                    }
                    className="delete-btn"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TEAM LEADERSHIP & ACCESS */}
      {activeTab === 'Team Leadership & Access' && (
        <div className="admin-split team-admin-layout">
          <section className="admin-panel-box">
            <h2>Team Leadership</h2>

            <p className="team-admin-description">
              Assign the public-facing Leader, Vice Leader, and
              Team Icon names for each team.
            </p>

            {teams.map((team) => {
              const values = leadershipDrafts[team.id] || {
                leader_name: team.leader_name || '',
                vice_leader_name:
                  team.vice_leader_name || '',
                team_icon_name:
                  team.team_icon_name || '',
              }

              return (
                <form
                  className="team-leadership-editor"
                  key={team.id}
                  onSubmit={(event) =>
                    saveTeamLeadership(event, team)
                  }
                >
                  <h3>{team.name}</h3>

                  {[
                    ['leader_name', 'Leader'],
                    ['vice_leader_name', 'Vice Leader'],
                    ['team_icon_name', 'Team Icon'],
                  ].map(([field, label]) => (
                    <label key={field}>
                      {label}

                      <input
                        type="text"
                        value={values[field]}
                        onChange={(event) =>
                          setLeadershipDrafts((current) => ({
                            ...current,
                            [team.id]: {
                              ...values,
                              [field]: event.target.value,
                            },
                          }))
                        }
                      />
                    </label>
                  ))}

                  <button
                    type="submit"
                    className="primary-button"
                    disabled={busy}
                  >
                    Save Leadership
                  </button>
                </form>
              )
            })}
          </section>

          <section className="admin-panel-box">
            <h2>Individual Team Accounts</h2>

            <p className="team-admin-description">
              Create a unique sign-in for each designation.
              Never reuse credentials between team members.
            </p>

            <form
              className="team-account-form"
              onSubmit={createTeamAccount}
            >
              <select
                value={teamAccountForm.team_id}
                onChange={(event) =>
                  setTeamAccountForm({
                    ...teamAccountForm,
                    team_id: event.target.value,
                  })
                }
                required
              >
                <option value="">Select team</option>

                {teams.map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.name}
                  </option>
                ))}
              </select>

              <select
                value={teamAccountForm.designation}
                onChange={(event) =>
                  setTeamAccountForm({
                    ...teamAccountForm,
                    designation: event.target.value,
                  })
                }
              >
                <option>Leader</option>
                <option>Vice Leader</option>
                <option>Team Icon</option>
              </select>

              <input
                type="email"
                placeholder="Individual email address"
                value={teamAccountForm.email}
                onChange={(event) =>
                  setTeamAccountForm({
                    ...teamAccountForm,
                    email: event.target.value,
                  })
                }
                required
              />

              <input
                type="password"
                placeholder="Temporary password (min. 12 characters)"
                value={teamAccountForm.password}
                onChange={(event) =>
                  setTeamAccountForm({
                    ...teamAccountForm,
                    password: event.target.value,
                  })
                }
                minLength={12}
                required
              />

              <button
                type="submit"
                className="primary-button"
                disabled={busy}
              >
                {busy ? 'Creating…' : 'Create Team Account'}
              </button>
            </form>

            <div className="team-account-reset">
              <label>
                Replacement password for reset (min. 12 characters)

                <input
                  type="password"
                  value={replacementPassword}
                  onChange={(event) =>
                    setReplacementPassword(event.target.value)
                  }
                  minLength={12}
                />
              </label>
            </div>

            {teamAdminError && (
              <p className="team-error" role="alert">
                {teamAdminError}
              </p>
            )}

            {teamAdminMessage && (
              <p className="team-success" role="status">
                {teamAdminMessage}
              </p>
            )}

            {teamAdminLoading ? (
              <p>Loading accounts…</p>
            ) : adminTeamAccounts.length === 0 ? (
              <p className="team-admin-description">
                No team accounts created.
              </p>
            ) : (
              <div className="admin-list">
                {adminTeamAccounts.map((account) => (
                  <div
                    className="admin-list-item team-account-row"
                    key={account.user_id}
                  >
                    <span>
                      <strong>{account.email}</strong>

                      <small>
                        {teams.find(
                          (team) =>
                            String(team.id) ===
                            String(account.team_id)
                        )?.name || 'Unknown team'}
                        {' · '}
                        {account.designation}
                        {' · '}
                        {account.is_active
                          ? 'Active'
                          : 'Inactive'}
                      </small>
                    </span>

                    <div className="team-account-actions">
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() =>
                          manageTeamAccount('reset', account)
                        }
                        disabled={
                          busy ||
                          replacementPassword.length < 12
                        }
                      >
                        Reset password
                      </button>

                      <button
                        type="button"
                        className={
                          account.is_active
                            ? 'delete-btn'
                            : 'secondary-button'
                        }
                        onClick={() =>
                          manageTeamAccount(
                            account.is_active
                              ? 'deactivate'
                              : 'activate',
                            account
                          )
                        }
                        disabled={busy}
                      >
                        {account.is_active
                          ? 'Deactivate'
                          : 'Activate'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TEAM SUBMISSION CONTROL */}
      {activeTab === 'Team Submission Control' && (
        <div className="admin-split team-admin-layout">
          <section className="admin-panel-box team-submission-panel">
            <h2>Team Submission Control</h2>

            <p className="team-admin-description">
              Review the selected team's registration summary
              before locking. Locking applies to that team only.
            </p>

            {teamAdminError && (
              <p className="team-error" role="alert">
                {teamAdminError}
              </p>
            )}

            {teamAdminMessage && (
              <p className="team-success" role="status">
                {teamAdminMessage}
              </p>
            )}

            {teamAdminLoading ? (
              <p>Loading submission status…</p>
            ) : !submissionTeam ? (
              <p>No teams have been created.</p>
            ) : (
              <>
                <label className="team-control-selector">
                  Team

                  <select
                    value={submissionTeam.id}
                    onChange={(event) =>
                      setSelectedControlTeam(
                        event.target.value
                      )
                    }
                  >
                    {teams.map((team) => (
                      <option
                        key={team.id}
                        value={team.id}
                      >
                        {team.name}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="team-control-grid">
                  {[
                    [
                      'members',
                      'Member Registration',
                      submissionControl?.member_registration_state ||
                        'LOCKED',
                    ],
                    [
                      'events',
                      'Event Participation Registration',
                      submissionControl?.event_registration_state ||
                        'LOCKED',
                    ],
                  ].map(([kind, label, value]) => (
                    <label
                      className="team-control-card"
                      key={kind}
                    >
                      <span>{label}</span>

                      <select
                        value={value}
                        onChange={(event) =>
                          setTeamSubmissionState(
                            submissionTeam,
                            kind,
                            event.target.value
                          )
                        }
                        disabled={busy}
                      >
                        <option value="OPEN">OPEN</option>
                        <option value="LOCKED">LOCKED</option>
                        <option value="REOPENED">REOPENED</option>
                      </select>
                    </label>
                  ))}
                </div>

                <div className="team-review-summary">
                  <h3>Event Submission Review</h3>

                  <div className="team-review-stats">
                    <span>
                      <strong>{reviewParticipants.length}</strong>
                      {' '}registered participants
                    </span>

                    <span>
                      <strong>{reviewMissingEvents.length}</strong>
                      {' '}events without registrations
                    </span>

                    <span>
                      <strong>{reviewDuplicates.length}</strong>
                      {' '}duplicate warnings
                    </span>

                    <span>
                      Last modification:{' '}
                      {teamActivity.find(
                        (entry) =>
                          String(entry.team_id) ===
                          String(submissionTeam.id)
                      )?.created_at
                        ? new Date(
                            teamActivity.find(
                              (entry) =>
                                String(entry.team_id) ===
                                String(submissionTeam.id)
                            ).created_at
                          ).toLocaleString()
                        : 'Not available'}
                    </span>
                  </div>

                  <div className="team-review-events">
                    {events.map((event) => {
                      const eventParticipants =
                        reviewParticipants.filter(
                          (participant) =>
                            String(participant.event_id) ===
                            String(event.id)
                        )

                      return (
                        <div key={event.id}>
                          <strong>{event.name}</strong>

                          {eventParticipants.length === 0 ? (
                            <span>No participants submitted</span>
                          ) : (
                            <span>
                              {eventParticipants
                                .map(
                                  (participant) =>
                                    members.find(
                                      (member) =>
                                        String(member.id) ===
                                        String(participant.member_id)
                                    )?.name || 'Unknown member'
                                )
                                .join(', ')}
                            </span>
                          )}
                        </div>
                      )
                    })}

                    {reviewDuplicates.map(
                      (participant, index) => (
                        <p
                          className="team-error"
                          key={`${participant.id}-${index}`}
                        >
                          Duplicate:{' '}
                          {members.find(
                            (member) =>
                              String(member.id) ===
                              String(participant.member_id)
                          )?.name || 'Unknown member'}{' '}
                          is registered more than once for{' '}
                          {events.find(
                            (event) =>
                              String(event.id) ===
                              String(participant.event_id)
                          )?.name || 'an event'}.
                        </p>
                      )
                    )}

                    {reviewMissingEvents.length > 0 && (
                      <p className="team-admin-description">
                        Missing registrations:{' '}
                        {reviewMissingEvents
                          .map((event) => event.name)
                          .join(', ')}
                      </p>
                    )}
                  </div>
                </div>
              </>
            )}
          </section>

          <section className="admin-panel-box">
            <h2>Team Activity History</h2>

            <label className="team-control-selector">
              Team

              <select
                value={
                  selectedActivityTeam || teams[0]?.id || ''
                }
                onChange={(event) =>
                  setSelectedActivityTeam(event.target.value)
                }
              >
                {teams.map((team) => (
                  <option
                    key={team.id}
                    value={team.id}
                  >
                    {team.name}
                  </option>
                ))}
              </select>
            </label>

            <div className="team-activity-list">
              {teamActivity
                .filter(
                  (entry) =>
                    String(entry.team_id) ===
                    String(
                      selectedActivityTeam || teams[0]?.id
                    )
                )
                .map((entry) => {
                  const values =
                    entry.new_values ||
                    entry.old_values ||
                    {}

                  const affected =
                    entry.entity_type === 'member'
                      ? values.name
                      : entry.entity_type ===
                          'event_registration'
                        ? `${
                            members.find(
                              (member) =>
                                String(member.id) ===
                                String(values.member_id)
                            )?.name || 'Participant'
                          } · ${
                            events.find(
                              (event) =>
                                String(event.id) ===
                                String(values.event_id)
                            )?.name || 'Event'
                          }`
                        : entry.entity_type === 'team'
                          ? 'Leadership assignments'
                          : 'Submission settings'

                  return (
                    <article key={entry.id}>
                      <div>
                        <strong>
                          {entry.action} ·{' '}
                          {entry.entity_type.replace('_', ' ')}
                        </strong>

                        <span>
                          {affected} ·{' '}
                          {entry.actor_email ||
                            'Festival administrator'}
                        </span>

                        {(entry.old_values ||
                          entry.new_values) && (
                          <details>
                            <summary>
                              View recorded changes
                            </summary>

                            <pre>
                              {JSON.stringify(
                                {
                                  previous: entry.old_values,
                                  updated: entry.new_values,
                                },
                                null,
                                2
                              )}
                            </pre>
                          </details>
                        )}
                      </div>

                      <time>
                        {new Date(
                          entry.created_at
                        ).toLocaleString()}
                      </time>
                    </article>
                  )
                })}

              {teamActivity.filter(
                (entry) =>
                  String(entry.team_id) ===
                  String(
                    selectedActivityTeam || teams[0]?.id
                  )
              ).length === 0 && (
                <p className="team-admin-description">
                  No activity recorded for this team.
                </p>
              )}
            </div>
          </section>
        </div>
      )}

      {/* 3. MEMBERS */}
      {activeTab === 'Members' && (
        <div className="admin-panel-box">
          <h2>Add Student Member</h2>

          <form
            onSubmit={addMember}
            className="admin-grid-2"
          >
            <input
              type="text"
              placeholder="Student Full Name"
              value={memberForm.name}
              onChange={(e) =>
                setMemberForm({
                  ...memberForm,
                  name: e.target.value,
                })
              }
              required
            />

            <input
              type="text"
              placeholder="Class / Department (e.g., B.Com Final)"
              value={memberForm.class_name}
              onChange={(e) =>
                setMemberForm({
                  ...memberForm,
                  class_name: e.target.value,
                })
              }
            />

            <input
              type="text"
              placeholder="Chest Number (optional; unique)"
              value={memberForm.chest_number}
              onChange={(e) =>
                setMemberForm({
                  ...memberForm,
                  chest_number: e.target.value,
                })
              }
            />

            <select
              value={memberForm.team_id}
              onChange={(e) =>
                setMemberForm({
                  ...memberForm,
                  team_id: e.target.value,
                })
              }
            >
              <option value="">-- Select Team --</option>

              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>

            <select
              value={memberForm.division_id}
              onChange={(e) =>
                setMemberForm({
                  ...memberForm,
                  division_id: e.target.value,
                })
              }
            >
              <option value="">-- Select Division --</option>

              {divisions.map((division) => (
                <option
                  key={division.id}
                  value={division.id}
                >
                  {division.name}
                </option>
              ))}
            </select>

            <label>
              Student Photo

              <input
                type="file"
                name="memberPhoto"
                accept="image/*"
              />
            </label>

            <button
              type="submit"
              disabled={busy}
              className="primary-button"
            >
              Add Member
            </button>
          </form>

          <div
            className="admin-list"
            style={{ marginTop: '24px' }}
          >
            {members.map((member) => (
              <div
                className="admin-list-item"
                key={member.id}
              >
                <span>
                  <strong>{member.name}</strong>{' '}
                  ({member.class_name || 'Student'}) —{' '}
                  {teams.find(
                    (team) => team.id === member.team_id
                  )?.name || 'No Team'}{' '}
                  <span className="chest-number-badge">
                    {member.chest_number || 'No chest number'}
                  </span>
                </span>

                <button
                  onClick={() =>
                    deleteRow('members', member.id)
                  }
                  className="delete-btn"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>

          <details
            className="chest-management-option"
            open
          >
            <summary>Chest Number Options</summary>

            <section className="chest-print-area">
              <div className="chest-management-heading">
                <div>
                  <span className="section-kicker">
                    STUDENT IDENTIFICATION
                  </span>

                  <h2>Manage Chest Numbers</h2>

                  <p>
                    Assign a unique chest number to each student.
                    Automatically generated numbers use the
                    IQD-000001 format.
                  </p>
                </div>

                <div className="chest-management-actions chest-screen-only">
                  <button
                    type="button"
                    className="primary-button"
                    onClick={generateMissingChestNumbers}
                    disabled={
                      generatingChestNumbers ||
                      assignedChestNumberCount === members.length
                    }
                  >
                    {generatingChestNumbers
                      ? 'Generating...'
                      : 'Generate Missing Numbers'}
                  </button>

                  <button
                    type="button"
                    className="secondary-button"
                    onClick={exportChestNumbers}
                  >
                    Export CSV
                  </button>

                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => window.print()}
                  >
                    Print / Save PDF
                  </button>
                </div>
              </div>

              <div className="chest-summary-grid">
                <div className="chest-summary-card">
                  <span>Total students</span>
                  <strong>{members.length}</strong>
                </div>

                <div className="chest-summary-card">
                  <span>Assigned</span>
                  <strong>{assignedChestNumberCount}</strong>
                </div>

                <div className="chest-summary-card">
                  <span>Unassigned</span>
                  <strong>
                    {members.length - assignedChestNumberCount}
                  </strong>
                </div>
              </div>

              <div className="chest-filters chest-screen-only">
                <input
                  type="search"
                  value={chestSearch}
                  onChange={(e) =>
                    setChestSearch(e.target.value)
                  }
                  placeholder="Search name, class, team, division or chest number"
                  aria-label="Search students by name, class, team, division, or chest number"
                />

                <select
                  value={chestTeamFilter}
                  onChange={(e) =>
                    setChestTeamFilter(e.target.value)
                  }
                  aria-label="Filter by team"
                >
                  <option value="">All teams</option>

                  {teams.map((team) => (
                    <option
                      key={team.id}
                      value={team.id}
                    >
                      {team.name}
                    </option>
                  ))}
                </select>

                <select
                  value={chestDivisionFilter}
                  onChange={(e) =>
                    setChestDivisionFilter(e.target.value)
                  }
                  aria-label="Filter by division"
                >
                  <option value="">All divisions</option>

                  {divisions.map((division) => (
                    <option
                      key={division.id}
                      value={division.id}
                    >
                      {division.name}
                    </option>
                  ))}
                </select>

                <select
                  value={chestStatusFilter}
                  onChange={(e) =>
                    setChestStatusFilter(e.target.value)
                  }
                  aria-label="Filter by chest number assignment"
                >
                  <option value="all">All students</option>
                  <option value="assigned">Assigned</option>
                  <option value="unassigned">Unassigned</option>
                </select>
              </div>

              <div className="chest-table-wrap">
                <table className="chest-table">
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Class</th>
                      <th>Team</th>
                      <th>Division</th>
                      <th>Chest Number</th>
                      <th className="chest-screen-only">
                        Action
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredChestMembers.map((member) => {
                      const chestNumber =
                        chestNumberDrafts[member.id] ??
                        member.chest_number ??
                        ''

                      const teamName =
                        teams.find(
                          (team) =>
                            String(team.id) ===
                            String(member.team_id)
                        )?.name || 'Unassigned'

                      const divisionName =
                        divisions.find(
                          (division) =>
                            String(division.id) ===
                            String(member.division_id)
                        )?.name || 'Unassigned'

                      return (
                        <tr key={member.id}>
                          <td>
                            <strong>{member.name}</strong>
                          </td>

                          <td>{member.class_name || '—'}</td>
                          <td>{teamName}</td>
                          <td>{divisionName}</td>

                          <td className="chest-number-cell">
                            <input
                              className="chest-cell-editor chest-screen-only"
                              type="text"
                              value={chestNumber}
                              onChange={(e) =>
                                setChestNumberDrafts(
                                  (current) => ({
                                    ...current,
                                    [member.id]: e.target.value,
                                  })
                                )
                              }
                              aria-label={`Chest number for ${member.name}`}
                            />

                            <span className="chest-print-value">
                              {member.chest_number ||
                                'Unassigned'}
                            </span>
                          </td>

                          <td className="chest-screen-only">
                            <button
                              type="button"
                              className="chest-save-button"
                              onClick={() =>
                                saveChestNumber(member)
                              }
                              disabled={
                                chestSavingId === member.id
                              }
                            >
                              {chestSavingId === member.id
                                ? 'Saving...'
                                : 'Save'}
                            </button>
                          </td>
                        </tr>
                      )
                    })}

                    {filteredChestMembers.length === 0 && (
                      <tr>
                        <td
                          colSpan="6"
                          className="chest-empty-row"
                        >
                          No students match these filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </details>
        </div>
      )}

      {/* 4. EVENTS & ROSTER */}
      {activeTab === 'Events & Roster' && (
        <div className="admin-split">
         
{/* CREATE / EDIT EVENT */}
<div className="admin-panel-box">
  <h2>
    {editingEventId ? 'Edit Event' : 'Create Event'}
  </h2>

  <form
    onSubmit={editingEventId ? updateEvent : addEvent}
    className="admin-form"
  >
    <input
      type="text"
      placeholder="Event Name (e.g., Classical Solo Song)"
      value={eventForm.name}
      onChange={(e) =>
        setEventForm({
          ...eventForm,
          name: e.target.value,
        })
      }
      required
    />

    <select
      value={eventForm.category}
      onChange={(e) =>
        setEventForm({
          ...eventForm,
          category: e.target.value,
        })
      }
    >
      <option value="BAKALOORIYA">BAKALOORIYA</option>
      <option value="ULYA">ULYA</option>
      <option value="SANAVIYYA">SANAVIYYA</option>
      <option value="HOUSE">House</option>
      <option value="GENERAL">General</option>
    </select>

    <input
      type="text"
      placeholder="Venue (e.g., Stage 1 - Main Hall)"
      value={eventForm.venue}
      onChange={(e) =>
        setEventForm({
          ...eventForm,
          venue: e.target.value,
        })
      }
    />

    <input
      type="datetime-local"
      value={eventForm.event_date}
      onChange={(e) =>
        setEventForm({
          ...eventForm,
          event_date: e.target.value,
        })
      }
    />

    <input
      type="number"
      min="1"
      step="1"
      placeholder="Duration in minutes"
      value={eventForm.duration_minutes}
      onChange={(e) =>
        setEventForm({
          ...eventForm,
          duration_minutes: e.target.value,
        })
      }
      required
    />

    <select
      value={eventForm.event_type}
      onChange={(e) =>
        setEventForm({
          ...eventForm,
          event_type: e.target.value,
        })
      }
    >
      <option value="stage">Stage Event</option>
      <option value="off-stage">Off-Stage Event</option>
    </select>

    <textarea
      rows="2"
      placeholder="Event rules or description"
      value={eventForm.description}
      onChange={(e) =>
        setEventForm({
          ...eventForm,
          description: e.target.value,
        })
      }
    />

    <div
      style={{
        display: 'flex',
        gap: '10px',
        flexWrap: 'wrap',
      }}
    >
      <button
        type="submit"
        disabled={busy}
        className="primary-button"
      >
        {busy
          ? 'Saving...'
          : editingEventId
            ? 'Save Event Changes'
            : 'Create Event'}
      </button>

      {editingEventId && (
        <button
          type="button"
          onClick={resetEventForm}
          className="secondary-button"
        >
          Cancel Editing
        </button>
      )}
    </div>
  </form>

  {/* SEARCH EVENTS */}
  <input
    type="text"
    placeholder="Search event by name or category..."
    value={eventListSearch}
    onChange={(e) => setEventListSearch(e.target.value)}
    style={{
      width: '100%',
      padding: '12px',
      marginTop: '16px',
      marginBottom: '12px',
      borderRadius: '8px',
    }}
  />

  {/* EVENT LIST */}
  <div className="admin-list">
    {events
      .filter((event) =>
        `${event.name} ${event.category}`
          .toLowerCase()
          .includes(eventListSearch.toLowerCase())
      )
      .map((event) => {
        const state = getEventState(event)

        return (
          <div
            className="admin-list-item"
            key={event.id}
          >
            <span>
              <strong>{event.name}</strong>{' '}
              [{event.category}]

              <small
                style={{
                  display: 'block',
                  color: 'var(--muted)',
                  marginTop: '4px',
                }}
              >
                {event.event_type === 'off-stage'
                  ? 'Off-stage'
                  : 'Stage'}{' '}
                · {event.duration_minutes || 60} min · {state}
              </small>
            </span>

            <div
              style={{
                display: 'flex',
                gap: '8px',
              }}
            >
              <button
                type="button"
                onClick={() => editEvent(event)}
                className="secondary-button"
              >
                Edit
              </button>

              <button
                type="button"
                onClick={() => deleteRow('events', event.id)}
                className="delete-btn"
              >
                Delete
              </button>
            </div>
          </div>
        )
      })}

    {events.filter((event) =>
      `${event.name} ${event.category}`
        .toLowerCase()
        .includes(eventListSearch.toLowerCase())
    ).length === 0 && (
      <p>No matching events found.</p>
    )}
  </div>
</div>


          {/* REGISTER PARTICIPANT */}
          <div className="admin-panel-box">
            <h2>Register Participant to Event</h2>

            <form
              onSubmit={registerParticipant}
              className="admin-form"
            >
              {/* CATEGORY SELECTOR */}
              <label>
                Select Category

                <select
                  value={regCategory}
                  onChange={(e) => {
                    setRegCategory(e.target.value)

                    setRegForm({
                      event_id: '',
                      member_id: '',
                    })
                  }}
                  required
                >
                  <option value="">
                    -- Choose Category --
                  </option>

                  <option value="BAKALOORIYA">
                    BAKALOORIYA
                  </option>

                  <option value="ULYA">ULYA</option>

                  <option value="SANAVIYYA">
                    SANAVIYYA
                  </option>

                  <option value="HOUSE">HOUSE</option>

                  <option value="GENERAL">GENERAL</option>
                </select>
              </label>

              {/* FILTERED EVENT SELECTOR */}
              <label>
                Select Event

                <select
                  value={regForm.event_id}
                  onChange={(e) =>
                    setRegForm({
                      ...regForm,
                      event_id: e.target.value,
                      member_id: '',
                    })
                  }
                  required
                  disabled={!regCategory}
                >
                  <option value="">
                    -- Choose Event --
                  </option>

                  {registrationEvents.map((event) => (
                    <option
                      key={event.id}
                      value={event.id}
                    >
                      {event.name}
                    </option>
                  ))}
                </select>
              </label>

              {/* FILTERED STUDENT SELECTOR */}
              <label>
                Select Student

                <select
                  value={regForm.member_id}
                  onChange={(e) =>
                    setRegForm({
                      ...regForm,
                      member_id: e.target.value,
                    })
                  }
                  required
                  disabled={!regCategory}
                >
                  <option value="">
                    -- Choose Student --
                  </option>

                  {registrationMembers.map((member) => (
                    <option
                      key={member.id}
                      value={member.id}
                    >
                      {member.name}
                    </option>
                  ))}
                </select>
              </label>

              {regCategory && (
                <small className="muted-text">
                  {regCategory === 'HOUSE' ||
                  regCategory === 'GENERAL'
                    ? `Showing all ${registrationMembers.length} students from all divisions.`
                    : `Showing ${registrationMembers.length} students from the ${regCategory} division.`}
                </small>
              )}

              {regCategory &&
                registrationEvents.length === 0 && (
                  <p className="muted-text">
                    No events are available in this category.
                  </p>
                )}

              {regCategory &&
                registrationMembers.length === 0 && (
                  <p className="muted-text">
                    No students found for this category. Check
                    the students' division assignments.
                  </p>
                )}

              <button
                type="submit"
                className="primary-button"
                disabled={
                  !regCategory ||
                  !regForm.event_id ||
                  !regForm.member_id
                }
              >
                Assign Participant
              </button>
            </form>

            {/* REGISTERED PARTICIPANTS */}
            <div className="admin-list">
              {participants.slice(0, 20).map((participant) => {
                const eventName = events.find(
                  (event) =>
                    String(event.id) ===
                    String(participant.event_id)
                )?.name

                const studentName = members.find(
                  (member) =>
                    String(member.id) ===
                    String(participant.member_id)
                )?.name

                return (
                  <div
                    className="admin-list-item"
                    key={participant.id}
                  >
                    <span>
                      {studentName || 'Unknown student'} →{' '}
                      <strong>
                        {eventName || 'Unknown event'}
                      </strong>
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        deleteRow(
                          'participants',
                          participant.id
                        )
                      }
                      className="delete-btn"
                    >
                      Remove
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* 5. RESULTS */}
    
      {/* 5. RESULTS */}
      {activeTab === 'Results' && (
        <div className="admin-panel-box">
          <h2>Publish Competition Result</h2>

          <form
            onSubmit={addResult}
            className="admin-grid-2"
          >
            {/* SEARCH AND SELECT EVENT */}
            <div>
              <input
                type="text"
                placeholder="Search event by name or category..."
                value={resultEventSearch}
                onChange={(e) =>
                  setResultEventSearch(e.target.value)
                }
              />

              <select
                value={resultForm.event_id}
                onChange={(e) =>
                  setResultForm({
                    ...resultForm,
                    event_id: e.target.value,
                    member_id: '',
                    team_id: '',
                  })
                }
                required
              >
                <option value="">-- Select Event --</option>

                {events
                  .filter((event) =>
                    `${event.name} ${event.category}`
                      .toLowerCase()
                      .includes(
                        resultEventSearch.trim().toLowerCase()
                      )
                  )
                  .map((event) => (
                    <option key={event.id} value={event.id}>
                      {event.name} ({event.category})
                    </option>
                  ))}
              </select>
            </div>

            {/* SELECT WINNING STUDENT */}
            <select
              value={resultForm.member_id}
              onChange={(e) =>
                setResultForm({
                  ...resultForm,
                  member_id: e.target.value,
                })
              }
            >
              <option value="">
                {resultForm.event_id
                  ? resultParticipants.length
                    ? '-- Winning Student (Optional for Team Event) --'
                    : '-- No participants registered for this event --'
                  : '-- Select an event first --'}
              </option>

              {resultParticipants.map((member) => (
                <option
                  key={member.id}
                  value={member.id}
                >
                  {member.name}
                </option>
              ))}
            </select>

            {/* SELECT WINNING TEAM */}
            <select
              value={resultForm.team_id}
              onChange={(e) =>
                setResultForm({
                  ...resultForm,
                  team_id: e.target.value,
                })
              }
            >
              <option value="">
                -- Winning Team (Auto-fills from student if blank) --
              </option>

              {teams.map((team) => (
                <option
                  key={team.id}
                  value={team.id}
                >
                  {team.name}
                </option>
              ))}
            </select>

            {/* SELECT POSITION */}
            <select
              value={resultForm.position}
              onChange={(e) =>
                setResultForm({
                  ...resultForm,
                  position: e.target.value,
                })
              }
            >
              <option value={1}>1st Place (First)</option>
              <option value={2}>2nd Place (Second)</option>
              <option value={3}>3rd Place (Third)</option>
            </select>

            {/* ENTER POINTS */}
            <input
              type="number"
              step="0.5"
              placeholder="Points Awarded (e.g., 10)"
              value={resultForm.points}
              onChange={(e) =>
                setResultForm({
                  ...resultForm,
                  points: e.target.value,
                })
              }
              required
            />

            <button
              type="submit"
              className="primary-button"
              disabled={resultSubmitting}
            >
              {resultSubmitting
                ? 'Publishing...'
                : 'Publish Result'}
            </button>
          </form>

          {/* PUBLISHED RESULTS */}
          <div
            className="admin-list"
            style={{ marginTop: '24px' }}
          >
            {results.map((result) => (
              <div
                className="admin-list-item"
                key={result.id}
              >
                <span>
                  <strong>#{result.position}</strong> •{' '}
                  {events.find(
                    (event) =>
                      event.id === result.event_id
                  )?.name}{' '}
                  —{' '}
                  {members.find(
                    (member) =>
                      member.id === result.member_id
                  )?.name ||
                    teams.find(
                      (team) => team.id === result.team_id
                    )?.name}{' '}
                  (+{result.points} pts)
                </span>

                <button
                  onClick={() =>
                    deleteRow('results', result.id)
                  }
                  className="delete-btn"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        </div>
      )}


      {/* 6. OFFICIALS & NEWS */}
      {activeTab === 'Officials & News' && (
        <div className="admin-split">
          <div className="admin-panel-box">
            <h2>Add Festival Official</h2>

            <form
              onSubmit={addOfficial}
              className="admin-form"
            >
              <input
                type="text"
                placeholder="Official Name"
                value={officialForm.name}
                onChange={(e) =>
                  setOfficialForm({
                    ...officialForm,
                    name: e.target.value,
                  })
                }
                required
              />

              <input
                type="text"
                placeholder="Designation (e.g., Arts Club Secretary)"
                value={officialForm.designation}
                onChange={(e) =>
                  setOfficialForm({
                    ...officialForm,
                    designation: e.target.value,
                  })
                }
              />

              <input
                type="text"
                placeholder="Class or Department"
                value={officialForm.class_name}
                onChange={(e) =>
                  setOfficialForm({
                    ...officialForm,
                    class_name: e.target.value,
                  })
                }
              />

              <textarea
                rows="2"
                placeholder="Short Bio"
                value={officialForm.bio}
                onChange={(e) =>
                  setOfficialForm({
                    ...officialForm,
                    bio: e.target.value,
                  })
                }
              />

              <label>
                Profile Photo

                <input
                  type="file"
                  name="officialPhoto"
                  accept="image/*"
                />
              </label>

              <button
                type="submit"
                disabled={busy}
                className="primary-button"
              >
                Add Official
              </button>
            </form>

            <div className="admin-list">
              {officials.map((official) => (
                <div
                  className="admin-list-item"
                  key={official.id}
                >
                  <span>
                    <strong>{official.name}</strong>{' '}
                    ({official.designation})
                  </span>

                  <button
                    onClick={() =>
                      deleteRow('officials', official.id)
                    }
                    className="delete-btn"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="admin-panel-box">
            <h2>Publish Announcement</h2>

            <form
              onSubmit={addAnnouncement}
              className="admin-form"
            >
              <input
                type="text"
                placeholder="Announcement Title"
                value={newsForm.title}
                onChange={(e) =>
                  setNewsForm({
                    ...newsForm,
                    title: e.target.value,
                  })
                }
                required
              />

              <textarea
                rows="3"
                placeholder="Announcement Details..."
                value={newsForm.content}
                onChange={(e) =>
                  setNewsForm({
                    ...newsForm,
                    content: e.target.value,
                  })
                }
                required
              />

              <button
                type="submit"
                className="primary-button"
              >
                Publish Announcement
              </button>
            </form>

            <div className="admin-list">
              {announcements.map((announcement) => (
                <div
                  className="admin-list-item"
                  key={announcement.id}
                >
                  <span>
                    <strong>{announcement.title}</strong>
                  </span>

                  <button
                    onClick={() =>
                      deleteRow(
                        'announcements',
                        announcement.id
                      )
                    }
                    className="delete-btn"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 7. PHOTO FRAMES */}
      {activeTab === 'Photo Frames' && (
        <div className="admin-panel-box">
          <h2>
            Manage Photo Studio Frames (Transparent PNGs)
          </h2>

          <p
            className="muted-text"
            style={{ marginBottom: '16px' }}
          >
            Upload square (1080×1080) transparent PNG overlays
            so students can frame their photos in Photo Studio.
          </p>

          <form
            onSubmit={uploadFrame}
            className="admin-grid-2"
          >
            <input
              type="text"
              placeholder="Frame Name (e.g., Official Fest Poster Frame)"
              value={frameTitle}
              onChange={(e) =>
                setFrameTitle(e.target.value)
              }
              required
            />

            <input
              type="file"
              name="frameFile"
              accept="image/png"
              required
            />

            <button
              type="submit"
              disabled={busy}
              className="primary-button"
            >
              {busy ? 'Uploading...' : 'Upload Frame'}
            </button>
          </form>

          <div
            className="admin-list"
            style={{ marginTop: '24px' }}
          >
            {frames.map((frame) => (
              <div
                className="admin-list-item"
                key={frame.id}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                  }}
                >
                  <img
                    src={frame.frame_url}
                    alt={frame.title}
                    style={{
                      width: '44px',
                      height: '44px',
                      objectFit: 'contain',
                      background: '#000',
                    }}
                  />

                  <strong>{frame.title}</strong>
                </div>

                <button
                  onClick={() =>
                    deleteRow('photo_frames', frame.id)
                  }
                  className="delete-btn"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
