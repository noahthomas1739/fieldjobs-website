'use client'

import { Suspense, useEffect, useRef, useState, type FormEvent } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'
import { ensureProfileRow } from '@/lib/profile'
import { Building2, FileText, HardHat } from 'lucide-react'
import { AuthPanel, OAuthButtons, PasswordInput, authError, authInput, authLink, authPrimary, authSecondary, oauthOptions, type OAuthProvider } from '../auth-ui'
import { accountDestination, sanitizeReturnTo, withReturnTo } from '../return-to'

function AttachmentField({ id, label, accept, hint, file, onChange }: {
  id: string
  label: string
  accept: string
  hint: string
  file: File | null
  onChange: (file: File | null) => void
}) {
  const input = useRef<HTMLInputElement>(null)

  return (
    <div className="mb-4 rounded-lg border border-border bg-surface p-3 sm:p-4">
      <p className="mb-1 flex items-center gap-2 text-sm font-medium text-ink">
        <FileText aria-hidden="true" className="size-4 shrink-0 text-brand-700" />
        {label} (optional)
      </p>
      <p id={`${id}-help`} className="text-sm text-muted">{hint}</p>
      {file && <p role="status" className="mt-2 text-sm font-medium wrap-break-word">{file.name}</p>}
      <input
        ref={input}
        type="file"
        accept={accept}
        hidden
        onChange={(event) => {
          const selected = event.target.files?.[0]
          if (selected) onChange(selected)
        }}
      />
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => input.current?.click()}
          aria-describedby={`${id}-help`}
          className={authSecondary}
        >
          {file ? `Change ${label.toLowerCase()}` : `Choose ${label.toLowerCase()}`}
        </button>
        {file && (
          <button
            type="button"
            onClick={() => {
              if (input.current) input.current.value = ''
              onChange(null)
            }}
            className={authSecondary}
          >
            Remove {label.toLowerCase()}
          </button>
        )}
      </div>
    </div>
  )
}

function SignupPageContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const supabase = createClientComponentClient()

  // Support being linked to directly with a known account type (e.g. from the
  // public /employers pricing page: /auth/signup?type=employer&returnTo=/employers)
  // so visitors skip the "choose account type" step and land back where they
  // started after creating their account.
  const requestedType = searchParams.get('type')
  const initialAccountType =
    requestedType === 'employer' || requestedType === 'job_seeker' ? requestedType : ''
  const returnTo = sanitizeReturnTo(searchParams.get('returnTo'))
  // The "Post a Free Job" banner (homepage and /employers) links here with
  // ?redirect=free_job&type=employer so a brand-new employer lands back on
  // the free-job posting flow instead of a generic dashboard after signup -
  // mirrors the already-logged-in behavior in handleFreeJobClick.
  const postSignupRedirect = searchParams.get('redirect') === 'free_job'
    ? '/employer?action=post-free-job'
    : returnTo

  const [step, setStep] = useState(initialAccountType ? 2 : 1) // 1: Choose type, 2: Basic info, 3: Additional info
  const [accountType, setAccountType] = useState(initialAccountType)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [provider, setProvider] = useState<OAuthProvider | null>(null)
  const [confirmEmail, setConfirmEmail] = useState(false)
  const [industryError, setIndustryError] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const errorRef = useRef<HTMLParagraphElement>(null)
  const industryRef = useRef<HTMLFieldSetElement>(null)
  const lastStep = useRef(step)

  useEffect(() => {
    if (lastStep.current === step) return
    lastStep.current = step
    headingRef.current?.focus()
  }, [step])

  useEffect(() => {
    if (error) errorRef.current?.focus()
  }, [error])

  // Shared fields
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  // Job Seeker fields
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [phone, setPhone] = useState('')
  const [location, setLocation] = useState('')
  const [classification, setClassification] = useState('')
  const [willingToTravel, setWillingToTravel] = useState('')
  const [industries, setIndustries] = useState<string[]>([])
  const [skills, setSkills] = useState('')
  const [yearsExperience, setYearsExperience] = useState('')
  const [desiredRate, setDesiredRate] = useState('')
  const [availabilityDate, setAvailabilityDate] = useState('')
  const [hasSecurityClearance, setHasSecurityClearance] = useState('no')
  const [clearanceLevel, setClearanceLevel] = useState('')
  const [linkedinUrl, setLinkedinUrl] = useState('')
  const [resumeFile, setResumeFile] = useState<File | null>(null)

  // Employer fields
  const [companyName, setCompanyName] = useState('')
  const [contactName, setContactName] = useState('')
  const [companyPhone, setCompanyPhone] = useState('')
  const [website, setWebsite] = useState('')
  const [companySize, setCompanySize] = useState('')
  const [yearEstablished, setYearEstablished] = useState('')
  const [companyIndustries, setCompanyIndustries] = useState<string[]>([])
  const [companyLinkedin, setCompanyLinkedin] = useState('')
  const [companyDescription, setCompanyDescription] = useState('')
  const [ein, setEin] = useState('')
  const [logoFile, setLogoFile] = useState<File | null>(null)

  // Terms and preferences
  const [agreeToTerms, setAgreeToTerms] = useState(false)
  const [enableEmailAlerts, setEnableEmailAlerts] = useState(true)
  const [enableSmsAlerts, setEnableSmsAlerts] = useState(false)

  async function handleOAuthSignup(selectedProvider: OAuthProvider) {
    setError('')
    setProvider(selectedProvider)

    try {
      localStorage.setItem('signup_account_type', accountType)
      if (postSignupRedirect) {
        localStorage.setItem('signup_return_to', postSignupRedirect)
      } else {
        localStorage.removeItem('signup_return_to')
      }
    } catch {
      // The callback can ask for an account type when storage is unavailable.
    }

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: selectedProvider,
        options: oauthOptions[selectedProvider],
      })
      if (error) throw error
    } catch {
      setError(`We couldn’t open ${selectedProvider === 'google' ? 'Google' : 'LinkedIn'}. Try again or continue with email.`)
      setProvider(null)
    }
  }

  // Industry toggle handler
  const toggleIndustry = (industry: string, isEmployer = false) => {
    setIndustryError(false)
    if (isEmployer) {
      setCompanyIndustries(prev =>
        prev.includes(industry)
          ? prev.filter(i => i !== industry)
          : [...prev, industry]
      )
    } else {
      setIndustries(prev =>
        prev.includes(industry)
          ? prev.filter(i => i !== industry)
          : [...prev, industry]
      )
    }
  }

  function goToStep(nextStep: number) {
    setError('')
    setIndustryError(false)
    setStep(nextStep)
  }

  function continueToProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (password !== confirmPassword) {
      setError('The passwords don’t match. Check the password and confirmation fields.')
      return
    }
    goToStep(3)
  }

  async function handleSignup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isLoading) return
    if ((accountType === 'job_seeker' ? industries : companyIndustries).length === 0) {
      setIndustryError(true)
      industryRef.current?.focus()
      return
    }

    setIsLoading(true)
    setError('')

    const address = email.trim()
    const [contactFirstName, ...contactLastName] = contactName.trim().split(/\s+/)
    const seeker = accountType === 'job_seeker'

    try {
      // Create auth account
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: address,
        password,
        options: {
          ...(postSignupRedirect ? {
            emailRedirectTo: new URL(withReturnTo('/auth/callback', postSignupRedirect), window.location.origin).href,
          } : {}),
          data: {
            account_type: accountType,
            first_name: seeker ? firstName.trim() : contactFirstName,
            last_name: seeker ? lastName.trim() : contactLastName.join(' ')
          }
        }
      })

      if (authError) throw authError
      if (!authData.user) throw new Error('We couldn’t create your account. Please try again.')

      // Fix for the "profile not found" bug: there's no reviewable,
      // app-level guarantee that a generic `profiles` row gets created for
      // every new signup (see lib/profile.js for the full writeup), and
      // Stripe purchase routes assume one exists. Create it explicitly here
      // rather than depending on an opaque mechanism outside this repo.
      if (authData.user) {
        await ensureProfileRow(supabase, authData.user, accountType)
      }

      // Create profile based on account type
      if (accountType === 'job_seeker') {
        const profileData = {
          user_id: authData.user?.id,
          email: address,
          first_name: firstName,
          last_name: lastName,
          phone,
          location,
          classification,
          willing_to_travel: willingToTravel,
          industries,
          skills: skills.split(',').map((skill) => skill.trim()).filter(Boolean),
          years_experience: parseInt(yearsExperience) || 0,
          desired_rate: desiredRate,
          availability_date: availabilityDate || null,
          has_security_clearance: hasSecurityClearance === 'yes',
          clearance_level: clearanceLevel,
          linkedin_url: linkedinUrl,
          email_alerts: enableEmailAlerts,
          sms_alerts: enableSmsAlerts,
          two_factor_enabled: false,
          created_at: new Date().toISOString()
        }

        const { error: profileError } = await supabase
          .from('job_seeker_profiles')
          .insert(profileData)

        if (profileError) throw profileError

        // Upload resume if provided
        if (resumeFile && authData.user?.id) {
          const fileExt = resumeFile.name.split('.').pop()
          const fileName = `${authData.user.id}/resume.${fileExt}`

          const { error: uploadError } = await supabase.storage
            .from('resumes')
            .upload(fileName, resumeFile)

          if (uploadError) console.error('Resume upload error:', uploadError)
        }

      } else {
        // Employer profile
        const profileData = {
          id: authData.user?.id,
          email: address,
          company_name: companyName,
          contact_name: contactName,
          phone: companyPhone,
          website,
          company_size: companySize,
          year_established: parseInt(yearEstablished) || null,
          industries: companyIndustries,
          linkedin_url: companyLinkedin,
          description: companyDescription,
          ein_tax_id: ein,
          email_alerts: enableEmailAlerts,
          two_factor_enabled: false,
          subscription_tier: 'free',
          created_at: new Date().toISOString()
        }

        const { error: profileError } = await supabase
          .from('employer_profiles')
          .insert(profileData)

        if (profileError) throw profileError

        // Upload logo if provided
        if (logoFile && authData.user?.id) {
          const fileExt = logoFile.name.split('.').pop()
          const fileName = `${authData.user.id}/logo.${fileExt}`

          const { error: uploadError } = await supabase.storage
            .from('company-logos')
            .upload(fileName, logoFile)

          if (uploadError) console.error('Logo upload error:', uploadError)
        }
      }

      if (authData.session) {
        router.push(accountDestination(accountType, postSignupRedirect))
      } else {
        setConfirmEmail(true)
      }
    } catch (error) {
      const message = typeof error === 'object' && error && 'message' in error ? error.message : null
      setError(typeof message === 'string' ? message : 'We couldn’t create your account. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  if (confirmEmail) {
    return (
      <AuthPanel title="Confirm your email">
        <p role="status" className="mb-4 wrap-break-word">
          Check <strong>{email.trim()}</strong> for a confirmation link. If you don’t see it, check your spam folder.
        </p>
        <Link href={withReturnTo('/auth/login', postSignupRedirect)} className={`${authPrimary} w-full`}>
          Continue to sign in
        </Link>
      </AuthPanel>
    )
  }

  const stepName = ['Account type', 'Account details', 'Profile'][step - 1]

  return (
    <section className="bg-surface px-4 py-6 sm:py-12">
      <div className="mx-auto max-w-3xl">
        <p className="mb-3 text-sm font-medium text-brand-800">Step {step} of 3 · {stepName}</p>
        <div className="rounded-xl border border-border bg-white p-4 shadow-sm sm:p-8">
          {error && (
            <p ref={errorRef} tabIndex={-1} role="alert" className={`mb-4 scroll-mt-24 ${authError}`}>
              {error}
            </p>
          )}

          {step === 1 && (
            <>
              <h1 ref={headingRef} tabIndex={-1} className="scroll-mt-24 text-2xl text-ink sm:text-3xl">Join FieldJobs</h1>
              <p className="mb-5 mt-2 text-body">Choose the account that fits what you want to do.</p>

              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setAccountType('job_seeker')
                    goToStep(2)
                  }}
                  className={`${authSecondary} justify-start gap-3 px-4 py-4 text-left`}
                >
                  <HardHat aria-hidden="true" className="size-6 shrink-0 text-brand-700" />
                  <span className="grid gap-1">
                    <span>I’m looking for work</span>
                    <span className="text-sm font-normal text-body">Find field jobs, save openings, and manage applications.</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAccountType('employer')
                    goToStep(2)
                  }}
                  className={`${authSecondary} justify-start gap-3 px-4 py-4 text-left`}
                >
                  <Building2 aria-hidden="true" className="size-6 shrink-0 text-brand-700" />
                  <span className="grid gap-1">
                    <span>I’m hiring</span>
                    <span className="text-sm font-normal text-body">Post jobs, review applications, and find candidates.</span>
                  </span>
                </button>
              </div>

              <p className="mt-4 text-sm text-body">
                Already have an account?{' '}
                <Link href={withReturnTo('/auth/login', postSignupRedirect)} className={`${authLink} inline-flex min-h-11 items-center`}>Sign in</Link>
              </p>
            </>
          )}

          {step === 2 && (
            <>
              <h1 ref={headingRef} tabIndex={-1} className="mb-5 scroll-mt-24 text-2xl text-ink sm:text-3xl">
                {accountType === 'job_seeker' ? 'Create your job seeker account' : 'Create your employer account'}
              </h1>

              <OAuthButtons disabled={provider !== null} pending={provider} onSelect={handleOAuthSignup} />
              <div className="my-5 flex items-center gap-3 text-sm text-muted before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
                Or continue with email
              </div>

              <form onSubmit={continueToProfile}>
                <fieldset disabled={provider !== null} className="min-w-0">
                  {accountType === 'job_seeker' ? (
                    <>
                      <AttachmentField
                        id="resume"
                        label="Resume"
                        accept=".pdf,.doc,.docx"
                        hint="PDF, DOC, or DOCX. Your resume uploads after you create your account."
                        file={resumeFile}
                        onChange={setResumeFile}
                      />

                      <div className="mb-4 grid gap-4 sm:grid-cols-2">
                        <div>
                          <label htmlFor="firstName" className="block text-sm font-medium text-gray-700 mb-1">
                            First Name *
                          </label>
                          <input
                            id="firstName"
                            name="firstName"
                            autoComplete="given-name"
                            type="text"
                            value={firstName}
                            onChange={(e) => setFirstName(e.target.value)}
                            className={authInput}
                            required
                          />
                        </div>
                        <div>
                          <label htmlFor="lastName" className="block text-sm font-medium text-gray-700 mb-1">
                            Last Name *
                          </label>
                          <input
                            id="lastName"
                            name="lastName"
                            autoComplete="family-name"
                            type="text"
                            value={lastName}
                            onChange={(e) => setLastName(e.target.value)}
                            className={authInput}
                            required
                          />
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="mb-4">
                        <label htmlFor="companyName" className="block text-sm font-medium text-gray-700 mb-1">
                          Company Name *
                        </label>
                        <input
                          id="companyName"
                          name="companyName"
                          autoComplete="organization"
                          type="text"
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          className={authInput}
                          required
                        />
                      </div>
                      <div className="mb-4">
                        <label htmlFor="contactName" className="block text-sm font-medium text-gray-700 mb-1">
                          Your Name *
                        </label>
                        <input
                          id="contactName"
                          name="contactName"
                          autoComplete="name"
                          type="text"
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          className={authInput}
                          placeholder="Hiring Manager Name"
                          required
                        />
                      </div>
                    </>
                  )}

                  <div className="mb-4">
                    <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                      Email Address *
                    </label>
                    <input
                      id="email"
                      name="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      spellCheck={false}
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={authInput}
                      required
                    />
                  </div>

                  <div className="mb-4">
                    <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-1">
                      Phone Number *
                    </label>
                    <input
                      id="phone"
                      name="phone"
                      autoComplete="tel"
                      type="tel"
                      value={accountType === 'job_seeker' ? phone : companyPhone}
                      onChange={(e) => accountType === 'job_seeker' ? setPhone(e.target.value) : setCompanyPhone(e.target.value)}
                      className={authInput}
                      placeholder="(555) 123-4567"
                      required
                    />
                  </div>

                  {accountType === 'job_seeker' && (
                    <div className="mb-4">
                      <label htmlFor="location" className="block text-sm font-medium text-gray-700 mb-1">
                        Location *
                      </label>
                      <input
                        id="location"
                        name="location"
                        autoComplete="address-level2"
                        type="text"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        className={authInput}
                        placeholder="City, State"
                        required
                      />
                    </div>
                  )}

                  {accountType === 'employer' && (
                    <div className="mb-4">
                      <label htmlFor="website" className="block text-sm font-medium text-gray-700 mb-1">
                        Company Website *
                      </label>
                      <input
                        id="website"
                        name="website"
                        autoComplete="url"
                        type="url"
                        value={website}
                        onChange={(e) => setWebsite(e.target.value)}
                        className={authInput}
                        placeholder="https://yourcompany.com"
                        required
                      />
                    </div>
                  )}

                  <div className="mb-4 grid gap-4 md:grid-cols-2">
                    <PasswordInput
                      id="password"
                      name="password"
                      label="Password *"
                      autoComplete="new-password"
                      hint="Use at least 8 characters."
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <PasswordInput
                      id="confirmPassword"
                      name="confirmPassword"
                      label="Confirm password *"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                    />
                  </div>
                </fieldset>

                <div className="mt-6 grid grid-cols-[auto_1fr] gap-3 sm:flex sm:justify-between">
                  <button type="button" onClick={() => goToStep(1)} disabled={provider !== null} className={authSecondary}>
                    Back
                  </button>
                  <button type="submit" disabled={provider !== null} className={authPrimary}>
                    Continue to profile
                  </button>
                </div>
              </form>
            </>
          )}

          {step === 3 && (
            <form onSubmit={handleSignup}>
              <h1 ref={headingRef} tabIndex={-1} className="mb-5 scroll-mt-24 text-2xl text-ink sm:text-3xl">Complete your profile</h1>

              {accountType === 'job_seeker' ? (
                <>
                  {/* Job Seeker Additional Info */}
                  <div className="mb-6">
                    <h2 className="mb-4 text-lg font-semibold">Professional information</h2>

                    <div className="mb-4 grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="classification" className="block text-sm font-medium text-gray-700 mb-1">
                          Classification *
                        </label>
                        <select
                          id="classification"
                          name="classification"
                          value={classification}
                          onChange={(e) => setClassification(e.target.value)}
                          className={authInput}
                          required
                        >
                          <option value="">Select Classification</option>
                          <option value="junior">Junior (0-5 years)</option>
                          <option value="intermediate">Intermediate (5-10 years)</option>
                          <option value="senior">Senior (10-15 years)</option>
                          <option value="expert">Expert (15+ years)</option>
                          <option value="specialist">Specialist</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="yearsExperience" className="block text-sm font-medium text-gray-700 mb-1">
                          Years of Experience *
                        </label>
                        <input
                          id="yearsExperience"
                          name="yearsExperience"
                          type="number"
                          value={yearsExperience}
                          onChange={(e) => setYearsExperience(e.target.value)}
                          className={authInput}
                          min="0"
                          required
                        />
                      </div>
                    </div>

                    <div className="mb-4 grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="desiredRate" className="block text-sm font-medium text-gray-700 mb-1">
                          Desired Hourly Rate
                        </label>
                        <input
                          id="desiredRate"
                          name="desiredRate"
                          type="text"
                          value={desiredRate}
                          onChange={(e) => setDesiredRate(e.target.value)}
                          className={authInput}
                          placeholder="$45-55/hr"
                        />
                      </div>
                      <div>
                        <label htmlFor="availabilityDate" className="block text-sm font-medium text-gray-700 mb-1">
                          Available Starting
                        </label>
                        <input
                          id="availabilityDate"
                          name="availabilityDate"
                          type="date"
                          value={availabilityDate}
                          onChange={(e) => setAvailabilityDate(e.target.value)}
                          className={`${authInput} max-w-full appearance-none`}
                        />
                      </div>
                    </div>

                    <div className="mb-4">
                      <label htmlFor="willingToTravel" className="block text-sm font-medium text-gray-700 mb-1">
                        Willing to Travel? *
                      </label>
                      <select
                        id="willingToTravel"
                        name="willingToTravel"
                        value={willingToTravel}
                        onChange={(e) => setWillingToTravel(e.target.value)}
                        className={authInput}
                        required
                      >
                        <option value="">Select Option</option>
                        <option value="yes">Yes - Willing to travel</option>
                        <option value="no">No - Local only</option>
                        <option value="limited">Limited travel (less than 25%)</option>
                      </select>
                    </div>

                    <div className="mb-4">
                      <label htmlFor="hasSecurityClearance" className="block text-sm font-medium text-gray-700 mb-1">
                        Security Clearance
                      </label>
                      <select
                        id="hasSecurityClearance"
                        name="hasSecurityClearance"
                        value={hasSecurityClearance}
                        onChange={(e) => {
                          setHasSecurityClearance(e.target.value)
                          if (e.target.value === 'no') setClearanceLevel('')
                        }}
                        className={authInput}
                      >
                        <option value="no">No security clearance</option>
                        <option value="yes">Yes - I have clearance</option>
                      </select>
                    </div>

                    {hasSecurityClearance === 'yes' && (
                      <div className="mb-4">
                        <label htmlFor="clearanceLevel" className="block text-sm font-medium text-gray-700 mb-1">
                          Clearance Level
                        </label>
                        <select
                          id="clearanceLevel"
                          name="clearanceLevel"
                          value={clearanceLevel}
                          onChange={(e) => setClearanceLevel(e.target.value)}
                          className={authInput}
                        >
                          <option value="">Select Level</option>
                          <option value="confidential">Confidential</option>
                          <option value="secret">Secret</option>
                          <option value="top_secret">Top Secret</option>
                          <option value="ts_sci">TS/SCI</option>
                        </select>
                      </div>
                    )}

                    <div className="mb-4">
                      <label htmlFor="linkedinUrl" className="block text-sm font-medium text-gray-700 mb-1">
                        LinkedIn Profile (Optional)
                      </label>
                      <input
                        id="linkedinUrl"
                        name="linkedinUrl"
                        type="url"
                        value={linkedinUrl}
                        onChange={(e) => setLinkedinUrl(e.target.value)}
                        className={authInput}
                        placeholder="https://linkedin.com/in/yourprofile"
                      />
                    </div>

                    <fieldset ref={industryRef} tabIndex={-1} aria-describedby="industry-help" className="mb-4 min-w-0 scroll-mt-24">
                      <legend className="text-sm font-medium text-ink">Industries of Interest *</legend>
                      <p id="industry-help" className={`mb-2 text-sm ${industryError ? "font-medium text-red-800" : "text-muted"}`} role={industryError ? "alert" : undefined}>Select at least one industry.</p>
                      <div className="rounded-lg border border-border p-3 sm:p-4">
                        <div className="space-y-4">
                          <div>
                            <div className="font-semibold text-brand-600 mb-2">Energy & Power</div>
                            <div className="grid gap-x-3 sm:grid-cols-2">
                              {['nuclear', 'power-generation', 'alt-energy', 'electric-td'].map(ind => (
                                <label key={ind} className="flex min-h-11 items-center gap-3 py-1.5">
                                  <input
                                    type="checkbox"
                                    checked={industries.includes(ind)}
                                    onChange={() => toggleIndustry(ind)}
                                    className="size-4 shrink-0 accent-brand-700"
                                  />
                                  {ind.replaceAll('-', ' ').replace(/\b\w/g, l => l.toUpperCase())}
                                </label>
                              ))}
                            </div>
                          </div>

                          <div>
                            <div className="font-semibold text-brand-600 mb-2">Defense & Government</div>
                            <div className="grid gap-x-3 sm:grid-cols-2">
                              {['homeland', 'aerospace'].map(ind => (
                                <label key={ind} className="flex min-h-11 items-center gap-3 py-1.5">
                                  <input
                                    type="checkbox"
                                    checked={industries.includes(ind)}
                                    onChange={() => toggleIndustry(ind)}
                                    className="size-4 shrink-0 accent-brand-700"
                                  />
                                  {ind === 'homeland' ? 'Homeland/DoD/Fed Gov' : 'Aerospace'}
                                </label>
                              ))}
                            </div>
                          </div>

                          <div>
                            <div className="font-semibold text-brand-600 mb-2">Industrial</div>
                            <div className="grid gap-x-3 sm:grid-cols-2">
                              {['construction', 'manufacturing', 'shipyard', 'petrochem'].map(ind => (
                                <label key={ind} className="flex min-h-11 items-center gap-3 py-1.5">
                                  <input
                                    type="checkbox"
                                    checked={industries.includes(ind)}
                                    onChange={() => toggleIndustry(ind)}
                                    className="size-4 shrink-0 accent-brand-700"
                                  />
                                  {ind.replaceAll('-', ' ').replace(/\b\w/g, l => l.toUpperCase())}
                                </label>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    </fieldset>

                    <div className="mb-4">
                      <label htmlFor="skills" className="block text-sm font-medium text-gray-700 mb-1">
                        Key Skills (comma separated)
                      </label>
                      <input
                        id="skills"
                        name="skills"
                        type="text"
                        value={skills}
                        onChange={(e) => setSkills(e.target.value)}
                        className={authInput}
                        placeholder="Welding, AutoCAD, Project Management"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {/* Employer Additional Info */}
                  <div className="mb-6">
                    <h2 className="mb-4 text-lg font-semibold">Company details</h2>

                    <div className="mb-4 grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="companySize" className="block text-sm font-medium text-gray-700 mb-1">
                          Company Size
                        </label>
                        <select
                          id="companySize"
                          name="companySize"
                          value={companySize}
                          onChange={(e) => setCompanySize(e.target.value)}
                          className={authInput}
                        >
                          <option value="">Select Size</option>
                          <option value="1-10">1-10 employees</option>
                          <option value="11-50">11-50 employees</option>
                          <option value="51-200">51-200 employees</option>
                          <option value="201-500">201-500 employees</option>
                          <option value="501-1000">501-1000 employees</option>
                          <option value="1000+">1000+ employees</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="yearEstablished" className="block text-sm font-medium text-gray-700 mb-1">
                          Year Established
                        </label>
                        <input
                          id="yearEstablished"
                          name="yearEstablished"
                          type="number"
                          value={yearEstablished}
                          onChange={(e) => setYearEstablished(e.target.value)}
                          className={authInput}
                          min="1900"
                          max={new Date().getFullYear()}
                          placeholder="2010"
                        />
                      </div>
                    </div>

                    <div className="mb-4">
                      <label htmlFor="ein" className="block text-sm font-medium text-gray-700 mb-1">
                        EIN/Tax ID (Optional - for verification)
                      </label>
                      <input
                        id="ein"
                        name="ein"
                        type="text"
                        value={ein}
                        onChange={(e) => setEin(e.target.value)}
                        className={authInput}
                        placeholder="12-3456789"
                      />
                    </div>

                    <div className="mb-4">
                      <label htmlFor="companyLinkedin" className="block text-sm font-medium text-gray-700 mb-1">
                        Company LinkedIn (Optional)
                      </label>
                      <input
                        id="companyLinkedin"
                        name="companyLinkedin"
                        type="url"
                        value={companyLinkedin}
                        onChange={(e) => setCompanyLinkedin(e.target.value)}
                        className={authInput}
                        placeholder="https://linkedin.com/company/yourcompany"
                      />
                    </div>

                    <fieldset ref={industryRef} tabIndex={-1} aria-describedby="industry-help" className="mb-4 min-w-0 scroll-mt-24">
                      <legend className="text-sm font-medium text-ink">Industries *</legend>
                      <p id="industry-help" className={`mb-2 text-sm ${industryError ? "font-medium text-red-800" : "text-muted"}`} role={industryError ? "alert" : undefined}>Select at least one industry.</p>
                      <div className="rounded-lg border border-border p-3 sm:p-4">
                        <div className="grid gap-x-3 sm:grid-cols-2">
                          {[
                            'nuclear', 'power-generation', 'petrochem', 'alt-energy',
                            'electric-td', 'construction', 'homeland', 'shipyard',
                            'computer', 'aerospace', 'medical', 'manufacturing'
                          ].map(ind => (
                            <label key={ind} className="flex min-h-11 items-center gap-3 py-1.5">
                              <input
                                type="checkbox"
                                checked={companyIndustries.includes(ind)}
                                onChange={() => toggleIndustry(ind, true)}
                                className="size-4 shrink-0 accent-brand-700"
                              />
                              {ind.replaceAll('-', ' ').replace(/\b\w/g, l => l.toUpperCase())}
                            </label>
                          ))}
                        </div>
                      </div>
                    </fieldset>

                    <div className="mb-4">
                      <label htmlFor="companyDescription" className="block text-sm font-medium text-gray-700 mb-1">
                        Company Description
                      </label>
                      <textarea
                        id="companyDescription"
                        name="companyDescription"
                        value={companyDescription}
                        onChange={(e) => setCompanyDescription(e.target.value)}
                        className={authInput}
                        rows={3}
                        placeholder="Brief description of your company..."
                      />
                    </div>

                    <AttachmentField
                      id="logo"
                      label="Company logo"
                      accept="image/*"
                      hint="Your logo uploads after you create your account."
                      file={logoFile}
                      onChange={setLogoFile}
                    />
                  </div>
                </>
              )}

              {/* Terms and Preferences */}
              <div className="border-t pt-6">
                <h2 className="mb-4 text-lg font-semibold">Notifications and terms</h2>

                <div className="space-y-3">
                  <label className="flex min-h-11 items-center gap-3 py-1.5">
                    <input
                      type="checkbox"
                      checked={enableEmailAlerts}
                      onChange={(e) => setEnableEmailAlerts(e.target.checked)}
                      className="size-4 shrink-0 accent-brand-700"
                    />
                    <span>Send me email notifications about {accountType === 'job_seeker' ? 'new jobs' : 'applications'}</span>
                  </label>

                  {accountType === 'job_seeker' && (
                    <label className="flex min-h-11 items-center gap-3 py-1.5">
                      <input
                        type="checkbox"
                        checked={enableSmsAlerts}
                        onChange={(e) => setEnableSmsAlerts(e.target.checked)}
                        className="size-4 shrink-0 accent-brand-700"
                      />
                      <span>Send SMS alerts for urgent opportunities (standard rates apply)</span>
                    </label>
                  )}

                  <label className="flex min-h-11 items-center gap-3 py-1.5">
                    <input
                      type="checkbox"
                      checked={agreeToTerms}
                      onChange={(e) => setAgreeToTerms(e.target.checked)}
                      className="size-4 shrink-0 accent-brand-700"
                      required
                    />
                    <span>
                      I agree to the <Link href="/terms" target="_blank" rel="noopener" className={authLink}>Terms of Service</Link> and{' '}
                      <Link href="/privacy" target="_blank" rel="noopener" className={authLink}>Privacy Policy</Link> *
                    </span>
                  </label>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-[auto_1fr] gap-3 sm:flex sm:justify-between">
                <button type="button" onClick={() => goToStep(2)} disabled={isLoading} className={authSecondary}>
                  Back
                </button>
                <button type="submit" disabled={isLoading} className={authPrimary}>
                  {isLoading ? 'Creating account…' : 'Create account'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  )
}

export default function SignupPage() {
  return (
    <Suspense fallback={<AuthPanel title="Join FieldJobs"><p role="status">Loading signup…</p></AuthPanel>}>
      <SignupPageContent />
    </Suspense>
  )
}
