import { latLng, type LatLngTuple } from 'leaflet'
import { activeRole } from './accounts'

export const r6 = { radius: 100, days: 30, minimum: 3 }
export const categories = ['Hampir tertabrak', 'Hampir terjatuh', 'Hampir bertabrakan', 'Jalan berlubang', 'Lampu jalan mati', 'Parkir di bahu jalan', 'Lainnya'] as const
export type Category = typeof categories[number]
export type RouteId = 'fastest' | 'alternative'
export type Site = {
  id: RouteId
  way: number
  name: string
  center: LatLngTuple
  samples: [LatLngTuple, LatLngTuple]
}

// Points along the two routes in the devkit. Only the incidents are fictional.
export const sites: Record<RouteId, Site> = {
  fastest: {
    id: 'fastest', way: 7314, name: 'Jalan Teungku Chik Ditiro',
    center: [5.55105, 95.32685],
    samples: [[5.551098, 95.326104], [5.551012, 95.32752]],
  },
  alternative: {
    id: 'alternative', way: 6805, name: 'Jalan Kemuning',
    center: [5.532357, 95.3273],
    samples: [[5.532341, 95.32661], [5.532371, 95.32801]],
  },
}

const key = 'safera.nearmiss.v1'
const day = 86_400_000
const sources = ['Contoh awal', 'Simulasi Dishub', 'Prototipe mitra'] as const
type Source = typeof sources[number]
type Report = {
  site: RouteId
  position: LatLngTuple
  time: number
  category: Category
  source: Source
}

export const reportTime = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
})

function examples(site: Site, now: number): Report[] {
  const midnight = Math.floor((now + 7 * 3600000) / day) * day - 7 * 3600000
  return site.samples.map((position, i) => ({
    site: site.id, position, source: 'Contoh awal', category: categories[i],
    time: midnight - [6, 17][i] * day + [510, 1035][i] * 60000,
  }))
}

export function inspectSite(site: Site, reports: Report[], now: number) {
  const center = latLng(site.center)
  const matches = reports.filter(report => report.time <= now && report.time >= now - r6.days * day
    && center.distanceTo(report.position) <= r6.radius)
    .sort((a, b) => b.time - a.time)
  return { site, matches, flagged: matches.length >= r6.minimum }
}

function read(now: number): Report[] {
  const raw = sessionStorage.getItem(key)
  if (raw === null) return Object.values(sites).flatMap(site => examples(site, now))
  const items = JSON.parse(raw)
  if (!Array.isArray(items) || !items.every(item => item && Object.hasOwn(sites, item.site)
    && categories.includes(item.category) && sources.includes(item.source)
    && Number.isFinite(item.time) && Array.isArray(item.position) && item.position.length === 2
    && item.position.every(Number.isFinite))) throw new Error('Data laporan tidak valid.')
  return items
}

export function loadReports() {
  const now = Date.now()
  try {
    return { now, reports: read(now), error: '' }
  } catch {
    return { now, reports: [], error: 'Laporan simulasi tidak dapat dibaca. Periksa penyimpanan tab ini.' }
  }
}

export function saveReport(site: Site, category: Category, source: Exclude<Source, 'Contoh awal'>) {
  if (source === 'Simulasi Dishub' && activeRole() !== 'Dishub') throw new Error('Pilih akun demo Dishub.')
  const { now, reports, error } = loadReports()
  if (error) throw new Error(error)
  const report: Report = { site: site.id, time: now, position: site.center, category, source }
  const updated = [report, ...reports]
  sessionStorage.setItem(key, JSON.stringify(updated))
  return inspectSite(site, updated, now)
}

export function resetReports(site: Site) {
  if (activeRole() !== 'Dishub') throw new Error('Pilih akun demo Dishub.')
  const { now, reports, error } = loadReports()
  if (error) throw new Error(error)
  const otherSites = reports.filter(item => item.site !== site.id)
  sessionStorage.setItem(key, JSON.stringify([...otherSites, ...examples(site, now)]))
}
