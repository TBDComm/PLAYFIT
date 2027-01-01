import { pageMeta } from '@/lib/locale'

export function localized(en: boolean) {
  const metadata = {
    title: en ? 'Change password | Guildeline' : '비밀번호 변경 | Guildeline',
    robots: { index: false, follow: false },
    alternates: { canonical: null },
  }
  function Page({ children }: { children: React.ReactNode }) {
    return children
  }

  return { Page, metadata: pageMeta(metadata, en) }
}
