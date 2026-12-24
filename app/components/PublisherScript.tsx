import Script from 'next/script'

export default function PublisherScript() {
  const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID
  if (!client || !/^ca-pub-\d{16}$/.test(client)) return null
  return <Script src={'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + client}
    strategy="afterInteractive" crossOrigin="anonymous" />
}
