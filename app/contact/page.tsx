'use client'

import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, XCircle } from 'lucide-react'

const initialForm = { name: '', email: '', subject: 'General Inquiry', message: '', honeypot: '' }
const fieldClass = 'min-h-11 w-full rounded-md border border-gray-400 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-600'

export default function Contact() {
  const [formData, setFormData] = useState(initialForm)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'success' | 'error'>('idle')
  const [errorMessage, setErrorMessage] = useState('')
  const feedbackRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (submitStatus !== 'idle') feedbackRef.current?.focus()
  }, [submitStatus])

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (isSubmitting) return
    setIsSubmitting(true)
    setSubmitStatus('idle')

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...formData,
          name: formData.name.trim(),
          email: formData.email.trim(),
          message: formData.message.trim(),
        }),
      })

      const result = await response.json()

      if (response.ok && result.success) {
        setSubmitStatus('success')
        setFormData(initialForm)
      } else {
        setSubmitStatus('error')
        setErrorMessage(result.error || 'Please try sending your message again.')
      }
    } catch {
      setSubmitStatus('error')
      setErrorMessage('Network error. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData(prev => ({
      ...prev,
      [e.target.name]: e.target.value
    }))
  }

  return (
    <div className="bg-gray-50 py-8 sm:py-12">
      <div className="max-w-2xl mx-auto px-4 sm:px-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-6 text-center sm:mb-8">Contact Us</h1>

        <div className="bg-white rounded-lg shadow-sm p-4 sm:p-8">
          <form onSubmit={handleSubmit} aria-busy={isSubmitting}>
            <fieldset disabled={isSubmitting} className="space-y-4">
              <div>
                <label htmlFor="contact-name" className="block text-sm font-medium text-gray-700 mb-2">Name</label>
                <input
                  id="contact-name"
                  type="text"
                  name="name"
                  autoComplete="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  className={fieldClass}
                  placeholder="Your full name"
                />
              </div>
              <div>
                <label htmlFor="contact-email" className="block text-sm font-medium text-gray-700 mb-2">Email</label>
                <input
                  id="contact-email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  className={fieldClass}
                  placeholder="your.email@example.com"
                />
              </div>
              <div>
                <label htmlFor="contact-subject" className="block text-sm font-medium text-gray-700 mb-2">Subject</label>
                <select
                  id="contact-subject"
                  name="subject"
                  value={formData.subject}
                  onChange={handleChange}
                  className={fieldClass}
                >
                  <option>General Inquiry</option>
                  <option>Technical Support</option>
                  <option>Job Posting Issue</option>
                  <option>Account Problem</option>
                  <option>Partnership Opportunity</option>
                  <option>Other</option>
                </select>
              </div>
              <div>
                <label htmlFor="contact-message" className="block text-sm font-medium text-gray-700 mb-2">Message</label>
                <textarea
                  id="contact-message"
                  name="message"
                  value={formData.message}
                  onChange={handleChange}
                  required
                  rows={5}
                  className={fieldClass}
                  placeholder="Please describe your inquiry..."
                />
              </div>
              {/* Honeypot field for bot protection */}
              <input
                type="text"
                name="honeypot"
                value={formData.honeypot}
                onChange={handleChange}
                style={{ display: 'none' }}
                tabIndex={-1}
                autoComplete="off"
              />
              <button
                type="submit"
                className="min-h-11 w-full bg-brand-600 text-white py-2 px-4 rounded-md hover:bg-brand-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Sending...' : 'Send Message'}
              </button>
            </fieldset>
          </form>

          {submitStatus === 'success' && (
            <div ref={feedbackRef} tabIndex={-1} role="status" className="mt-4 flex items-start gap-3 rounded-md border border-green-200 bg-green-50 p-4 text-green-800">
              <CheckCircle2 aria-hidden="true" size={20} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-medium">Message sent</p>
                <p className="text-sm">We&apos;ll get back to you soon.</p>
              </div>
            </div>
          )}

          {submitStatus === 'error' && (
            <div ref={feedbackRef} tabIndex={-1} role="alert" className="mt-4 flex items-start gap-3 rounded-md border border-red-200 bg-red-50 p-4 text-red-800">
              <XCircle aria-hidden="true" size={20} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-medium">Message could not be sent</p>
                <p className="text-sm">{errorMessage}</p>
                <p className="mt-1 text-sm">
                  You can also email <a href="mailto:support@field-jobs.co" className="break-words underline underline-offset-2">support@field-jobs.co</a>.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
