import type { Metadata } from 'next'
import Link from 'next/link'
import { LegalPage, type LegalSection } from '@/components/legal/LegalPage'

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'The rules and guidelines for using FieldJobs.',
  alternates: { canonical: '/terms' },
}

const sections: readonly LegalSection[] = [
  {
    id: 'acceptance-of-terms',
    title: 'Acceptance of Terms',
    body: (
      <>
        <p>Welcome to FieldJobs. By accessing or using our website at field-jobs.co (the “Service”), you agree to be bound by these Terms of Service (“Terms”). If you do not agree to these Terms, you may not use our Service.</p>
        <p>We reserve the right to modify these Terms at any time. Continued use of the Service after changes constitutes acceptance of the modified Terms.</p>
      </>
    ),
  },
  {
    id: 'description-of-service',
    title: 'Description of Service',
    body: (
      <>
        <p>FieldJobs is an online job board platform that connects job seekers with employers in the energy, construction, nuclear, and industrial sectors. Our services include:</p>
        <ul>
          <li>Job listing and search functionality</li>
          <li>Resume upload and profile creation</li>
          <li>Job application submission</li>
          <li>Employer job posting and candidate search</li>
          <li>Job alerts and notifications</li>
          <li>Premium features and subscriptions</li>
        </ul>
      </>
    ),
  },
  {
    id: 'user-accounts',
    title: 'User Accounts',
    body: (
      <>
        <h3>3.1 Registration</h3>
        <p>To access certain features, you must create an account. You agree to provide accurate, current, and complete information during registration and keep your account information updated.</p>
        <h3>3.2 Account Security</h3>
        <p>You are responsible for maintaining the confidentiality of your account credentials and for all activities under your account. Notify us immediately of any unauthorized use.</p>
        <h3>3.3 Account Types</h3>
        <ul>
          <li><strong>Job Seeker accounts:</strong> For individuals seeking employment</li>
          <li><strong>Employer accounts:</strong> For companies posting jobs and searching candidates</li>
        </ul>
      </>
    ),
  },
  {
    id: 'job-seeker-terms',
    title: 'Job Seeker Terms',
    body: (
      <>
        <p>As a job seeker, you agree to:</p>
        <ul>
          <li>Provide truthful and accurate information in your profile and resume</li>
          <li>Only apply for jobs you are genuinely interested in and qualified for</li>
          <li>Not misrepresent your qualifications, experience, or credentials</li>
          <li>Maintain professional conduct in all communications with employers</li>
          <li>Acknowledge that job listings are provided by third-party employers</li>
        </ul>
      </>
    ),
  },
  {
    id: 'employer-terms',
    title: 'Employer Terms',
    body: (
      <>
        <p>As an employer, you agree to:</p>
        <ul>
          <li>Post only legitimate job opportunities at your organization</li>
          <li>Provide accurate job descriptions, requirements, and compensation information</li>
          <li>Comply with all applicable employment and anti-discrimination laws</li>
          <li>Not post fraudulent, misleading, or illegal job listings</li>
          <li>Not use candidate information for purposes other than recruitment</li>
          <li>Not share, sell, or distribute candidate data to third parties</li>
          <li>Respond to applicants in a timely and professional manner</li>
          <li>Not discriminate based on race, color, religion, sex, national origin, age, disability, or other protected characteristics</li>
        </ul>
      </>
    ),
  },
  {
    id: 'prohibited-conduct',
    title: 'Prohibited Conduct',
    body: (
      <>
        <p>You agree NOT to:</p>
        <ul>
          <li>Use the Service for any illegal purpose</li>
          <li>Post false, misleading, or fraudulent content</li>
          <li>Harass, abuse, or harm other users</li>
          <li>Scrape, crawl, or collect data from the Service without permission</li>
          <li>Attempt to gain unauthorized access to our systems</li>
          <li>Interfere with or disrupt the Service</li>
          <li>Upload viruses, malware, or harmful code</li>
          <li>Impersonate another person or entity</li>
          <li>Use automated systems to access the Service without permission</li>
          <li>Circumvent any access restrictions or security measures</li>
          <li>Post spam, advertisements, or promotional content</li>
          <li>Violate any applicable laws or regulations</li>
        </ul>
      </>
    ),
  },
  {
    id: 'intellectual-property',
    title: 'Intellectual Property',
    body: (
      <>
        <h3>7.1 Our Content</h3>
        <p>The Service and its original content (excluding user-submitted content), features, and functionality are owned by FieldJobs and are protected by copyright, trademark, and other intellectual property laws. You may not copy, modify, distribute, or create derivative works without our written permission.</p>
        <h3>7.2 User Content</h3>
        <p>You retain ownership of content you submit (resumes, job listings, etc.). By submitting content, you grant us a non-exclusive, worldwide, royalty-free license to use, display, and distribute your content in connection with the Service.</p>
        <h3>7.3 Copyright Complaints</h3>
        <p>If you believe content on our Service infringes your copyright, contact us at <a href="mailto:legal@field-jobs.co">legal@field-jobs.co</a> with details of the alleged infringement.</p>
      </>
    ),
  },
  {
    id: 'payments-and-subscriptions',
    title: 'Payments and Subscriptions',
    body: (
      <>
        <h3>8.1 Pricing</h3>
        <p>Certain features require payment. Prices are displayed on our website and may change with notice. All prices are in US dollars unless otherwise stated.</p>
        <h3>8.2 Billing</h3>
        <p>Subscriptions are billed in advance on a monthly or annual basis. By subscribing, you authorize us to charge your payment method automatically until you cancel.</p>
        <h3>8.3 Cancellation</h3>
        <p>You may cancel your subscription at any time through your account settings. Cancellation takes effect at the end of the current billing period. No refunds are provided for partial periods.</p>
        <h3>8.4 Refunds</h3>
        <p>One-time purchases (single job posts, credit packs) are generally non-refundable. Refund requests may be considered on a case-by-case basis within 7 days of purchase.</p>
      </>
    ),
  },
  {
    id: 'disclaimer-of-warranties',
    title: 'Disclaimer of Warranties',
    body: (
      <>
        <p>THE SERVICE IS PROVIDED “AS IS” AND “AS AVAILABLE” WITHOUT WARRANTIES OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO:</p>
        <ul>
          <li>MERCHANTABILITY</li>
          <li>FITNESS FOR A PARTICULAR PURPOSE</li>
          <li>NON-INFRINGEMENT</li>
          <li>ACCURACY OR COMPLETENESS OF CONTENT</li>
        </ul>
        <p>We do not guarantee that job listings are accurate, that employers will respond to applications, or that use of the Service will result in employment. We do not endorse any employer, job listing, or job seeker.</p>
      </>
    ),
  },
  {
    id: 'limitation-of-liability',
    title: 'Limitation of Liability',
    body: (
      <>
        <p>TO THE MAXIMUM EXTENT PERMITTED BY LAW, FIELDJOBS SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, INCLUDING BUT NOT LIMITED TO:</p>
        <ul>
          <li>Loss of profits or revenue</li>
          <li>Loss of data</li>
          <li>Loss of employment opportunities</li>
          <li>Damages arising from use or inability to use the Service</li>
        </ul>
        <p>Our total liability shall not exceed the amount you paid us in the 12 months preceding the claim.</p>
      </>
    ),
  },
  {
    id: 'indemnification',
    title: 'Indemnification',
    body: (
      <>
        <p>You agree to indemnify and hold harmless FieldJobs, its officers, directors, employees, and agents from any claims, damages, losses, or expenses (including attorney fees) arising from your use of the Service, violation of these Terms, or infringement of any rights of another party.</p>
      </>
    ),
  },
  {
    id: 'termination',
    title: 'Termination',
    body: (
      <>
        <p>We may terminate or suspend your account and access to the Service immediately, without prior notice, for any reason, including:</p>
        <ul>
          <li>Violation of these Terms</li>
          <li>Fraudulent or illegal activity</li>
          <li>At our sole discretion</li>
        </ul>
        <p>Upon termination, your right to use the Service ceases immediately. Provisions that by nature should survive termination shall survive.</p>
      </>
    ),
  },
  {
    id: 'governing-law',
    title: 'Governing Law',
    body: (
      <>
        <p>These Terms shall be governed by and construed in accordance with the laws of the State of Texas, United States, without regard to conflict of law principles. Any disputes shall be resolved in the state or federal courts located in Texas.</p>
      </>
    ),
  },
  {
    id: 'dispute-resolution',
    title: 'Dispute Resolution',
    body: (
      <>
        <p>Before filing a claim, you agree to attempt to resolve disputes informally by contacting us. If informal resolution fails, any dispute shall be resolved through binding arbitration in accordance with the American Arbitration Association rules, except that you may bring claims in small claims court if eligible.</p>
        <p><strong>CLASS ACTION WAIVER:</strong> You agree to resolve disputes individually and waive any right to participate in class action lawsuits or class-wide arbitration.</p>
      </>
    ),
  },
  {
    id: 'severability',
    title: 'Severability',
    body: (
      <>
        <p>If any provision of these Terms is found to be unenforceable, the remaining provisions shall remain in full force and effect.</p>
      </>
    ),
  },
  {
    id: 'entire-agreement',
    title: 'Entire Agreement',
    body: (
      <>
        <p>These Terms, together with our Privacy Policy, constitute the entire agreement between you and FieldJobs regarding use of the Service.</p>
      </>
    ),
  },
  {
    id: 'contact-information',
    title: 'Contact Information',
    body: (
      <>
        <p>For questions about these Terms of Service, please contact us:</p>
        <div>
          <p><strong>FieldJobs</strong></p>
          <p>Email: <a href="mailto:legal@field-jobs.co">legal@field-jobs.co</a></p>
          <p>Website: <Link href="/contact">field-jobs.co/contact</Link></p>
        </div>
      </>
    ),
  },
]

export default function TermsOfService() {
  return <LegalPage title="Terms of Service" updated="January 19, 2026" sections={sections} />
}
