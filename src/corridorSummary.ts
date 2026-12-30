import type { Road, Summary } from './data'

export type PriorityRoad = {
  name: string
  length: number
  hotLength: number
  risk: number
  share: number | null
  rank: number
  segments: Road[]
}

// Unnamed roads still contribute to the denominator for the whole area.
export function corridorSummary(roads: Road[], study?: Summary) {
  const byName = new Map<string, PriorityRoad>()
  let hot = 0, length = 0, hotLength = 0, risk = 0, hotRisk = 0, travel = 0, hotTravel = 0
  for (const segment of roads) {
    const p = segment.properties
    length += p.length
    risk += p.risk_km
    travel += p.veh_km
    if (p.hot) {
      hot++
      hotLength += p.length
      hotRisk += p.risk_km
      hotTravel += p.veh_km
    }
    const name = p.name?.trim()
    if (!name) continue
    let road = byName.get(name)
    if (!road) {
      road = { name, length: 0, hotLength: 0, risk: 0, share: null, rank: 0, segments: [] }
      byName.set(name, road)
    }
    road.segments.push(segment)
    road.risk += p.risk_km
    road.length += p.length
    if (p.hot) road.hotLength += p.length
  }
  // Keep the published order and rounding, then rank the remaining named roads.
  const published = new Map(study?.top_roads.map((road, i) => [road.name, { ...road, index: i }]))
  const order = (road: PriorityRoad) => published.get(road.name)?.index ?? published.size
  const ranked = [...byName.values()].sort((a, b) => order(a) - order(b)
    || b.risk - a.risk || a.name.localeCompare(b.name, 'id'))
  ranked.forEach((road, i) => {
    road.rank = i + 1
    road.share = published.get(road.name)?.pct ?? (risk ? 100 * road.risk / risk : null)
  })
  return {
    ranked, byName, hot, km: hotLength / 1000,
    lengthPct: length ? 100 * hotLength / length : null,
    riskPct: risk ? 100 * hotRisk / risk : null,
    travelPct: travel ? 100 * hotTravel / travel : null,
  }
}
