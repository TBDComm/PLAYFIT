import type { Metadata, Viewport } from 'next'
import { Space_Grotesk } from 'next/font/google'
import Script from 'next/script'
import { Document, SkipLink } from './components/Locale'
import { alternates } from '@/lib/locale'
import Header from './components/Header'
import NavLogo from './components/NavLogo'
import Footer from './components/Footer'
import { AuthProvider } from './context/AuthContext'
import './globals.css'

// Space Grotesk: technical, characterful font (rules/frontend-design.md — Inter/Arial banned)
// font-display: swap applied (rules/web-design-guidelines.md)
const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space-grotesk',
  display: 'swap',
})

const baseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://guildeline.com'
const gaMeasurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID
const adClientId = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID

export const viewport: Viewport = {
  themeColor: '#09090b',
}

export const metadata: Metadata = {
  other: adClientId ? { 'google-adsense-account': adClientId } : undefined,
  metadataBase: new URL(baseUrl),
  title: '스팀 멀티게임 추천 · 공통 게임 찾기와 파티 모집 | Guildeline',
  description:
    '스팀 멀티게임을 인원과 시간별로 고르고 친구들과 투표하세요. 2~4명의 공통 보유 게임과 취향을 비교하고 게임별 파티, 평점과 후기를 확인해 보세요.',
  icons: {
    icon: '/guildeline-logo.png',
    apple: '/guildeline-logo.png',
  },
  alternates: alternates('/', false),
  openGraph: {
    title: '스팀 멀티게임 추천 · 공통 게임 찾기와 파티 모집 | Guildeline',
    description:
      '스팀 멀티게임을 인원과 시간별로 고르고 친구들과 투표하세요. 2~4명의 공통 보유 게임과 취향을 비교하고 게임별 파티, 평점과 후기를 확인해 보세요.',
    url: '/',
    siteName: 'Guildeline',
    type: 'website',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Guildeline — 스팀 취향 게임 추천' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: '스팀 멀티게임 추천 · 공통 게임 찾기와 파티 모집 | Guildeline',
    description:
      '스팀 멀티게임을 인원과 시간별로 고르고 친구들과 투표하세요. 2~4명의 공통 보유 게임과 취향을 비교하고 게임별 파티, 평점과 후기를 확인해 보세요.',
    images: ['/opengraph-image'],
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    // color-scheme: dark is declared in globals.css
    <Document className={spaceGrotesk.variable}>
      <head>
        <link
          rel="alternate"
          type="application/rss+xml"
          hrefLang="ko"
          title="Guildeline 게임 가이드"
          href="/rss"
        />
        <link
          rel="alternate"
          type="application/rss+xml"
          hrefLang="en"
          title="Guildeline Multiplayer Game Guides"
          href="/en/rss"
        />
        <link rel="preconnect" href="https://cdn.akamai.steamstatic.com" />
      </head>
      <body>
        <SkipLink />
        <Script src="https://accounts.google.com/gsi/client" strategy="lazyOnload" />
        {gaMeasurementId && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${gaMeasurementId}`}
              strategy="afterInteractive"
            />
            <Script id="ga4-init" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${gaMeasurementId}');`}
            </Script>
          </>
        )}
        <AuthProvider>
          <Header />
          <NavLogo />
          {children}
          <Footer />
        </AuthProvider>
      </body>
    </Document>
  )
}
