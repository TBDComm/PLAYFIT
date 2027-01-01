// Shared by the public archive, sitemap and smoke tests. Page one has a single URL.
export const perPage = 72
export const pagesFor = (count: number) => Math.ceil(count / perPage)
export function catalogPath(page: number) {
  return page === 1 ? '/games' : '/games/page/' + page
}
export function pageWindow(page: number, count: number) {
  const start = Math.max(1, Math.min(page - 2, count - 4))
  return Array.from({ length: Math.min(5, count) }, (_, i) => start + i)
}
