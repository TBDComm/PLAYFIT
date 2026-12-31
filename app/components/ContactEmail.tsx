'use client'

import { useEffect, useState } from 'react'

// Render a readable address even without JS. Add mailto after hydration
// so the edge email rewrite cannot emit a crawlable /cdn-cgi/l/ URL.
export default function ContactEmail() {
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return (
    <a href={ready ? 'mailto:contact@guildeline.com' : undefined}>
      contact<span>@</span>guildeline.com
    </a>
  )
}
