import type { Metadata, Viewport } from 'next'
import Script from 'next/script'
import { AuthProvider } from '@/hooks/useAuth'
import { Navbar } from '@/components/Navbar'
import Footer from '@/components/Footer'
import { ConfirmProvider } from '@/components/ui/Confirm'
import { Toaster } from '@/components/ui/Toast'
import { gothic } from './font'
import './globals.css'

const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID

export const metadata: Metadata = {
  title: {
    default: 'FieldJobs - Technical Careers in Energy, Construction & Industrial',
    template: '%s | FieldJobs'
  },
  description: 'Find technical careers in energy, construction, nuclear, AI data centers, and industrial sectors. Connect skilled professionals with top employers in field-based technical roles.',
  keywords: [
    'technical jobs',
    'field jobs', 
    'energy careers',
    'construction jobs',
    'nuclear jobs',
    'AI data center jobs',
    'data center careers',
    'industrial careers',
    'technical professionals',
    'skilled trades',
    'engineering jobs',
    'field technician jobs'
  ],
  authors: [{ name: 'FieldJobs' }],
  creator: 'FieldJobs',
  publisher: 'FieldJobs',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL('https://field-jobs.co'),
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://field-jobs.co',
    title: 'FieldJobs - Technical Careers in Energy, Construction & Industrial',
    description: 'Find technical careers in energy, construction, nuclear, AI data centers, and industrial sectors. Connect skilled professionals with top employers.',
    siteName: 'FieldJobs',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'FieldJobs - Technical Careers in Energy, Construction & Industrial',
    description: 'Find technical careers in energy, construction, nuclear, AI data centers, and industrial sectors.',
    creator: '@fieldjobs',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION,
  },
}

export const viewport: Viewport = {
  themeColor: '#101828',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={gothic.variable}>
      <head>
        {/* Favicon - Gear only for better recognition */}
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/favicon.svg" />
        <link rel="shortcut icon" href="/favicon.svg" />
        <meta name="msapplication-TileImage" content="/favicon.svg" />
        
        {/* Structured Data */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebSite",
              "name": "FieldJobs",
              "url": "https://field-jobs.co",
              "description": "Technical career platform for energy, construction, and industrial professionals",
              "potentialAction": {
                "@type": "SearchAction",
                "target": "https://field-jobs.co/?q={search_term_string}",
                "query-input": "required name=search_term_string"
              }
            })
          }}
        />
      </head>
      <body className="flex min-h-dvh flex-col font-sans">
        {measurementId && /^G-[A-Z0-9]+$/.test(measurementId) && (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`} strategy="afterInteractive" />
            <Script id="google-analytics" strategy="afterInteractive">
              {`
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                gtag('js', new Date());
                gtag('config', '${measurementId}');
              `}
            </Script>
          </>
        )}
        <a href="#main-content" className="sr-only z-80 rounded-lg bg-white p-3 font-medium text-brand-700 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
        <AuthProvider>
          <ConfirmProvider>
            <Navbar />
            <main id="main-content" tabIndex={-1} className="flex-1">
              {children}
            </main>
          </ConfirmProvider>
        </AuthProvider>
        <Footer />
        <Toaster />
      </body>
    </html>
  )
}
