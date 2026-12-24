import { Special_Gothic } from 'next/font/google'

export const gothic = Special_Gothic({
  subsets: ['latin'],
  axes: ['wdth'],
  variable: '--font-gothic',
  display: 'swap',
  // Sized by hand in globals.css, because Next doesn't know this typeface.
  adjustFontFallback: false,
})
