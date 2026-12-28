export type Index = { count: number; chunks: number; date: string }
type Title = [number, string]
const norm = (s: string) => s.toLowerCase().replace(/[\s.:™®'’-]+/g, '')
let cachedIndex: Promise<Title[]> | undefined
export async function getIndex(index: Index) {
  if (!cachedIndex) {
    cachedIndex = Promise.all(
      Array.from({ length: index.chunks }, async (_, i) => {
        const res = await fetch('/steam-index/' + i + '.json?v=' + index.date)
        if (!res.ok) throw Error()
        return (await res.json()) as Title[]
      }),
    )
      .then((rows) => {
        const items = rows.flat()
        if (items.length !== index.count) throw Error()
        return items
      })
      .catch((e) => {
        cachedIndex = undefined
        throw e
      })
  }
  return cachedIndex
}

export function findTitles(list: Title[], q: string) {
  const key = norm(q)
  if (!key) return list
  const exact: Title[] = [],
    prefix: Title[] = [],
    other: Title[] = []
  for (const row of list) {
    const title = norm(row[1])
    if (String(row[0]) === key || title === key) exact.push(row)
    else if (title.startsWith(key)) prefix.push(row)
    else if (title.includes(key)) other.push(row)
  }
  return [...exact, ...prefix, ...other]
}
