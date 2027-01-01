import { localized } from '@/app/result/[id]/View'
export const runtime = 'edge'
const view = localized(true)
export default view.Page
export const generateMetadata = view.generateMetadata
