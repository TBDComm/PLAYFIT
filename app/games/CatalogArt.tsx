'use client'
import { useState } from 'react'
import Image from 'next/image'
import { Gamepad2 } from 'lucide-react'

export default function CatalogArt({ id }: { id: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) return <Gamepad2 size={32} color="#8c98a6" />
  return (
    <Image
      unoptimized
      fill
      loading="lazy"
      alt=""
      src={'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/' + Number(id) + '/header.jpg'}
      onError={() => setFailed(true)}
    />
  )
}
