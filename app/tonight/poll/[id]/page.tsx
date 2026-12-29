import type { Metadata } from 'next'
import Ballot from './Ballot'
import { isRoom } from '@/lib/community'
import { notFound } from 'next/navigation'
export const runtime = 'edge'
const title = '우리 오늘 뭐 하지? 게임 투표 | Guildeline'
const description =
  '친구들이 고른 게임에 한 표를 보내 주세요. 한 브라우저에서 한 표씩, 마감 전까지 바꿀 수 있어요.'
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: null },
  robots: { index: false, follow: false },
  openGraph: { title, description, images: ['/hub-art/camp.png'] },
  twitter: { title, description, images: ['/hub-art/camp.png'] },
}
export default async function Poll({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isRoom(id)) notFound()
  return <Ballot key={id} id={id} />
}
