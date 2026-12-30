import { useEffect, useMemo, useRef } from 'react'
import { LocateFixed } from 'lucide-react'
import L from 'leaflet'
import { MapContainer, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import type { Road } from './data'
import type { PriorityRoad } from './corridorSummary'
import StreetBase from './StreetBase'

type Props = {
  roads: Road[]
  context: Road[]
  ranked: PriorityRoad[]
  selected?: PriorityRoad
  hovered?: PriorityRoad
  onHover: (road?: PriorityRoad) => void
  onSelect: (road: PriorityRoad) => void
}

function Corridors({ roads, ranked, selected, hovered, onHover, onSelect }: Props) {
  const map = useMap()
  const resetView = useRef<() => void>(null)
  const highlight = useRef<(road?: PriorityRoad) => void>(null)
  useEffect(() => {
    const lines = L.featureGroup().addTo(map)
    const markers = L.layerGroup().addTo(map)
    const shown = selected ? [selected] : ranked
    const weight = selected ? 5 : ranked.length > 5 ? 3 : 4
    const groups = shown.map(road => {
      const layer = L.geoJSON(road.segments, {
        style: feature => ({
          color: feature?.properties.hot ? '#da5146' : '#007d73',
          opacity: 1, weight,
        }),
      }).addTo(lines)
      const events = {
        click: () => onSelect(road),
        mouseover: () => onHover(road),
        mouseout: () => onHover(undefined),
      }
      layer.on(events)
      // Sample long, straight segments too, so the label stays on the road.
      const points = road.segments.flatMap(segment => {
        const coords = segment.geometry.coordinates
        return coords.flatMap(([lon, lat], i) => {
          if (!i) return [L.latLng(lat, lon)]
          const [x, y] = coords[i - 1]
          return [L.latLng((lat + y) / 2, (lon + x) / 2), L.latLng(lat, lon)]
        })
      })
      const center = layer.getBounds().getCenter()
      points.sort((a, b) => center.distanceTo(a) - center.distanceTo(b))
      return { road, points, layer, events }
    }).sort((a, b) => a.road.length - b.road.length)
    const pins = new Map<PriorityRoad, L.Marker>()
    highlight.current = active => {
      for (const { road, layer } of groups) {
        const lit = road === active
        layer.setStyle({ weight: lit ? weight + 2 : weight })
        const pin = pins.get(road)
        pin?.getElement()?.classList.toggle('is-highlighted', lit)
        pin?.setZIndexOffset(lit ? 500 : 0)
      }
    }
    const bounds = lines.getBounds()
    if (!bounds.isValid()) {
      for (const road of roads) {
        for (const [lon, lat] of road.geometry.coordinates) bounds.extend([lat, lon])
      }
    }
    function fit() {
      map.invalidateSize()
      if (bounds.isValid()) map.fitBounds(bounds, { padding: [34, 32], maxZoom: 17.5, animate: false })
    }
    function labelRoads() {
      markers.clearLayers()
      pins.clear()
      const used: L.Point[] = []
      const size = map.getSize()
      for (const { road, points, events } of groups) {
        const inside = (p: L.Point) => p.x >= 18 && p.y >= 18 && p.x < size.x - 18 && p.y < size.y - 18
          && (p.x > 72 || p.y > 138)
        const fits = (p: L.Point) => inside(p) && used.every(other => p.distanceTo(other) > 39)
        const positions = points.map(p => map.latLngToContainerPoint(p))
        let position = positions.find(fits)
        if (!position) {
          const anchor = positions.find(inside)
          if (!anchor) continue
          for (let radius = 24; !position && radius <= 120; radius += 12) {
            position = [0, 1, 2, 3, 4, 5, 6, 7].map(i => {
              const angle = i * Math.PI / 4
              return anchor.add([Math.cos(angle) * radius, Math.sin(angle) * radius])
            }).find(fits)
          }
          if (!position) continue
          L.polyline([map.containerPointToLatLng(anchor), map.containerPointToLatLng(position)],
            { color: '#005e55', weight: 1, interactive: false }).addTo(markers)
        }
        used.push(position)
        const diameter = ranked.length > 5 ? 31 : 36
        const icon = L.divIcon({ html: String(road.rank), className: 'priority-pin', iconSize: [diameter, diameter] })
        const label = document.createElement('span')
        label.textContent = road.name
        const pin = L.marker(map.containerPointToLatLng(position), { icon })
          .bindTooltip(label, { direction: 'top', offset: [0, -16] })
          .on(events).addTo(markers)
        pin.getElement()?.setAttribute('aria-label', 'Peringkat ' + road.rank + ' · ' + road.name)
        pins.set(road, pin)
      }
    }
    resetView.current = fit
    fit()
    labelRoads()
    map.on('moveend', labelRoads)
    const observer = new ResizeObserver(fit)
    observer.observe(map.getContainer())
    return () => {
      highlight.current = null
      resetView.current = null
      observer.disconnect()
      map.off('moveend', labelRoads)
      markers.remove()
      lines.remove()
    }
  }, [map, ranked, selected, onHover, onSelect, roads])
  useEffect(() => {
    highlight.current?.(hovered)
  }, [hovered, ranked, selected])
  return <button className="priority-recenter" aria-label="Pusatkan peta" title="Pusatkan peta"
    onClick={() => resetView.current?.()}><LocateFixed size={18} /></button>
}

export default function PriorityMap(props: Props) {
  const renderer = useMemo(() => L.canvas({ tolerance: 4 }), [])
  return <div className="priority-map">
    <MapContainer center={[5.55, 95.32]} zoom={13} minZoom={10} maxZoom={19}
      attributionControl={false} zoomSnap={0.1} scrollWheelZoom renderer={renderer}>
      <StreetBase roads={props.roads} context={props.context} showNames={false} />
      <Corridors {...props} />
    </MapContainer>
  </div>
}
