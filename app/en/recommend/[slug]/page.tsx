import { localized } from '@/app/recommend/[slug]/View'
export const dynamicParams = false
const view = localized(true)
export default view.Page
export const generateMetadata = view.generateMetadata
export const generateStaticParams = view.generateStaticParams
