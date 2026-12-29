export const runtime = 'edge'

import SettingsWrapper from './SettingsWrapper'

export const metadata = {title:'계정 설정 | Guildeline',robots:{index:false,follow:false},alternates:{canonical:null}}

export default function SettingsPage() {
  return <SettingsWrapper />
}
