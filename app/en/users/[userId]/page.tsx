import { localized } from '@/app/users/[userId]/View'
export const runtime = 'edge'
export const dynamic = 'force-dynamic'
const view = localized(true)
export default view.Page
export const generateMetadata = view.generateMetadata
