import { useEffect, useMemo, useRef } from 'react'
import { LocateFixed } from 'lucide-react'
import L from 'leaflet'
import { MapContainer, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { format, type Road } from './data'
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
          className: feature?.properties.hot ? 'priority-route hot' : 'priority-route',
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
      const ordered = points.map(point => ({point, distance: center.distanceTo(point)}))
        .sort((a, b) => a.distance - b.distance).map(item => item.point)
      return { road, points: ordered, layer, events }
    }).sort((a, b) => a.road.length - b.road.length)
    const pins = new Map<PriorityRoad, L.Marker>()
    let previous: PriorityRoad | undefined
    highlight.current = active => {
      for (const { road, layer } of groups) {
        if (road !== active && road !== previous) continue
        const lit = road === active
        layer.setStyle({ weight: lit ? weight + 2 : weight })
        const pin = pins.get(road)
        pin?.getElement()?.classList.toggle('is-highlighted', lit)
        pin?.setZIndexOffset(lit ? 500 : 0)
      }
      previous = active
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
        let position: L.Point | undefined
        let anchor: L.Point | undefined
        for (const point of points) {
          const pixel = map.latLngToContainerPoint(point)
          if (!inside(pixel)) continue
          anchor ??= pixel
          if (fits(pixel)) { position = pixel; break }
        }
        if (!anchor) continue
        if (!position) {
          for (let radius = 24; !position && radius <= 120; radius += 12) {
            position = [0, 1, 2, 3, 4, 5, 6, 7].map(i => {
              const angle = i * Math.PI / 4
              return anchor.add([Math.cos(angle) * radius, Math.sin(angle) * radius])
            }).find(fits)
          }
          if (!position) continue
          L.polyline([map.containerPointToLatLng(anchor), map.containerPointToLatLng(position)],
            { className: 'priority-route', weight: 1, interactive: false }).addTo(markers)
        }
        used.push(position)
        const diameter = ranked.length > 5 ? 31 : 36
        const number = document.createElement('span')
        number.textContent = String(road.rank)
        const icon = L.divIcon({ html: number, className: 'priority-pin', iconSize: [diameter, diameter] })
        const label = document.createElement('div')
        const name = document.createElement('strong')
        name.textContent = road.name
        label.append(name, format(road.hotLength / 1000, 2) + ' km di zona rawan')
        // Leave room for zoom controls at the upper left of the map.
        const left = position.y < 255 ? 56 : 6
        const tooltipWidth = Math.min(218, size.x - left - 6)
        const x = Math.max(left + tooltipWidth / 2, Math.min(size.x - 6 - tooltipWidth / 2, position.x))
        label.style.maxWidth = tooltipWidth - 24 + 'px'
        const above = position.y > 106
        const pin = L.marker(map.containerPointToLatLng(position), { icon })
          .bindTooltip(label, { direction: above ? 'top' : 'bottom', offset: [x - position.x, above ? -17 : 17] })
          .on(events)
          .on('keydown', event => {
            if (event.originalEvent.key === 'Enter' || event.originalEvent.key === ' ') {
              L.DomEvent.stop(event.originalEvent)
              onSelect(road)
            }
          }).addTo(markers)
        pin.getElement()?.setAttribute('aria-label', 'Peringkat ' + road.rank + ' · ' + road.name)
        pins.set(road, pin)
      }
    }
    resetView.current = fit
    // The observer performs the initial fit as well as subsequent resizes.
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
  // SVG paths pick up theme colors and hover transitions directly from CSS.
  const renderer = useMemo(() => L.svg({ padding: 0.2 }), [])
  return <div className="priority-map">
    <MapContainer center={[5.55, 95.32]} zoom={13} minZoom={10} maxZoom={19}
      attributionControl={false} zoomSnap={0.1} scrollWheelZoom renderer={renderer}>
      <StreetBase roads={props.roads} context={props.context} showNames={false} />
      <Corridors {...props} />
    </MapContainer>
  </div>
}
