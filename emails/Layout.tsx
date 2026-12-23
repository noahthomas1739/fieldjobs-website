import { Body, Button, Column, Container, Head, Heading, Html, Img, Link, Preview, Row, Section, Text } from '@react-email/components'
import type { CSSProperties, ReactNode } from 'react'

export const SITE = 'https://field-jobs.co'

// The site's own colors, written out because mail apps don't read our style sheet.
const color = {
  night: '#101828', ink: '#0f172a', body: '#334155', mute: '#566378',
  paper: '#f8fafc', line: '#e2e8f0', plate: '#f5faff', plateEdge: '#c3ddfd', plateLine: '#e1effe',
  link: '#1a56db', action: '#c2410c',
}

/** Stacks each fact on phones. Apps that ignore this keep two columns, and long values wrap. */
const phones = `@media (max-width: 480px) {
  .fact, .fact tbody, .fact tr, .fact td { display: block !important; width: auto !important; }
  .fact td:first-child { padding-bottom: 0 !important; font-size: 13px !important; }
  .fact td + td { padding-top: 0 !important; border-top: 0 !important; }
}`

const text: CSSProperties = { margin: '0 0 16px', color: color.body, fontSize: 16, lineHeight: '26px' }

export const Copy = ({ children }: { children: ReactNode }) => <Text style={text}>{children}</Text>

export const TextLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} style={{ color: color.link, textDecoration: 'underline' }}>{children}</Link>
)

/** For the small print under an email. */
export const SmallLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} style={{ color: color.mute, textDecoration: 'underline' }}>{children}</Link>
)

/** The one thing to do next. */
export const Action = ({ href, children }: { href: string; children: ReactNode }) => (
  <Button href={href} style={{ margin: '8px 0', padding: '13px 24px', borderRadius: 8, backgroundColor: color.action, color: '#ffffff', fontSize: 16, lineHeight: '20px', fontWeight: 600, textDecoration: 'none' }}>{children}</Button>
)

/** Job and contact facts, like the plate on each listing. */
export function Facts({ rows }: { rows: readonly (readonly [label: string, value: ReactNode])[] }) {
  const cell: CSSProperties = { padding: '11px 0', fontSize: 15, lineHeight: '22px', verticalAlign: 'top' }
  return (
    <Section style={{ margin: '20px 0 24px', padding: '4px 18px', border: `1px solid ${color.plateEdge}`, borderRadius: 8, backgroundColor: color.plate }}>
      {rows.map(([label, value], index) => {
        const rule = index ? { borderTop: `1px solid ${color.plateLine}` } : {}
        return (
          <Row key={label} className="fact" style={{ tableLayout: 'fixed' }}>
            <Column style={{ ...cell, ...rule, width: 104, color: color.mute }}>{label}</Column>
            <Column style={{ ...cell, ...rule, color: color.ink, fontWeight: 600, wordBreak: 'break-word' }}>{value}</Column>
          </Row>
        )
      })}
    </Section>
  )
}

/** Jobs to look at, each one a single link. */
export const Listings = ({ rows }: { rows: readonly { href: string; title: string; company?: string; pay: string; facts: string }[] }) => (
  <Section style={{ margin: '4px 0 20px', borderBottom: `1px solid ${color.line}` }}>
    {rows.map(({ href, title, company, pay, facts }) => (
      <Row key={href}>
        <Column style={{ padding: '14px 0 15px', borderTop: `1px solid ${color.line}`, wordBreak: 'break-word' }}>
          <Link href={href} style={{ display: 'block', color: color.body, fontSize: 15, lineHeight: '23px', textDecoration: 'none' }}>
            <span style={{ color: color.link, fontSize: 17, fontWeight: 600 }}>{title}</span>
            {company && <><br />{company}</>}
            <br />
            <span style={{ color: color.mute, fontSize: 14 }}>{pay && <><strong style={{ color: color.ink, fontWeight: 600 }}>{pay}</strong>{'\u00a0\u00a0'}</>}{facts}</span>
          </Link>
        </Column>
      </Row>
    ))}
  </Section>
)

export const List = ({ items }: { items: readonly string[] }) => (
  <ul style={{ ...text, padding: '0 0 0 20px' }}>{items.map((item, index) => <li key={index} style={{ margin: '0 0 4px', color: color.ink, fontWeight: 600 }}>{item}</li>)}</ul>
)

export const Quote = ({ children }: { children: ReactNode }) => (
  <Text style={{ ...text, margin: '20px 0 24px', padding: '2px 0 2px 18px', borderLeft: `3px solid ${color.plateEdge}`, color: color.ink, whiteSpace: 'pre-wrap' }}>{children}</Text>
)

export function EmailLayout({ preview, title, reason, children }: {
  /** The line shown after the subject in an inbox. */
  preview: string
  title: string
  /** Why this is in someone's inbox. */
  reason: ReactNode
  children: ReactNode
}) {
  return (
    <Html lang="en">
      <Head><style>{phones}</style></Head>
      <Preview>{preview}</Preview>
      <Body style={{ margin: 0, padding: '24px 12px', backgroundColor: color.paper, fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif' }}>
        <Container style={{ maxWidth: 560, margin: '0 auto' }}>
          <Section style={{ padding: '16px 24px', borderRadius: '12px 12px 0 0', backgroundColor: color.night }}>
            {/* A PNG of the logo file, because Gmail and Outlook don't show SVG. */}
            <Link href={SITE}><Img src={`${SITE}/fieldjobs-logo-email.png`} alt="FieldJobs" width={160} height={40} style={{ display: 'block', color: '#ffffff', fontSize: 20, fontWeight: 700 }} /></Link>
          </Section>
          <Section style={{ padding: '30px 28px 26px', border: `1px solid ${color.line}`, borderTop: 0, borderRadius: '0 0 12px 12px', backgroundColor: '#ffffff' }}>
            <Heading as="h1" style={{ margin: '0 0 14px', color: color.ink, fontSize: 24, lineHeight: '31px', fontWeight: 700, letterSpacing: '-0.01em' }}>{title}</Heading>
            {children}
          </Section>
          <Text style={{ margin: '18px 28px 0', color: color.mute, fontSize: 13, lineHeight: '20px' }}>
            {reason}
            <br />
            <SmallLink href={SITE}>FieldJobs</SmallLink>{'  ·  '}<SmallLink href={`${SITE}/contact`}>Contact us</SmallLink>
          </Text>
        </Container>
      </Body>
    </Html>
  )
}
