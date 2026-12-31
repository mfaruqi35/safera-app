import type {} from 'leaflet'

export type Road = GeoJSON.Feature<GeoJSON.LineString, {
  name: string | null
  highway: string
  hot: number
  H: number
  way: number
  length: number
  risk: number
  risk_km: number
  veh_km: number
  highRisk: boolean
}>

export type Corridor = { name: string; hot_km: number; risk_km: number; pct: number }

export type Summary = {
  total: number
  hotspot_ways: number
  hotspot_km: number
  hotspot_len_pct: number
  hotspot_risk_pct: number
  hotspot_riderkm_pct: number
  engineering_minus10_fatal_pct: number
  engineering_minus10_injury_pct: number
  admin_minus5pct_fatal: number
  lambda: { lam: string; dt_pct: number; dt_s: number; dr_pct: number }[]
  top_roads: Corridor[]
  by_kecamatan: { kec: string; km: number; vk_pct: number; rk_pct: number; hot_km: number }[]
}

export type Route = {
  path: [number, number][]
  km: number
  seconds: number
  hotKm: number
  risk: number
  complete: boolean
}

export type Comparison = {
  fastest: Route
  alternative: Route
  selected: 'fastest' | 'alternative'
  delay: number
  extraPct: number
  reductionPct: number | null
  reason: string
}

export function format(value: number, digits = 0) {
  return value.toLocaleString('id-ID', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

// The API may be asleep when the static login page opens.
let warming: Promise<void> | undefined
export function warmApi() {
  warming ??= fetch('/api/v1/dashboard/summary', { signal: AbortSignal.timeout(60000) })
    .then(() => undefined)
    .catch(() => undefined)
}

export async function request<T>(path: string, method = 'GET'): Promise<T> {
  const signal = AbortSignal.timeout(90000)
  const send = () => fetch('/api/' + path, { method, signal })
  let response = await send()
  // The demo POST only calculates a route. Never replay a write.
  const safeToRepeat = method === 'GET' || (method === 'POST' && path === 'demo/routes')
  if (safeToRepeat && [502, 503, 504].includes(response.status)) {
    await new Promise(resolve => setTimeout(resolve, 2000))
    response = await send()
  }
  if (!response.ok) throw new Error('Gagal memuat data')
  return response.json()
}
