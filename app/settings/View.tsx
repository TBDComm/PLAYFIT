import SettingsWrapper from './SettingsWrapper'

import { pageMeta } from '@/lib/locale'

export function localized(en: boolean) {
  const metadata = {
    title: en ? 'Account settings | Guildeline' : '계정 설정 | Guildeline',
    robots: { index: false, follow: false },
    alternates: { canonical: null },
  }

  function Page() {
    return <SettingsWrapper />
  }

  return { Page, metadata: pageMeta(metadata, en) }
}
