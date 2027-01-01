import { localized } from '@/app/tonight/poll/[id]/View'
export const runtime = 'edge'
const view = localized(true)
export default view.Page
export const metadata = view.metadata
