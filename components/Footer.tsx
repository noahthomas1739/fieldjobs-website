import Link from 'next/link'

export default function Footer() {
  return (
    <footer className="bg-gray-900 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4">
          {/* Company Info */}
          <div className="col-span-2 space-y-4 lg:col-span-1">
            <img 
              src="/fieldjobs-logo.svg" 
              alt="FieldJobs - Technical Careers" 
              className="h-8 w-auto"
            />
            <p className="text-gray-300 text-sm">
              Connecting skilled professionals with technical careers across energy, construction, AI data centers, and industrial sectors.
            </p>
          </div>

          {/* For Job Seekers */}
          <div>
            <h4 className="font-semibold mb-4 text-white">For Job Seekers</h4>
            <ul className="space-y-2 text-sm text-gray-300">
              <li><Link href="/" className="inline-flex min-h-9 items-center rounded hover:text-white hover:underline">Browse Jobs</Link></li>
              <li><Link href="/dashboard?tab=profile" className="inline-flex min-h-9 items-center rounded hover:text-white hover:underline">Create Profile</Link></li>
              <li><Link href="/?alerts=true" className="inline-flex min-h-9 items-center rounded hover:text-white hover:underline">Job Alerts</Link></li>
              <li><Link href="/resources" className="inline-flex min-h-9 items-center rounded hover:text-white hover:underline">Career Resources</Link></li>
            </ul>
          </div>

          {/* For Employers */}
          <div>
            <h4 className="font-semibold mb-4 text-white">For Employers</h4>
            <ul className="space-y-2 text-sm text-gray-300">
              <li><Link href="/employers" className="inline-flex min-h-9 items-center rounded hover:text-white hover:underline">Post Jobs</Link></li>
              <li><Link href="/employer" className="inline-flex min-h-9 items-center rounded hover:text-white hover:underline">Employer Dashboard</Link></li>
              <li><Link href="/employer?tab=resume-search" className="inline-flex min-h-9 items-center rounded hover:text-white hover:underline">Search Resumes</Link></li>
              <li><Link href="/employers" className="inline-flex min-h-9 items-center rounded hover:text-white hover:underline">Pricing Plans</Link></li>
            </ul>
          </div>

          {/* Legal & Support */}
          <div>
            <h4 className="font-semibold mb-4 text-white">Legal & Support</h4>
            <ul className="space-y-2 text-sm text-gray-300">
              <li><Link href="/privacy" className="inline-flex min-h-9 items-center rounded hover:text-white hover:underline">Privacy Policy</Link></li>
              <li><Link href="/terms" className="inline-flex min-h-9 items-center rounded hover:text-white hover:underline">Terms of Service</Link></li>
              <li><Link href="/contact" className="inline-flex min-h-9 items-center rounded hover:text-white hover:underline">Contact Us</Link></li>
            </ul>
          </div>
        </div>

        <p className="mt-8 border-t border-gray-700 pt-6 text-sm text-gray-400">&copy; {new Date().getFullYear()} FieldJobs. All rights reserved.</p>
      </div>
    </footer>
  )
}
