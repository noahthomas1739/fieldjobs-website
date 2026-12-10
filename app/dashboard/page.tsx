'use client'

import { useAuth } from '@/hooks/useAuth'
import { Suspense, useState, useEffect, useRef } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'
import {
  LayoutDashboard,
  Heart,
  FileText,
  Bell,
  User,
  Briefcase,
  Upload,
  Loader2,
  X,
} from 'lucide-react'

const dashboardSections = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'saved', label: 'Saved Jobs', icon: Heart },
  { key: 'applied', label: 'Applied Jobs', icon: FileText },
  { key: 'alerts', label: 'Job Alerts', icon: Bell },
  { key: 'profile', label: 'Profile', icon: User },
]

function DashboardLoading() {
  return (
    <div role="status" className="grid min-h-[50svh] place-items-center bg-gray-50 px-4 text-center text-gray-700">
      <div>
        <Loader2 aria-hidden="true" size={32} className="mx-auto mb-3 animate-spin text-brand-600" />
        Loading your dashboard…
      </div>
    </div>
  )
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <JobSeekerDashboard />
    </Suspense>
  )
}

function JobSeekerDashboard() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const tabParam = searchParams.get('tab')
  const activeTab = dashboardSections.find(tab => tab.key === tabParam)?.key ?? 'overview'
  const loginPath = `/auth/login?redirect=${encodeURIComponent(tabParam ? `${pathname}?tab=${activeTab}` : pathname)}`
  const supabase = createClientComponentClient()
  const resumeInputRef = useRef<HTMLInputElement>(null)
  const welcomeResumeInputRef = useRef<HTMLInputElement>(null)
  const alertTrigger = useRef<HTMLElement | null>(null)
  const alertNameField = useRef<HTMLInputElement | null>(null)
  
  // State management
  const [isLoading, setIsLoading] = useState(true)
  const [showLinkedInResumePrompt, setShowLinkedInResumePrompt] = useState(false)
  
  // Data states with proper types
  const [savedJobs, setSavedJobs] = useState<any[]>([])
  const [appliedJobs, setAppliedJobs] = useState<any[]>([])
  const [jobAlerts, setJobAlerts] = useState<any[]>([])
  const [profile, setProfile] = useState<any>({})
  const [failedSections, setFailedSections] = useState<string[]>([])
  const [notice, setNotice] = useState<{ message: string; error: boolean } | null>(null)
  const [alertError, setAlertError] = useState('')
  const [creatingAlert, setCreatingAlert] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)

  function showNotice(message: string, error = false) {
    setNotice({ message, error })
  }

  function openAlertForm(event: React.MouseEvent<HTMLButtonElement>) {
    alertTrigger.current = event.currentTarget
    setAlertError('')
    setShowAlertModal(true)
  }

  function closeAlertForm() {
    if (!creatingAlert) setShowAlertModal(false)
  }
  
  // Modal states
  const [showAlertModal, setShowAlertModal] = useState(false)
  
  // New alert form
  const [newAlert, setNewAlert] = useState({
    name: '',
    keywords: '',
    region: '',
    industry: '',
    experienceLevel: '',
    frequency: 'daily'
  })

  const [isUploading, setIsUploading] = useState(false)

  useEffect(() => {
    if (!loading && !user) router.replace(loginPath)
  }, [loading, user, router, loginPath])

  useEffect(() => {
    if (!user?.id) return
    const controller = new AbortController()
    void loadDashboardData(controller.signal)
    const interval = setInterval(() => {
      void loadAppliedJobs(controller.signal)
    }, 45000)
    return () => {
      controller.abort()
      clearInterval(interval)
    }
  }, [user?.id])

  // Check for LinkedIn resume prompt and auto-fill data
  useEffect(() => {
    if (isLoading || !user) return
    try {
      // Check for OAuth resume prompt (LinkedIn or Google)
      const oauthPrompt = localStorage.getItem('oauth_resume_prompt')
      const linkedinPrompt = localStorage.getItem('linkedin_resume_prompt')
      
      if ((oauthPrompt === 'true' || linkedinPrompt === 'true') && !profile.resumeUploaded) {
        setShowLinkedInResumePrompt(true)
        localStorage.removeItem('oauth_resume_prompt')
        localStorage.removeItem('linkedin_resume_prompt')
      }

      // Auto-fill profile with LinkedIn data
      const linkedinData = localStorage.getItem('linkedin_profile_data')
      // Auto-fill profile with Google data
      const googleData = localStorage.getItem('google_profile_data')
      if (linkedinData && profile.id) {
        try {
          const data = JSON.parse(linkedinData)
          console.log('Auto-filling profile with LinkedIn data:', data)
          console.log('Current profile state:', profile)
          
          // Update profile state if fields are empty or have default values
          const shouldUpdate = 
            !profile.first_name || 
            profile.first_name === 'Job' || 
            !profile.last_name || 
            profile.last_name === 'Seeker' ||
            !profile.linkedin_url

          if (shouldUpdate) {
            console.log('Updating profile with LinkedIn data...')
            setProfile((prev: any) => ({
              ...prev,
              first_name: (prev.first_name === 'Job' || !prev.first_name) ? data.firstName : prev.first_name,
              last_name: (prev.last_name === 'Seeker' || !prev.last_name) ? data.lastName : prev.last_name,
              email: prev.email || data.email,
              linkedin_url: prev.linkedin_url || data.linkedinUrl
            }))
            
          // Also save to backend immediately after state update
          const updatedProfile = {
            ...profile,
            first_name: (profile.first_name === 'Job' || !profile.first_name) ? data.firstName : profile.first_name,
            last_name: (profile.last_name === 'Seeker' || !profile.last_name) ? data.lastName : profile.last_name,
            firstName: (profile.first_name === 'Job' || !profile.first_name) ? data.firstName : profile.first_name,
            lastName: (profile.last_name === 'Seeker' || !profile.last_name) ? data.lastName : profile.last_name,
            email: profile.email || data.email,
            linkedin_url: profile.linkedin_url || data.linkedinUrl
          }
          
          // Update state first, then save (setTimeout ensures state is updated)
          setProfile(updatedProfile)
          setTimeout(() => saveProfile(), 100)
          }
          
          // Clear the stored data after using it
          localStorage.removeItem('linkedin_profile_data')
        } catch (err) {
          console.error('Error parsing LinkedIn data:', err)
        }
      }
      
      // Auto-fill with Google data if available
      if (googleData && profile.id) {
        try {
          const data = JSON.parse(googleData)
          console.log('Auto-filling profile with Google data:', data)
          console.log('Current profile state:', profile)
          
          // Update profile state if fields are empty or have default values
          const shouldUpdate = 
            !profile.first_name || 
            profile.first_name === 'Job' || 
            !profile.last_name || 
            profile.last_name === 'Seeker'

          if (shouldUpdate) {
            console.log('Updating profile with Google data...')
            const updatedProfile = {
              ...profile,
              first_name: (profile.first_name === 'Job' || !profile.first_name) ? data.firstName : profile.first_name,
              last_name: (profile.last_name === 'Seeker' || !profile.last_name) ? data.lastName : profile.last_name,
              firstName: (profile.first_name === 'Job' || !profile.first_name) ? data.firstName : profile.first_name,
              lastName: (profile.last_name === 'Seeker' || !profile.last_name) ? data.lastName : profile.last_name,
              email: profile.email || data.email
            }
            
            // Update state first, then save (setTimeout ensures state is updated)
            setProfile(updatedProfile)
            setTimeout(() => saveProfile(), 100)
          }
          
          // Clear the stored data after using it
          localStorage.removeItem('google_profile_data')
        } catch (err) {
          console.error('Error parsing Google data:', err)
        }
      }
    } catch (err) {
      console.error('Error processing OAuth data:', err)
    }
  }, [isLoading, user, profile.resumeUploaded, profile.id])

  // PERMANENT FIX: Check for LinkedIn users on every page load
  useEffect(() => {
    const checkLinkedInProfile = async () => {
      if (!user || !profile.id) return
      
      try {
        // Check if this is a LinkedIn user with incorrect data
        const { data: userData } = await supabase.auth.getUser()
        const isLinkedInUser = userData?.user?.app_metadata?.provider === 'linkedin_oidc'
        
        if (isLinkedInUser && (profile.first_name === 'Job' || profile.last_name === 'Seeker')) {
          console.log('🔧 Detected LinkedIn user with incorrect profile data, fixing...')
          
          const userMetadata = userData?.user?.user_metadata || {}
          const correctedProfile = {
            ...profile,
            first_name: userMetadata.given_name || userMetadata.first_name || profile.first_name,
            last_name: userMetadata.family_name || userMetadata.last_name || profile.last_name,
            firstName: userMetadata.given_name || userMetadata.first_name || profile.first_name,
            lastName: userMetadata.family_name || userMetadata.last_name || profile.last_name,
            linkedin_url: profile.linkedin_url || userMetadata.profile_url || userMetadata.linkedin_url || ''
          }
          
          if (correctedProfile.first_name !== profile.first_name || correctedProfile.last_name !== profile.last_name) {
            setProfile(correctedProfile)
            // Use setTimeout to ensure state is updated before saving
            setTimeout(() => saveProfile(), 100)
            console.log('✅ LinkedIn profile corrected automatically')
          }
        }
      } catch (error) {
        console.error('Error checking LinkedIn profile:', error)
      }
    }
    
    checkLinkedInProfile()
  }, [user, profile.id, profile.first_name, profile.last_name])

  async function fetchDashboardSection(section: string, signal?: AbortSignal) {
    const response = await fetch(`/api/${section}?userId=${encodeURIComponent(user!.id)}`, { signal })
    if (!response.ok) throw new Error(`Unable to load ${section}`)
    return response.json()
  }

  async function readAppliedJobs(signal?: AbortSignal) {
    const data = await fetchDashboardSection('applied-jobs', signal)
    return (data.appliedJobs || []).filter((application: any) => application.jobs).map((application: any) => ({
      id: application.jobs.id,
      title: application.jobs.title,
      company: application.jobs.company,
      region: application.jobs.region,
      hourlyRate: application.jobs.hourly_rate,
      appliedDate: new Date(application.created_at).toLocaleDateString(),
      applicationStatus: ({
        shortlisted: 'Shortlisted',
        interviewed: 'Interview Scheduled',
        rejected: 'Not Selected',
      } as Record<string, string>)[application.status] || 'Under Review',
    }))
  }

  async function loadDashboardData(signal?: AbortSignal) {
    if (!user?.id) return
    setIsLoading(true)
    const [savedResult, appliedResult, alertsResult, profileResult] = await Promise.allSettled([
      fetchDashboardSection('saved-jobs', signal),
      readAppliedJobs(signal),
      fetchDashboardSection('job-alerts', signal),
      fetchDashboardSection('profile', signal),
    ])
    if (signal?.aborted) return

    if (savedResult.status === 'fulfilled') {
      setSavedJobs((savedResult.value.savedJobs || []).filter((entry: any) => entry.jobs).map((entry: any) => ({
        id: entry.jobs.id,
        title: entry.jobs.title,
        company: entry.jobs.company,
        region: entry.jobs.region,
        hourlyRate: entry.jobs.hourly_rate,
        savedDate: new Date(entry.created_at).toLocaleDateString(),
      })))
    }
    if (appliedResult.status === 'fulfilled') setAppliedJobs(appliedResult.value)
    if (alertsResult.status === 'fulfilled') {
      setJobAlerts((alertsResult.value.jobAlerts || []).map((alert: any) => ({
        ...alert,
        created: new Date(alert.created_at).toLocaleDateString(),
        matchesCount: alert.matches_count || 0,
        totalSent: alert.total_sent || 0,
      })))
    }
    if (profileResult.status === 'fulfilled') {
      const entry = profileResult.value.profile
      setProfile({
        firstName: entry?.first_name || '',
        lastName: entry?.last_name || '',
        email: user.email || '',
        phone: entry?.phone || '',
        location: entry?.location || '',
        experienceLevel: (entry?.classification || entry?.experienceLevel || '').replace(/ years$/, ''),
        specialization: entry?.specialization || '',
        resumeUploaded: Boolean(entry?.resume_url),
        resumeFileName: entry?.resume_url?.split('/').pop() || '',
      })
    }
    setFailedSections([
      savedResult.status === 'rejected' && 'saved jobs',
      appliedResult.status === 'rejected' && 'applications',
      alertsResult.status === 'rejected' && 'job alerts',
      profileResult.status === 'rejected' && 'profile',
    ].filter((section): section is string => Boolean(section)))
    setIsLoading(false)
  }

  const saveProfile = async () => {
    if (!user?.id || savingProfile) return
    setSavingProfile(true)
    setNotice(null)

    try {
      const response = await fetch('/api/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: user.id,
          firstName: profile.firstName,
          lastName: profile.lastName,
          phone: profile.phone,
          location: profile.location,
          classification: profile.experienceLevel,
          specialization: profile.specialization
        }),
      })
      
      if (response.ok) {
        showNotice('Profile saved.')
      } else {
        showNotice('Couldn’t save your profile. Please try again.', true)
      }
    } catch (error) {
      console.error('Error saving profile:', error)
      showNotice('Couldn’t save your profile. Please try again.', true)
    } finally {
      setSavingProfile(false)
    }
  }

  const updateProfile = (field: string, value: string) => {
    setProfile((prev: any) => ({ ...prev, [field]: value }))
  }

  const handleResumeUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file || !user?.id || isUploading) return
    setNotice(null)

    // Validate file type
    const allowedTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
    if (!allowedTypes.includes(file.type)) {
      showNotice('Choose a PDF, DOC, or DOCX file.', true)
      return
    }

    // Validate file size (5MB max)
    if (file.size > 5 * 1024 * 1024) {
      showNotice('Choose a file that is 5 MB or smaller.', true)
      return
    }

    setIsUploading(true)

    try {
      const formData = new FormData()
      formData.append('resume', file)
      formData.append('userId', user.id)

      const response = await fetch('/api/upload-resume', {
        method: 'POST',
        body: formData
      })

      if (response.ok) {
        const data = await response.json()
        // Update profile state
        setProfile((prev: any) => ({
          ...prev,
          resumeUploaded: true,
          resumeUrl: data.resumeUrl,
          resumeFileName: file.name
        }))
        showNotice('Résumé uploaded.')
      } else {
        const error = await response.json()
        showNotice(error.error || 'Couldn’t upload your résumé. Please try again.', true)
      }
    } catch (error) {
      console.error('Error uploading resume:', error)
      showNotice('Couldn’t upload your résumé. Please try again.', true)
    } finally {
      setIsUploading(false)
    }
  }

  const createJobAlert = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!user?.id) return
    
    try {
      const response = await fetch('/api/job-alerts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: user.id,
          name: newAlert.name,
          keywords: newAlert.keywords,
          region: newAlert.region,
          industry: newAlert.industry,
          experienceLevel: newAlert.experienceLevel,
          salary: '',
          frequency: newAlert.frequency
        }),
      })
      
      if (response.ok) {
        const data = await response.json()
        
        // Add to local state
        const newAlertData = {
          id: data.jobAlert.id,
          name: data.jobAlert.name,
          keywords: data.jobAlert.keywords,
          region: data.jobAlert.region,
          industry: data.jobAlert.industry,
          experienceLevel: data.jobAlert.experienceLevel,
          frequency: data.jobAlert.frequency,
          active: data.jobAlert.active,
          created: new Date(data.jobAlert.created_at).toLocaleDateString(),
          lastSent: 'Never',
          matchesCount: 0,
          totalSent: 0
        }
        
        setJobAlerts((prev: any[]) => [...prev, newAlertData])
        
        showNotice('Job alert created.')
        setNewAlert({
          name: '',
          keywords: '',
          region: '',
          industry: '',
          experienceLevel: '',
          frequency: 'daily'
        })
        setShowAlertModal(false)
      } else {
        const error = await response.json()
        setAlertError(error.error || 'Couldn’t create this alert. Try again.')
      }
    } catch (error) {
      console.error('Error creating job alert:', error)
      setAlertError('Couldn’t create this alert. Try again.')
    } finally {
      setCreatingAlert(false)
    }
  }

  const deleteJobAlert = async (alertId: number) => {
    if (!user?.id) return
    
    if (!confirm('Are you sure you want to delete this job alert?')) {
      return
    }
    
    try {
      const response = await fetch(`/api/job-alerts?alertId=${alertId}&userId=${user.id}`, {
        method: 'DELETE',
      })
      
      if (response.ok) {
        // Remove from local state
        setJobAlerts((prev: any[]) => prev.filter((alert: any) => alert.id !== alertId))
        showNotice('Job alert deleted.')
      } else {
        const error = await response.json()
        showNotice(error.error || 'Couldn’t delete this job alert.', true)
      }
    } catch (error) {
      console.error('Error deleting job alert:', error)
      showNotice('Couldn’t delete this job alert. Try again.', true)
    }
  }

  const toggleJobAlert = async (alertId: number, currentActive: boolean) => {
    if (!user?.id) return
    
    try {
      const response = await fetch('/api/job-alerts', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          alertId: alertId,
          userId: user.id,
          active: !currentActive
        }),
      })
      
      if (response.ok) {
        // Update local state
        setJobAlerts((prev: any[]) => prev.map((alert: any) => 
          alert.id === alertId 
            ? { ...alert, active: !currentActive }
            : alert
        ))
        showNotice(currentActive ? 'Job alert paused.' : 'Job alert activated.')
      } else {
        const error = await response.json()
        showNotice(error.error || 'Couldn’t update this job alert.', true)
      }
    } catch (error) {
      console.error('Error updating job alert:', error)
      showNotice('Couldn’t update this job alert. Try again.', true)
    }
  }

  async function loadAppliedJobs(signal: AbortSignal) {
    try {
      const jobs = await readAppliedJobs(signal)
      if (!signal.aborted) setAppliedJobs(jobs)
    } catch (error) {
      if (!signal.aborted) console.error('Error refreshing applications:', error)
    }
  }

  const removeSavedJob = async (jobId: number) => {
    if (!user?.id) return
    
    if (!confirm('Remove this job from your saved jobs?')) {
      return
    }
    
    try {
      const response = await fetch(`/api/saved-jobs?userId=${user.id}&jobId=${jobId}`, {
        method: 'DELETE',
      })
      
      if (response.ok) {
        setSavedJobs((prev: any[]) => prev.filter((job: any) => job.id !== jobId))
        showNotice('Job removed from saved jobs.')
      } else {
        const error = await response.json()
        showNotice(error.error || 'Couldn’t remove this saved job.', true)
      }
    } catch (error) {
      console.error('Error removing saved job:', error)
      showNotice('Couldn’t remove this saved job. Try again.', true)
    }
  }

  const applyToSavedJob = (jobId: number) => {
    // Find the job details from saved jobs
    const job = savedJobs.find((j: any) => j.id === jobId)
    if (!job) {
      showNotice('This job is unavailable.', true)
      return
    }
    
    // Check if already applied
    if (appliedJobs.some((app: any) => app.id === jobId)) {
      showNotice('You’ve already applied to this job.', true)
      return
    }
    
    // Redirect to homepage with job ID to open application modal
    window.location.href = `/?jobId=${job.id}`
  }

  if (loading || (user && isLoading)) return <DashboardLoading />

  if (!user) {
    return (
      <div className="grid min-h-[50svh] place-items-center bg-gray-50 px-4">
        <Link href={loginPath} className="inline-flex min-h-11 items-center font-medium text-brand-700 underline">Sign in to view your dashboard</Link>
      </div>
    )
  }

  const activeApplications = appliedJobs.filter(job => job.applicationStatus === 'Shortlisted' || job.applicationStatus === 'Interview Scheduled').length

  return (
    <section className="min-h-[65svh] bg-gray-50 px-4 py-5 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-6xl space-y-4 sm:space-y-6">
        <header className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl">My dashboard</h1>
              <p className="mt-1 text-sm text-gray-600 [overflow-wrap:anywhere]">
                {profile.firstName ? `Welcome back, ${profile.firstName}.` : 'Manage your job search.'}
              </p>
            </div>
            <Link href="/" className="inline-flex min-h-11 items-center rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
              Browse jobs
            </Link>
          </div>

          <dl className="grid grid-cols-3 gap-2 sm:gap-4">
            {[
              { label: 'Saved jobs', value: savedJobs.length, unavailable: failedSections.includes('saved jobs') },
              { label: 'Applications', value: appliedJobs.length, unavailable: failedSections.includes('applications'), active: activeApplications },
              { label: 'Job alerts', value: jobAlerts.length, unavailable: failedSections.includes('job alerts') },
            ].map(stat => (
              <div key={stat.label} className="flex min-w-0 flex-col rounded-lg bg-gray-50 p-2 text-center sm:p-4">
                <dt className="order-2 text-xs leading-snug text-gray-600 sm:text-sm">{stat.label}</dt>
                <dd className="text-xl font-bold text-brand-700 sm:text-2xl">{stat.unavailable ? '—' : stat.value}</dd>
                {!stat.unavailable && Boolean(stat.active) && <dd className="order-3 text-xs font-medium text-green-700">{stat.active} active</dd>}
              </div>
            ))}
          </dl>
        </header>

        <nav aria-label="Dashboard sections" className="flex flex-wrap gap-2 rounded-xl border border-gray-200 bg-white p-2 shadow-sm sm:p-3">
          {dashboardSections.map(({ key, label, icon: Icon }) => (
            <Link
              key={key}
              href={key === 'overview' ? pathname : `${pathname}?tab=${key}`}
              scroll={false}
              aria-current={activeTab === key ? 'page' : undefined}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium sm:px-3 ${activeTab === key
                ? 'bg-brand-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
            >
              <Icon aria-hidden="true" size={16} className="shrink-0" />
              {label}
            </Link>
          ))}
        </nav>

        {failedSections.length > 0 && (
          <div role="alert" className="flex flex-wrap items-center gap-x-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-950">
            <p>Couldn’t load {failedSections.join(', ')}.</p>
            <button type="button" onClick={() => void loadDashboardData()} className="min-h-11 font-medium underline">Try again</button>
          </div>
        )}

        {notice && (
          <div role={notice.error ? 'alert' : 'status'} className={`flex flex-wrap items-center gap-x-3 rounded-lg border px-4 py-2 text-sm ${notice.error
            ? 'border-red-200 bg-red-50 text-red-800'
            : 'border-green-200 bg-green-50 text-green-800'}`}>
            <p>{notice.message}</p>
            <button type="button" onClick={() => setNotice(null)} className="min-h-11 font-medium underline">Dismiss</button>
          </div>
        )}

        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm [overflow-wrap:anywhere] sm:p-6">
          
          {/* Overview Tab */}
          {activeTab === 'overview' && (
            <div>
              <h2 className="text-xl font-bold mb-6 text-gray-900">Recent Activity</h2>
              
              {/* Recent Saved Jobs */}
              <div className="mb-6">
                <h3 className="text-lg font-semibold mb-3 text-gray-900">Recently Saved Jobs</h3>
                {savedJobs.slice(0, 3).map((job: any) => (
                  <div key={job.id} className="border border-gray-200 p-4 mb-2 rounded-lg">
                    <div className="font-semibold text-gray-900">{job.title}</div>
                    <div className="text-gray-600 text-sm">{job.company} • {job.region} • {job.hourlyRate}</div>
                    <div className="text-gray-500 text-xs">Saved on {job.savedDate}</div>
                  </div>
                ))}
                {savedJobs.length === 0 && !failedSections.includes('saved jobs') && (
                  <p className="text-gray-500 italic">No saved jobs yet. <Link href="/" className="text-brand-600">Browse jobs</Link> to get started!</p>
                )}
              </div>
              
              {/* Recent Applications */}
              <div className="mb-6">
                <h3 className="text-lg font-semibold mb-3 text-gray-900">Recent Applications</h3>
                {appliedJobs.slice(0, 3).map((job: any) => (
                  <div key={job.id} className="border border-gray-200 p-4 mb-2 rounded-lg">
                    <div className="flex flex-col items-start gap-2 sm:flex-row sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-gray-900">{job.title}</div>
                        <div className="text-gray-600 text-sm">{job.company} • {job.region}</div>
                        <div className="text-gray-500 text-xs">Applied on {job.appliedDate}</div>
                      </div>
                      <div className={`px-2 py-1 rounded-full text-xs font-medium ${
                        job.applicationStatus === 'Under Review' ? 'bg-accent-50 text-accent-700' :
                        job.applicationStatus === 'Shortlisted' ? 'bg-green-100 text-green-800' :
                        job.applicationStatus === 'Interview Scheduled' ? 'bg-brand-100 text-brand-800' :
                        job.applicationStatus === 'Not Selected' ? 'bg-red-100 text-red-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {job.applicationStatus}
                      </div>
                    </div>
                  </div>
                ))}
                {appliedJobs.length === 0 && !failedSections.includes('applications') && (
                  <p className="text-gray-500 italic">No applications yet. <Link href="/" className="text-brand-600">Find jobs</Link> to apply to!</p>
                )}
              </div>
              
              {/* Active Alerts */}
              <div>
                <h3 className="text-lg font-semibold mb-3 text-gray-900">Active Job Alerts</h3>
                {jobAlerts.filter((alert: any) => alert.active).map((alert: any) => (
                  <div key={alert.id} className="border border-gray-200 p-4 mb-2 rounded-lg">
                    <div className="font-semibold text-gray-900">{alert.name}</div>
                    <div className="text-gray-600 text-sm">Keywords: {alert.keywords}</div>
                    <div className="text-gray-500 text-xs">{alert.matchesCount} matches found • {alert.totalSent} alerts sent</div>
                  </div>
                ))}
                {jobAlerts.filter((alert: any) => alert.active).length === 0 && !failedSections.includes('job alerts') && (
                  <p className="text-gray-500 italic">No active job alerts. <button onClick={openAlertForm} className="text-brand-600 underline">Create one now</button>!</p>
                )}
              </div>
            </div>
          )}

          {/* Saved Jobs Tab */}
          {activeTab === 'saved' && (
            <div>
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-bold text-gray-900">Saved Jobs</h2>
                <Link href="/" className="inline-flex min-h-11 items-center rounded-lg bg-brand-600 px-4 py-2 text-white hover:bg-brand-700">
                  Browse More Jobs
                </Link>
              </div>
              
              {savedJobs.length === 0 && !failedSections.includes('saved jobs') ? (
                <div className="text-center py-12">
                  <Briefcase size={40} className="mx-auto mb-4 text-gray-400" />
                  <h3 className="text-lg font-semibold mb-2 text-gray-900">No saved jobs yet</h3>
                  <p className="text-gray-600 mb-4">Save jobs you're interested in to keep track of them</p>
                  <Link href="/" className="inline-flex min-h-11 items-center rounded-lg bg-brand-600 px-4 py-2 text-white hover:bg-brand-700">
                    Browse Jobs
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {savedJobs.map((job: any) => (
                    <div key={job.id} className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-6">
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-lg mb-2 text-gray-900">{job.title}</div>
                        <div className="text-gray-600 mb-2">{job.company}</div>
                        <div className="text-sm text-gray-500">
                          {job.region} • {job.hourlyRate} • Saved on {job.savedDate}
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-2">
                        <button
                          onClick={() => applyToSavedJob(job.id)}
                          className="bg-green-700 hover:bg-green-800 text-white min-h-11 px-4 py-2 rounded text-sm"
                        >
                          Apply Now
                        </button>
                        <button
                          onClick={() => removeSavedJob(job.id)}
                          className="border border-red-200 bg-white text-red-700 hover:bg-red-50 min-h-11 px-4 py-2 rounded text-sm"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Applied Jobs Tab */}
          {activeTab === 'applied' && (
            <div>
              <h2 className="text-xl font-bold mb-6 text-gray-900">Applied Jobs</h2>
              
              {appliedJobs.length === 0 && !failedSections.includes('applications') ? (
                <div className="text-center py-12">
                  <FileText size={40} className="mx-auto mb-4 text-gray-400" />
                  <h3 className="text-lg font-semibold mb-2 text-gray-900">No applications yet</h3>
                  <p className="text-gray-600 mb-4">Start applying to jobs to track your applications here</p>
                  <Link href="/" className="inline-flex min-h-11 items-center rounded-lg bg-brand-600 px-4 py-2 text-white hover:bg-brand-700">
                    Find Jobs to Apply
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {appliedJobs.map((job: any) => (
                    <div key={job.id} className="rounded-lg border border-gray-200 p-4 sm:p-6">
                      <div className="mb-4 flex flex-col items-start gap-3 sm:flex-row sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-lg mb-2 text-gray-900">{job.title}</div>
                          <div className="text-gray-600 mb-2">{job.company}</div>
                          <div className="text-sm text-gray-500">
                            {job.region} • {job.hourlyRate} • Applied on {job.appliedDate}
                          </div>
                        </div>
                        <div className={`px-3 py-1 rounded-full text-sm font-medium ${
                          job.applicationStatus === 'Under Review' 
                            ? 'bg-accent-50 text-accent-700'
                            : job.applicationStatus === 'Shortlisted'
                            ? 'bg-green-100 text-green-800'
                            : job.applicationStatus === 'Interview Scheduled'
                            ? 'bg-brand-100 text-brand-800'
                            : job.applicationStatus === 'Not Selected'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}>
                          {job.applicationStatus}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Job Alerts Tab */}
          {activeTab === 'alerts' && (
            <div>
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-bold text-gray-900">Job Alerts</h2>
                <button
                  onClick={openAlertForm}
                  className="inline-flex min-h-11 items-center rounded-lg bg-brand-600 px-4 py-2 text-white hover:bg-brand-700"
                >
                  Create New Alert
                </button>
              </div>
              
              {jobAlerts.length === 0 && !failedSections.includes('job alerts') ? (
                <div className="text-center py-12">
                  <Bell size={40} className="mx-auto mb-4 text-gray-400" />
                  <h3 className="text-lg font-semibold mb-2 text-gray-900">No job alerts set up</h3>
                  <p className="text-gray-600 mb-4">Create job alerts to get notified when new matching jobs are posted</p>
                  <button
                    onClick={openAlertForm}
                    className="inline-flex min-h-11 items-center rounded-lg bg-brand-600 px-4 py-2 text-white hover:bg-brand-700"
                  >
                    Create Your First Alert
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {jobAlerts.map((alert: any) => (
                    <div key={alert.id} className="rounded-lg border border-gray-200 p-4 sm:p-6">
                      <div className="mb-4 flex flex-col items-start gap-3 sm:flex-row sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-lg mb-2 text-gray-900">{alert.name}</div>
                          <div className="text-gray-600 mb-2">
                            Keywords: {alert.keywords || 'None'} • {alert.region || 'All regions'} • {alert.frequency} alerts
                          </div>
                          <div className="text-sm text-gray-500">
                            Created: {alert.created} • {alert.matchesCount} matches • {alert.totalSent} alerts sent
                          </div>
                        </div>
                        <div className={`px-3 py-1 rounded-full text-sm font-medium ${
                          alert.active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                        }`}>
                          {alert.active ? 'Active' : 'Paused'}
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-2">
                        <button
                          onClick={() => toggleJobAlert(alert.id, alert.active)}
                          className={`min-h-11 px-4 py-2 rounded text-sm font-medium ${
                            alert.active 
                              ? 'bg-accent-600 hover:bg-accent-700 text-white' 
                              : 'bg-green-700 hover:bg-green-800 text-white'
                          }`}
                        >
                          {alert.active ? 'Pause' : 'Activate'}
                        </button>
                        <button
                          onClick={() => deleteJobAlert(alert.id)}
                          className="border border-red-200 bg-white text-red-700 hover:bg-red-50 min-h-11 px-4 py-2 rounded text-sm"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Profile Tab */}
          {activeTab === 'profile' && !failedSections.includes('profile') && (
            <form onSubmit={event => { event.preventDefault(); void saveProfile() }}>
              <h2 className="text-xl font-bold mb-6 text-gray-900">My Profile</h2>
              
              <div className="grid md:grid-cols-2 gap-8">
                <div>
                  <h3 className="text-lg font-semibold mb-4 text-gray-900">Personal Information</h3>
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="dashboard-first-name" className="block text-sm font-medium text-gray-700 mb-1">First Name</label>
                      <input
                        id="dashboard-first-name"
                        autoComplete="given-name"
                        type="text"
                        value={profile.firstName}
                        onChange={(e) => updateProfile('firstName', e.target.value)}
                        className="w-full min-h-11 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 bg-white text-gray-900"
                        placeholder="Your first name"
                      />
                    </div>
                    <div>
                      <label htmlFor="dashboard-last-name" className="block text-sm font-medium text-gray-700 mb-1">Last Name</label>
                      <input
                        id="dashboard-last-name"
                        autoComplete="family-name"
                        type="text"
                        value={profile.lastName}
                        onChange={(e) => updateProfile('lastName', e.target.value)}
                        className="w-full min-h-11 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 bg-white text-gray-900"
                        placeholder="Your last name"
                      />
                    </div>
                    <div>
                      <label htmlFor="dashboard-email" className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                      <input
                        id="dashboard-email"
                        autoComplete="email"
                        type="email"
                        value={profile.email || ''}
                        readOnly
                        className="w-full min-h-11 px-3 py-2 border border-gray-300 rounded-lg bg-gray-100 text-gray-900"
                      />
                    </div>
                    <div>
                      <label htmlFor="dashboard-phone" className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
                      <input
                        id="dashboard-phone"
                        autoComplete="tel"
                        type="tel"
                        value={profile.phone}
                        onChange={(e) => updateProfile('phone', e.target.value)}
                        className="w-full min-h-11 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 bg-white text-gray-900"
                        placeholder="(555) 123-4567"
                      />
                    </div>
                    <div>
                      <label htmlFor="dashboard-location" className="block text-sm font-medium text-gray-700 mb-1">Location</label>
                      <input
                        id="dashboard-location"
                        autoComplete="address-level2"
                        type="text"
                        value={profile.location}
                        onChange={(e) => updateProfile('location', e.target.value)}
                        className="w-full min-h-11 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 bg-white text-gray-900"
                        placeholder="City, State"
                      />
                    </div>
                  </div>
                </div>
                
                <div>
                  <h3 className="text-lg font-semibold mb-4 text-gray-900">Professional Information</h3>
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="dashboard-experience" className="block text-sm font-medium text-gray-700 mb-1">Experience Level</label>
                      <select
                        id="dashboard-experience"
                        value={profile.experienceLevel}
                        onChange={(e) => updateProfile('experienceLevel', e.target.value)}
                        className="w-full min-h-11 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 bg-white text-gray-900"
                      >
                        <option value="">Select Experience Level</option>
                        <option value="0-5">0-5 years</option>
                        <option value="5-10">5-10 years</option>
                        <option value="10-15">10-15 years</option>
                        <option value="15-20">15-20 years</option>
                        <option value="20+">20+ years</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="dashboard-specialization" className="block text-sm font-medium text-gray-700 mb-1">Specialization</label>
                      <input
                        id="dashboard-specialization"
                        type="text"
                        value={profile.specialization}
                        onChange={(e) => updateProfile('specialization', e.target.value)}
                        className="w-full min-h-11 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 bg-white text-gray-900"
                        placeholder="e.g., Nuclear Engineering, Drilling Operations"
                      />
                    </div>
                    <div>
                      <p className="mb-1 text-sm font-medium text-gray-700">Résumé</p>
                      <div className="rounded-lg border-2 border-dashed border-gray-300 p-4 text-center sm:p-6">
                        {profile.resumeUploaded ? (
                          <>
                            <FileText aria-hidden="true" size={28} className="mx-auto mb-2 text-green-700" />
                            <p className="mb-3 text-sm font-medium text-green-700">{profile.resumeFileName || 'Résumé uploaded'}</p>
                          </>
                        ) : (
                          <>
                            <Upload aria-hidden="true" size={28} className="mx-auto mb-2 text-gray-500" />
                            <p className="mb-3 text-sm text-gray-700">A résumé is required to apply for jobs.</p>
                          </>
                        )}
                        <input ref={resumeInputRef} type="file" accept=".pdf,.doc,.docx" onChange={handleResumeUpload} disabled={isUploading} hidden />
                        <button
                          type="button"
                          onClick={() => resumeInputRef.current?.click()}
                          disabled={isUploading}
                          aria-describedby="dashboard-resume-formats"
                          className="inline-flex min-h-11 items-center rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-70"
                        >
                          {isUploading ? 'Uploading…' : profile.resumeUploaded ? 'Replace résumé' : 'Choose résumé file'}
                        </button>
                        <p id="dashboard-resume-formats" className="mt-2 text-xs text-gray-600">PDF, DOC, or DOCX · Up to 5 MB</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="mt-6">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="min-h-11 w-full rounded-lg bg-brand-600 px-6 py-2 font-medium text-white hover:bg-brand-700 disabled:opacity-70 sm:w-auto"
                >
                  {savingProfile ? 'Saving…' : 'Save profile'}
                </button>
              </div>
            </form>
          )}
        </div>

        <Dialog.Root open={showAlertModal} onOpenChange={open => { if (!open) closeAlertForm() }}>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55" />
            <Dialog.Content
              className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-xl bg-white shadow-xl"
              onOpenAutoFocus={event => {
                event.preventDefault()
                alertNameField.current?.focus()
              }}
              onCloseAutoFocus={event => {
                event.preventDefault()
                alertTrigger.current?.focus()
              }}
            >
              <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-4 py-3 sm:px-6">
                <Dialog.Title className="text-xl">Create job alert</Dialog.Title>
                <Dialog.Close aria-label="Close alert form" disabled={creatingAlert} className="grid size-11 shrink-0 place-items-center rounded-lg text-gray-600 hover:bg-gray-100 disabled:opacity-70">
                  <X aria-hidden="true" size={20} />
                </Dialog.Close>
              </div>
              <form onSubmit={createJobAlert} className="space-y-4 p-4 sm:p-6">
                <Dialog.Description className="text-sm text-gray-600">Get an email when new jobs match your preferences.</Dialog.Description>
                {alertError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{alertError}</p>}
                <div>
                  <label htmlFor="dashboard-alert-name" className="mb-1 block text-sm font-medium text-gray-700">Alert name</label>
                  <input
                    ref={alertNameField}
                    id="dashboard-alert-name"
                    type="text"
                    value={newAlert.name}
                    onChange={event => setNewAlert(previous => ({ ...previous, name: event.target.value }))}
                    placeholder="e.g. Senior engineering roles"
                    required
                    className="min-h-11 w-full rounded-lg border border-gray-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label htmlFor="dashboard-alert-keywords" className="mb-1 block text-sm font-medium text-gray-700">Keywords</label>
                  <input
                    id="dashboard-alert-keywords"
                    type="text"
                    value={newAlert.keywords}
                    onChange={event => setNewAlert(previous => ({ ...previous, keywords: event.target.value }))}
                    placeholder="e.g. engineer, drilling, offshore"
                    className="min-h-11 w-full rounded-lg border border-gray-300 px-3 py-2"
                  />
                </div>
                <div className="grid gap-4 min-[380px]:grid-cols-2">
                  <div>
                    <label htmlFor="dashboard-alert-region" className="mb-1 block text-sm font-medium text-gray-700">Region</label>
                    <select
                      id="dashboard-alert-region"
                      value={newAlert.region}
                      onChange={event => setNewAlert(previous => ({ ...previous, region: event.target.value }))}
                      className="min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 py-2"
                    >
                      <option value="">Any region</option>
                      <option value="northeast">Northeast US</option>
                      <option value="southeast">Southeast US</option>
                      <option value="midwest">Midwest US</option>
                      <option value="southwest">Southwest US</option>
                      <option value="west">West US</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="dashboard-alert-frequency" className="mb-1 block text-sm font-medium text-gray-700">Email frequency</label>
                    <select
                      id="dashboard-alert-frequency"
                      value={newAlert.frequency}
                      onChange={event => setNewAlert(previous => ({ ...previous, frequency: event.target.value }))}
                      className="min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 py-2"
                    >
                      <option value="daily">Daily</option>
                      <option value="weekly">Weekly</option>
                      <option value="immediate">Immediately</option>
                    </select>
                  </div>
                </div>
                <div className="flex flex-wrap justify-end gap-2 pt-2">
                  <Dialog.Close disabled={creatingAlert} className="min-h-11 rounded-lg border border-gray-300 px-4 py-2 font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-70">Cancel</Dialog.Close>
                  <button type="submit" disabled={creatingAlert} className="min-h-11 rounded-lg bg-brand-600 px-4 py-2 font-medium text-white hover:bg-brand-700 disabled:opacity-70">
                    {creatingAlert ? 'Creating…' : 'Create alert'}
                  </button>
                </div>
              </form>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>

        <Dialog.Root open={showLinkedInResumePrompt} onOpenChange={setShowLinkedInResumePrompt}>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55" />
            <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-xl bg-white p-5 shadow-xl sm:p-8">
              <FileText aria-hidden="true" size={36} className="mb-3 text-brand-600" />
              <Dialog.Title className="text-xl">Add your résumé</Dialog.Title>
              <Dialog.Description className="mt-2 text-sm text-gray-600">
                Upload a résumé to apply for jobs and help employers find your profile. You can also do this later from your profile.
              </Dialog.Description>
              <input
                ref={welcomeResumeInputRef}
                type="file"
                accept=".pdf,.doc,.docx"
                hidden
                onChange={event => {
                  setShowLinkedInResumePrompt(false)
                  void handleResumeUpload(event)
                }}
              />
              <div className="mt-5 flex flex-wrap gap-3">
                <button type="button" onClick={() => welcomeResumeInputRef.current?.click()} className="min-h-11 rounded-lg bg-brand-600 px-4 py-2 font-medium text-white hover:bg-brand-700">
                  Choose résumé
                </button>
                <Dialog.Close className="min-h-11 rounded-lg px-4 py-2 font-medium text-gray-700 hover:bg-gray-100">Skip for now</Dialog.Close>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    </section>
  )
}
