import { localized } from '@/app/genre/[slug]/View'
export const runtime = 'edge'
export const dynamicParams = true
export const dynamic = 'force-dynamic'
const view = localized(false)
export default view.Page
export const generateMetadata = view.generateMetadata
