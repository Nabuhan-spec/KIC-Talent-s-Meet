
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback
} from 'react'

import { supabase } from '../lib/supabase'
import { showFestivalNotification } from '../lib/notifications'

const FestContext = createContext(null)

export function FestProvider({ children }) {
  const [festival, setFestival] = useState(null)
  const [teams, setTeams] = useState([])
  const [divisions, setDivisions] = useState([])
  const [members, setMembers] = useState([])
  const [events, setEvents] = useState([])
  const [announcements, setAnnouncements] = useState([])
  const [officials, setOfficials] = useState([])
  const [results, setResults] = useState([])
  const [participants, setParticipants] = useState([])
  const [photoFrames, setPhotoFrames] = useState([])

  const [loading, setLoading] = useState(true)
  const [initialLoadComplete, setInitialLoadComplete] = useState(false)
  const [error, setError] = useState(null)

  const [session, setSession] = useState(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [teamAccount, setTeamAccount] = useState(null)

  // Verify administrator access
  useEffect(() => {
    let active = true
    let requestId = 0

    const checkAdmin = async (currentSession) => {
      const currentRequest = ++requestId

      if (!active) return

      setSession(currentSession)
      setIsAdmin(false)
      setTeamAccount(null)

      if (!currentSession) return

      try {
        const [adminResult, teamResult] = await Promise.all([
          supabase
            .from('admin_users')
            .select('role')
            .eq('user_id', currentSession.user.id)
            .maybeSingle(),
          supabase
            .from('team_accounts')
            .select('team_id, designation, is_active')
            .eq('user_id', currentSession.user.id)
            .maybeSingle(),
        ])

        if (!active || currentRequest !== requestId) return

        if (adminResult.error) {
          console.error('Admin verification error:', adminResult.error)
        } else {
          setIsAdmin(adminResult.data?.role === 'admin')
        }

        if (teamResult.error) {
          console.error('Team account verification error:', teamResult.error)
        } else if (teamResult.data?.is_active) {
          const { data: team, error: teamError } = await supabase
            .from('teams')
            .select('name')
            .eq('id', teamResult.data.team_id)
            .maybeSingle()

          if (!active || currentRequest !== requestId) return
          if (teamError) {
            console.error('Team profile verification error:', teamError)
          } else {
            setTeamAccount({
              ...teamResult.data,
              team_name: team?.name || 'Team',
            })
          }
        }

      } catch (err) {
        if (active && currentRequest === requestId) {
          console.error('Admin verification failed:', err)
          setIsAdmin(false)
          setTeamAccount(null)
        }
      }
    }

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return

      if (error) {
        console.error('Session loading error:', error)
        return
      }

      checkAdmin(data.session)
    })

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, currentSession) => {
      setTimeout(() => {
        if (active) checkAdmin(currentSession)
      }, 0)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  // Upload media to Supabase Storage
  const uploadMedia = useCallback(async (file, folder) => {
    if (!file) {
      throw new Error('No file selected')
    }

    if (!session) {
      throw new Error('Please log in before uploading')
    }

    if (!isAdmin) {
      throw new Error('Only administrators can upload files')
    }

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
      'image/svg+xml'
    ]

    if (!allowedTypes.includes(file.type)) {
      throw new Error('Unsupported image format')
    }

    if (file.size > 50 * 1024 * 1024) {
      throw new Error('File exceeds the 50 MB limit')
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    const filePath = `${folder}/${Date.now()}-${safeName}`

    const { error: uploadError } = await supabase.storage
      .from('festival-media')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false
      })

    if (uploadError) {
      console.error('Storage upload error:', uploadError)
      throw uploadError
    }

    const { data } = supabase.storage
      .from('festival-media')
      .getPublicUrl(filePath)

    if (!data?.publicUrl) {
      throw new Error('Could not generate public image URL')
    }

    return data.publicUrl
  }, [session, isAdmin])

  // Load festival data
  const refreshData = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const [
        festivalRes,
        teamsRes,
        divisionsRes,
        membersRes,
        eventsRes,
        announcementsRes,
        officialsRes,
        resultsRes,
        participantsRes,
        framesRes
      ] = await Promise.all([
        supabase.from('festival_settings').select('*').limit(1).maybeSingle(),
        supabase.from('teams').select('*').order('name'),
        supabase.from('divisions').select('*').order('name'),
        supabase.from('members').select('*').order('name'),
        supabase.from('events').select('*').order('event_date'),
        supabase.from('announcements').select('*').eq('is_published', true).order('created_at', { ascending: false }),
        supabase.from('officials').select('*').order('display_order'),
        supabase.from('results').select('*'),
        supabase.from('participants').select('*'),
        supabase.from('photo_frames').select('*').eq('is_active', true)
      ])

      const responses = [
        festivalRes,
        teamsRes,
        divisionsRes,
        membersRes,
        eventsRes,
        announcementsRes,
        officialsRes,
        resultsRes,
        participantsRes,
        framesRes
      ]

      const failed = responses.find(response => response.error)
      if (failed) throw failed.error

      setFestival(festivalRes.data)
      setTeams(teamsRes.data || [])
      setDivisions(divisionsRes.data || [])
      setMembers(membersRes.data || [])
      setEvents(eventsRes.data || [])
      setAnnouncements(announcementsRes.data || [])
      setOfficials(officialsRes.data || [])
      setResults(resultsRes.data || [])
      setParticipants(participantsRes.data || [])
      setPhotoFrames(framesRes.data || [])

    } catch (err) {
      console.error('Festival data error:', err)
      setError(err.message || 'Unable to load festival data')
    } finally {
      setLoading(false)
      setInitialLoadComplete(true)
    }
  }, [])

  useEffect(() => {
    refreshData()
  }, [refreshData])

  useEffect(() => {
    let active = true

    const channel = supabase
      .channel('festival-live-updates')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'announcements' },
        async (payload) => {
          if (!active || !payload.new?.is_published) return
          await refreshData()
          showFestivalNotification(payload.new.title || 'New announcement', {
            body: payload.new.message || 'A new festival announcement was published.',
            tag: `announcement-${payload.new.id}`,
            data: { url: '/events' }
          })
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'results' },
        async (payload) => {
          if (!active) return
          await refreshData()
          showFestivalNotification('Leaderboard updated', {
            body: 'New event results have been published.',
            tag: `result-${payload.new?.id || payload.old?.id || Date.now()}`,
            data: { url: '/leaderboard' }
          })
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'events' },
        async (payload) => {
          if (!active) return
          await refreshData()
          showFestivalNotification(payload.new?.name || 'Event update', {
            body: 'The event schedule or status was updated.',
            tag: `event-${payload.new?.id}`,
            data: { url: '/events' }
          })
        }
      )
      .subscribe()

    return () => {
      active = false
      supabase.removeChannel(channel)
    }
  }, [refreshData])

  return (
    <FestContext.Provider
      value={{
        festival,
        teams,
        divisions,
        members,
        events,
        announcements,
        officials,
        results,
        participants,
        photoFrames,

        session,
        isAdmin,
        teamAccount,

        settings: festival,
        frames: photoFrames,

        loading,
        initialLoadComplete,
        error,
        refreshData,
        uploadMedia
      }}
    >
      {children}
    </FestContext.Provider>
  )
}

export function useFest() {
  const context = useContext(FestContext)

  if (!context) {
    throw new Error('useFest must be used inside FestProvider')
  }

  return context
}
