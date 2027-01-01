import { pageMeta } from '@/lib/locale'
export const metadata = pageMeta(
  {
    title: 'Find Steam games to play with friends | Guildeline',
    description:
      'Pick multiplayer games by group size and time, compare Steam libraries and vote with friends. Find a party and read reviews from other players.',
    alternates: { canonical: '/' },
  },
  true,
)
export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
