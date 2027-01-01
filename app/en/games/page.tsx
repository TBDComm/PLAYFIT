import { catalog } from '@/app/games/Catalog'
export const runtime = 'edge'
export const dynamic = 'force-dynamic'
const view = catalog(true)
export const generateMetadata = view.generateMetadata
export default view.Page
