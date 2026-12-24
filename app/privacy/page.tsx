import type { Metadata } from 'next'
import Link from 'next/link'
import { LegalPage, type LegalSection } from '@/components/legal/LegalPage'

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'How FieldJobs collects, uses and protects your personal information.',
  alternates: { canonical: '/privacy' },
}

const sections: readonly LegalSection[] = [
  {
    id: 'introduction',
    title: 'Introduction',
    body: (
      <>
        <p>FieldJobs (“we,” “our,” or “us”) operates the website field-jobs.co (the “Service”). This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you visit our website and use our services.</p>
        <p>By using our Service, you agree to the collection and use of information in accordance with this policy. If you do not agree with our policies, please do not use our Service.</p>
      </>
    ),
  },
  {
    id: 'information-we-collect',
    title: 'Information We Collect',
    body: (
      <>
        <h3>2.1 Personal Information</h3>
        <p>We may collect personally identifiable information, including but not limited to:</p>
        <ul>
          <li>Name (first and last)</li>
          <li>Email address</li>
          <li>Phone number</li>
          <li>Mailing address</li>
          <li>Resume and work history</li>
          <li>Professional skills and certifications</li>
          <li>Employment preferences</li>
          <li>Company information (for employers)</li>
        </ul>
        <h3>2.2 Payment Information</h3>
        <p>When you make purchases, payment information is collected and processed by our payment processor, Stripe. We do not store complete credit card numbers on our servers. Please review <a href="https://stripe.com/privacy" target="_blank" rel="noopener noreferrer">Stripe’s Privacy Policy</a> for more information.</p>
        <h3>2.3 Automatically Collected Information</h3>
        <p>We automatically collect certain information when you visit our Service:</p>
        <ul>
          <li>IP address</li>
          <li>Browser type and version</li>
          <li>Device type</li>
          <li>Operating system</li>
          <li>Pages visited and time spent</li>
          <li>Referring website</li>
          <li>Cookies and similar tracking technologies</li>
        </ul>
      </>
    ),
  },
  {
    id: 'how-we-use-your-information',
    title: 'How We Use Your Information',
    body: (
      <>
        <p>We use collected information for:</p>
        <ul>
          <li>Providing and maintaining our Service</li>
          <li>Connecting job seekers with employers</li>
          <li>Processing job applications</li>
          <li>Sending job alerts and notifications</li>
          <li>Processing payments and subscriptions</li>
          <li>Responding to inquiries and support requests</li>
          <li>Improving our Service and user experience</li>
          <li>Detecting and preventing fraud</li>
          <li>Complying with legal obligations</li>
        </ul>
      </>
    ),
  },
  {
    id: 'information-sharing',
    title: 'Information Sharing',
    body: (
      <>
        <p>We may share your information in the following circumstances:</p>
        <h3>4.1 With Employers (Job Seekers)</h3>
        <p>When you apply for a job or make your profile searchable, employers may view your resume, contact information, and professional details.</p>
        <h3>4.2 With Job Seekers (Employers)</h3>
        <p>Your company name and job posting details are visible to job seekers.</p>
        <h3>4.3 Service Providers</h3>
        <p>We share data with third-party service providers who assist in operating our Service, including:</p>
        <ul>
          <li>Stripe (payment processing)</li>
          <li>Supabase (data storage and authentication)</li>
          <li>Vercel (website hosting)</li>
          <li>Email service providers</li>
        </ul>
        <h3>4.4 Legal Requirements</h3>
        <p>We may disclose information if required by law, court order, or government request, or to protect our rights, property, or safety.</p>
      </>
    ),
  },
  {
    id: 'data-security',
    title: 'Data Security',
    body: (
      <>
        <p>We implement industry-standard security measures to protect your personal information, including:</p>
        <ul>
          <li>SSL/TLS encryption for data transmission</li>
          <li>Secure database storage with access controls</li>
          <li>Regular security audits</li>
          <li>Employee training on data protection</li>
        </ul>
        <p>However, no method of transmission over the Internet is 100% secure. We cannot guarantee absolute security of your data.</p>
      </>
    ),
  },
  {
    id: 'your-rights',
    title: 'Your Rights',
    body: (
      <>
        <p>Depending on your location, you may have the following rights:</p>
        <ul>
          <li><strong>Access:</strong> Request a copy of your personal data</li>
          <li><strong>Correction:</strong> Request correction of inaccurate data</li>
          <li><strong>Deletion:</strong> Request deletion of your data</li>
          <li><strong>Portability:</strong> Request your data in a portable format</li>
          <li><strong>Opt-out:</strong> Unsubscribe from marketing communications</li>
          <li><strong>Withdraw consent:</strong> Withdraw previously given consent</li>
        </ul>
        <p>To exercise these rights, contact us at <a href="mailto:privacy@field-jobs.co">privacy@field-jobs.co</a></p>
      </>
    ),
  },
  {
    id: 'california-privacy-rights-ccpa',
    title: 'California Privacy Rights (CCPA)',
    body: (
      <>
        <p>California residents have additional rights under the California Consumer Privacy Act (CCPA):</p>
        <ul>
          <li>Right to know what personal information is collected</li>
          <li>Right to know if personal information is sold or disclosed</li>
          <li>Right to opt-out of the sale of personal information</li>
          <li>Right to non-discrimination for exercising privacy rights</li>
        </ul>
        <p><strong>We do not sell personal information.</strong></p>
      </>
    ),
  },
  {
    id: 'cookies',
    title: 'Cookies',
    body: (
      <>
        <p>We use cookies and similar tracking technologies to improve your experience. Cookies are small files stored on your device. We use:</p>
        <ul>
          <li><strong>Essential cookies:</strong> Required for basic functionality</li>
          <li><strong>Analytics cookies:</strong> Help us understand how visitors use our site</li>
          <li><strong>Preference cookies:</strong> Remember your settings and preferences</li>
        </ul>
        <p>You can control cookies through your browser settings. Disabling cookies may affect site functionality.</p>
      </>
    ),
  },
  {
    id: 'data-retention',
    title: 'Data Retention',
    body: (
      <>
        <p>We retain your personal information for as long as necessary to provide our services and fulfill the purposes outlined in this policy. When you delete your account, we will delete or anonymize your personal information within 30 days, except where retention is required by law.</p>
      </>
    ),
  },
  {
    id: 'childrens-privacy',
    title: 'Children’s Privacy',
    body: (
      <>
        <p>Our Service is not intended for individuals under 18 years of age. We do not knowingly collect personal information from children. If we learn we have collected information from a child under 18, we will delete it promptly.</p>
      </>
    ),
  },
  {
    id: 'changes-to-this-policy',
    title: 'Changes to This Policy',
    body: (
      <>
        <p>We may update this Privacy Policy periodically. We will notify you of significant changes by posting the new policy on this page and updating the “Last Updated” date. Your continued use of the Service after changes constitutes acceptance of the updated policy.</p>
      </>
    ),
  },
  {
    id: 'contact-us',
    title: 'Contact Us',
    body: (
      <>
        <p>If you have questions or concerns about this Privacy Policy, please contact us:</p>
        <div>
          <p><strong>FieldJobs</strong></p>
          <p>Email: <a href="mailto:privacy@field-jobs.co">privacy@field-jobs.co</a></p>
          <p>Website: <Link href="/contact">field-jobs.co/contact</Link></p>
        </div>
      </>
    ),
  },
]

export default function PrivacyPolicy() {
  return <LegalPage title="Privacy Policy" updated="January 19, 2026" sections={sections} />
}
