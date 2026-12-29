import type { LibraryGame } from './steam'

// Compare whole libraries. Only return intersecting titles, never individual
// owners, playtimes, or the contents of one person's private collection.
export function sharedLibrary(lists: LibraryGame[][]) {
  if (lists.length < 2) return []
  const [first, ...rest] = lists
  const others = rest.map(list => new Set(list.map(g => g.appid)))
  const unique = new Map(first.map(g => [g.appid, g.name]))
  return [...unique].filter(([id]) => others.every(set => set.has(id)))
    .map(([appid, name]) => ({ appid, name }))
    .sort((a,b) => a.name.localeCompare(b.name, 'ko'))
}

// At least two different owners must have each title. Never return owner IDs.
export function almostShared(lists: LibraryGame[][]) {
  if (lists.length < 3) return []
  const titles = new Map<number, {appid:number; name:string; count:number}>()
  for (const list of lists) {
    for (const [appid, name] of new Map(list.map(g=>[g.appid,g.name]))) {
      titles.set(appid,{appid,name,count:(titles.get(appid)?.count??0)+1})
    }
  }
  return Array.from(titles.values()).filter(g=>g.count===lists.length-1)
    .map(({appid,name})=>({appid,name})).sort((a,b)=>a.name.localeCompare(b.name,'ko'))
}
