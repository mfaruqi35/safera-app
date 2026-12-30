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

function line(road: Road) {
  return road.geometry.coordinates.map(([lon, lat]): L.LatLngTuple => [lat, lon])
}

// Batch non-interactive streets by class so Leaflet only redraws a few paths.
function Network({ roads, muted }: { roads: Road[]; muted: boolean }) {
  const map = useMap()
  useEffect(() => {
    const network = L.layerGroup().addTo(map)
    const groups: L.LatLngTuple[][][] = [[], [], [], []]
    for (const road of roads) groups[priority(road)].push(line(road))
    const lines = groups.map((paths, i) => L.polyline(paths, {
      pane: 'tilePane', interactive: false,
      color: muted ? '#e0e7eb' : ['#dce4e8', '#cbd7de', '#aabec9', '#96afbd'][i],
      opacity: 1, smoothFactor: 0.65,
    }).addTo(network))
    if (muted) lines.forEach(path => path.bringToBack())
    function sizeLines() {
      const scale = Math.min(2.8, Math.max(0.65, Math.pow(1.3, map.getZoom() - 13)))
      lines.forEach((path, i) => path.setStyle({ weight: [0.65, 0.85, 1.5, 2.15][i] * scale }))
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
