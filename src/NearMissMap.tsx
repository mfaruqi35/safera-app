import { useEffect, useMemo, useRef } from 'react'
import L from 'leaflet'
import { Circle, CircleMarker, MapContainer, Marker, Tooltip, useMap, ZoomControl } from 'react-leaflet'
import { Crosshair } from 'lucide-react'
import type { Road } from './data'
import { r6, type inspectSite, type Site } from './nearMiss'
import { useNeon } from './useNeon'
import StreetBase from './StreetBase'

function centerView(map: L.Map, site: Site) {
  map.invalidateSize()
  map.fitBounds(L.latLng(site.center).toBounds(r6.radius * 2), {
    padding: [32, 65], maxZoom: 18, animate: false,
  })
}

function Focus({ site }: { site: Site }) {
  const map = useMap()
  useEffect(() => {
    const observer = new ResizeObserver(() => centerView(map, site))
    observer.observe(map.getContainer())
    return () => observer.disconnect()
  }, [map, site])
  return null
}

const inspectionIcon = L.divIcon({
  className: 'inspection-pin', iconSize: [132, 44], iconAnchor: [66, 60],
  html: '<span>Perlu inspeksi</span>',
})

export default function NearMissMap({ roads, context, result, onOpen }: {
  roads: Road[]
  context: Road[]
  result: ReturnType<typeof inspectSite>
  onOpen: () => void
}) {
  const { site, matches, flagged } = result
  const neon = useNeon()
  const map = useRef<L.Map>(null)
  const renderer = useMemo(() => L.canvas(), [])
  // Multiple trips on the same demo route share an incident point.
  const points = new Map(matches.map(item => [item.position.join(','), item.position]))
  return <div className="map roads-only incident-map">
    <MapContainer ref={map} center={site.center} zoom={17} minZoom={12} maxZoom={19} zoomSnap={0.25}
      zoomControl={false} renderer={renderer} aria-label="Peta lokasi near-miss">
      <ZoomControl zoomInTitle="Perbesar peta" zoomOutTitle="Perkecil peta" />
      <StreetBase roads={roads} context={context} showNames={false} />
      <Focus site={site} />
      <Circle center={site.center} radius={r6.radius} interactive={false}
        pathOptions={{ color: flagged ? (neon ? '#ff986b' : '#a94610') : (neon ? '#c1f86b' : '#00776c'), weight: 2, dashArray: '6 5', fillOpacity: .08 }}>
        <Tooltip permanent direction="bottom" offset={[0, 26]} className="incident-street">
          {site.name.replace(/^Jalan /, 'Jl. ')}
        </Tooltip>
      </Circle>
      {Array.from(points, ([id, position]) =>
        <CircleMarker key={id} center={position} radius={7} interactive={false}
          pathOptions={{ color: 'white', weight: 2, fillColor: '#204c91', fillOpacity: 1 }} />)}
      {flagged && <Marker position={site.center} icon={inspectionIcon} title={'Buka tindak lanjut di ' + site.name}
        eventHandlers={{
          click: onOpen,
          keydown: event => {
            if (event.originalEvent.key === 'Enter' || event.originalEvent.key === ' ') {
              L.DomEvent.stop(event.originalEvent)
              onOpen()
            }
          },
        }} />}
    </MapContainer>
    <button className="incident-center" aria-label="Pusatkan lokasi laporan" title="Pusatkan lokasi laporan"
      onClick={() => map.current && centerView(map.current, site)}><Crosshair size={19} /></button>
    <div className="legend"><span className="incident-dot">Titik laporan</span>
      <span className="incident-radius">Radius {r6.radius} m</span>
    </div>
  </div>
}
