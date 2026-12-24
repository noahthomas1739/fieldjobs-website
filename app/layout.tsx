import type { Metadata, Viewport } from 'next'
import Script from 'next/script'
import { AuthProvider } from '@/hooks/useAuth'
import { Navbar } from '@/components/Navbar'
import Footer from '@/components/Footer'
import { ConfirmProvider } from '@/components/ui/Confirm'
import { Toaster } from '@/components/ui/Toast'
import { siteGraphJsonLd } from '@/lib/seo-schema'
import { OG_IMAGE, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from '@/lib/site'
import { gothic } from './font'
import './globals.css'

const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID

const defaultTitle = 'FieldJobs — Traveling trades and technical field jobs'

export const metadata: Metadata = {
  title: {
    default: defaultTitle,
    template: '%s | FieldJobs'
  },
  description: SITE_DESCRIPTION,
  keywords: [
    'technical jobs',
    'field jobs',
    'traveling trades jobs',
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
  authors: [{ name: SITE_NAME }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL(SITE_URL),
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: SITE_URL,
    title: defaultTitle,
    description: SITE_DESCRIPTION,
    siteName: SITE_NAME,
    images: [{ url: OG_IMAGE, alt: SITE_NAME }],
  },
  twitter: {
    card: 'summary_large_image',
    title: defaultTitle,
    description: SITE_DESCRIPTION,
    images: [OG_IMAGE],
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
        
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(siteGraphJsonLd) }}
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
