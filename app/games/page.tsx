import { catalog } from '@/app/games/Catalog'
export const runtime = 'edge'
export const dynamic = 'force-dynamic'
const view = catalog(false)
export const generateMetadata = view.generateMetadata
export default view.Page
