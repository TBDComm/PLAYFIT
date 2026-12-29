import HubNav from '@/app/components/HubNav'
import hub from '@/app/discovery.module.css'
import s from './night.module.css'
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <main id="main-content" className={hub.home}>
      <HubNav tonight />
      <div className={hub.shell + ' ' + s.night}>{children}</div>
    </main>
  )
}
