'use client'
import { useState } from 'react'
import { Gamepad2 } from 'lucide-react'

export default function CatalogArt({ id }: { id: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) return <Gamepad2 size={32} color="#8c98a6" />
  // Steam serves this thumbnail directly. Avoid invoking the image optimizer for every row.
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      loading="lazy"
      decoding="async"
      alt=""
      width={460}
      height={215}
      src={'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/' + Number(id) + '/header.jpg'}
      onError={() => setFailed(true)}
    />
  )
}
