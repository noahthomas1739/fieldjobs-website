import { EMPLOYER_EMAIL, SUPPORT_EMAIL } from '@/lib/contact'
import { SITE_DESCRIPTION, SITE_LEGAL, SITE_NAME, SITE_TAGLINE, SITE_URL } from '@/lib/site'

export const organizationJsonLd = {
  '@type': 'Organization',
  '@id': `${SITE_URL}/#organization`,
  name: SITE_NAME,
  legalName: SITE_LEGAL,
  url: SITE_URL,
  logo: `${SITE_URL}/fieldjobs-logo-email.png`,
  description: SITE_DESCRIPTION,
  email: SUPPORT_EMAIL,
  address: {
    '@type': 'PostalAddress',
    addressLocality: 'Austin',
    addressRegion: 'TX',
    addressCountry: 'US',
  },
  contactPoint: [
    {
      '@type': 'ContactPoint',
      email: EMPLOYER_EMAIL,
      contactType: 'sales',
      url: `${SITE_URL}/employers`,
    },
    {
      '@type': 'ContactPoint',
      email: SUPPORT_EMAIL,
      contactType: 'customer support',
      url: `${SITE_URL}/contact`,
    },
  ],
}

export const websiteJsonLd = {
  '@type': 'WebSite',
  '@id': `${SITE_URL}/#website`,
  name: SITE_NAME,
  url: SITE_URL,
  description: SITE_TAGLINE,
  publisher: { '@id': `${SITE_URL}/#organization` },
  potentialAction: {
    '@type': 'SearchAction',
    target: `${SITE_URL}/?q={search_term_string}`,
    'query-input': 'required name=search_term_string',
  },
}

export const siteGraphJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [organizationJsonLd, websiteJsonLd],
}

export function faqJsonLd(items: readonly { question: string; answer: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  }
}
