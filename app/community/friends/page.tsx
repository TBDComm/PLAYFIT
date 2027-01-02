import { localized } from '@/app/community/board/View'
export const runtime = 'edge'
export const dynamic = 'force-dynamic'
const view = localized(false, true)
export default view.Page
export const generateMetadata = view.generateMetadata
