import { useEffect, useMemo } from 'react'
import L from 'leaflet'
import { useMap } from 'react-leaflet'
import type { Road } from './data'

function priority(road: Road) {
  const type = road.properties.highway.replace('_link', '')
  if (type === 'trunk' || type === 'primary') return 3
  if (type === 'secondary' || type === 'tertiary') return 2
  return type === 'residential' || type === 'unclassified' ? 1 : 0
}

// Project the basemap once. Leaflet positions the SVG, so zooming a corridor
// never has to recalculate coordinates for the entire road network.
function Network({ roads, muted }: { roads: Road[]; muted: boolean }) {
  const map = useMap()
  useEffect(() => {
    if (!roads.length) return
    const bounds = L.latLngBounds([])
    for (const road of roads) {
      for (const [lon, lat] of road.geometry.coordinates) bounds.extend([lat, lon])
    }
    const extent = bounds.pad(.01)
    const origin = map.project(extent.getNorthWest(), 19)
    const size = map.project(extent.getSouthEast(), 19).subtract(origin)
    const groups: string[][] = [[], [], [], []]
    for (const road of roads) {
      const points = road.geometry.coordinates.map(([lon, lat]) => {
        const pixel = map.project([lat, lon], 19)
        return Math.round(pixel.x - origin.x) + ',' + Math.round(pixel.y - origin.y)
      })
      groups[priority(road)].push('M' + points.join(' '))
    }
    const ns = 'http://www.w3.org/2000/svg'
    const svg = document.createElementNS(ns, 'svg')
    svg.setAttribute('viewBox', '0 0 ' + Math.max(size.x, 1) + ' ' + Math.max(size.y, 1))
    svg.setAttribute('preserveAspectRatio', 'none')
    svg.setAttribute('fill', 'none')
    svg.setAttribute('stroke-linecap', 'round')
    svg.setAttribute('stroke-linejoin', 'round')
    const paths = groups.map((lines, i) => {
      const path = document.createElementNS(ns, 'path')
      path.setAttribute('d', lines.join(''))
      path.setAttribute('vector-effect', 'non-scaling-stroke')
      path.classList.add(muted ? 'street-muted' : 'street-level-' + i)
      svg.appendChild(path)
      return path
    })
    const network = L.svgOverlay(svg, extent, { pane: 'tilePane', zIndex: muted ? 0 : 1 }).addTo(map)
    function sizeLines() {
      const scale = Math.min(2.8, Math.max(0.65, Math.pow(1.3, map.getZoom() - 13)))
      paths.forEach((path, i) => path.setAttribute('stroke-width', String([0.65, 0.85, 1.5, 2.15][i] * scale)))
    }
    sizeLines()
    map.on('zoomend', sizeLines)
    return () => {
      map.off('zoomend', sizeLines)
      network.remove()
    }
  }, [map, roads, muted])
  return null
}

function StreetNames({ roads, street }: { roads: Road[]; street?: string }) {
  const map = useMap()
  const candidates = useMemo(() => roads
    .filter(r => r.properties.name && !r.properties.highway.endsWith('_link'))
    .sort((a, b) => Number(b.properties.name === street) - Number(a.properties.name === street)
      || priority(b) - priority(a) || b.properties.length - a.properties.length), [roads, street])

  useEffect(() => {
    const labels = L.layerGroup().addTo(map)
    function draw() {
      labels.clearLayers()
      const size = map.getSize()
      const used = new Set<string>()
      const occupied: L.Bounds[] = []
      const limit = Math.max(3, Math.min(20, Math.round(size.x * size.y / 39000)))
      const view = map.getBounds()
      for (const road of candidates) {
        if (used.size >= limit) break
        const name = road.properties.name!
        if (used.has(name)) continue
        if (map.getZoom() < 15 && priority(road) < 2 && name !== street) break
        const coords = road.geometry.coordinates
        const [lon, lat] = coords[Math.floor(coords.length / 2)]
        if (!view.contains([lat, lon])) continue
        const pos = map.latLngToContainerPoint([lat, lon])
        const text = name.replace(/^Jalan /i, 'Jl. ')
        const half = text.length * 3.35 + 12
        const y = pos.y - 12
        if (pos.x < half || pos.x > size.x - half || y < 65 || y > size.y - 78) continue
        const box = L.bounds([pos.x - half, y - 24], [pos.x + half, y + 24])
        if (occupied.some(other => other.intersects(box))) continue
        const label = document.createElement('span')
        label.textContent = text
        const icon = L.divIcon({ className: 'street-name', html: label, iconSize: [0, 0] })
        L.marker([lat, lon], { icon, interactive: false, keyboard: false }).addTo(labels)
        used.add(name)
        occupied.push(box)
      }
    }
    draw()
    map.on('moveend resize', draw)
    return () => {
      map.off('moveend resize', draw)
      labels.remove()
    }
  }, [map, candidates, street])
  return null
}

export default function StreetBase({ roads, context, street, showNames = true }: {
  roads: Road[]; context?: Road[]; street?: string; showNames?: boolean
}) {
  const map = useMap()
  useEffect(() => {
    const credit = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    map.attributionControl?.addAttribution(credit)
    return () => { map.attributionControl?.removeAttribution(credit) }
  }, [map])
  return <>
    {context && context !== roads && <Network roads={context} muted />}
    <Network roads={roads} muted={false} />
    {showNames && <StreetNames roads={roads} street={street} />}
  </>
}
