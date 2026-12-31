import DiscoverLinks from '../components/DiscoverLinks'
import type { Metadata } from 'next'
import Link from 'next/link'
import { UsersRound, ChevronRight } from 'lucide-react'
import Picker from './Picker'
import s from './night.module.css'
const title = '오늘 뭐 하지? 인원별 스팀 멀티게임 추천과 친구 투표 | Guildeline'
const description =
  'Steam 멀티플레이 목록 전체에서 모임 인원과 시간, 협동·대결, 무료 조건에 맞는 게임을 무작위로 추천받으세요. Steam 게임을 직접 추가해 로그인 없이 무작위 뽑기와 24시간 친구 투표를 할 수 있습니다.'
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/tonight' },
  openGraph: { title, description, url: '/tonight', images: ['/hub-art/camp.png'] },
  twitter: { card: 'summary_large_image', title, description, images: ['/hub-art/camp.png'] },
}
export default function Tonight() {
  return (
    <>
      <div className={s.intro}>
        <div>
          <h1>
            오늘 <em>뭐 하지?</em>
          </h1>
          <p>Steam 멀티게임 전체에서 우리 모임에 맞는 게임을 무작위로 뽑아 보세요.</p>
        </div>
        <Link href="/squad">
          <UsersRound size={17} />
          같이 가진 게임 찾기
          <ChevronRight size={16} />
        </Link>
      </div>
      <Picker />
      <section className={s.read}>
        <h2>우리 인원에 맞는 게임 고르기</h2>
        <div>
          <Link href="/blog/two-player-puzzles">
            <b>2인 · 협동 퍼즐</b>같은 화면을 볼 때와 목소리만 들을 때
          </Link>
          <Link href="/blog/four-player-coop">
            <b>4인 · 한 시간</b>넷이서 가볍게 끝낼 수 있는 목표 정하기
          </Link>
          <Link href="/blog/free-party-games">
            <b>5인 이상 · 무료</b>홀수 인원이나 마이크 없는 친구도 함께하기
          </Link>
        </div>
      </section>
      <DiscoverLinks/>
    </>
  )
}
