import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import { ImageOverlay, MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import { Crosshair, Maximize, Minimize } from 'lucide-react'
import 'leaflet/dist/leaflet.css'
import { format, type Comparison, type Road } from './data'
import { exposureMap } from './exposureMap'

const center: L.LatLngTuple = [5.551, 95.325]
export type Mode = 'risk' | 'hazard' | 'travel' | 'hot'
const colors = ['#5cabb0', '#efab31', '#e3443e']
const field = { risk: 'risk', hazard: 'H', travel: 'veh_km', hot: 'hot' } as const

function Heat({ roads }: { roads: Road[] }) {
  const map = useMapEvents({
    click: event => map.setView(event.latlng, 14.5),
  })
  const image = useMemo(() => exposureMap(roads), [roads])
  return <ImageOverlay url={image.url} bounds={image.bounds} />
}

type Props = {
  roads: Road[]
  local?: boolean
  street?: string
  mode?: Mode
  result?: Comparison
  onSelect?: (road: Road) => void
}

function Roads({ roads, mode = 'risk', street, onSelect, zoom }: Props & {zoom:number}) {
  const map = useMap()
  const all = Boolean(street) || zoom >= 15 || (mode === 'hot' && !roads.some(r => r.properties.hot))
  const width = street ? 4 : Math.max(0.85, Math.min(3.6, 1.1 + (zoom - 13.25) * 0.55))
  useEffect(() => {
    const key = field[mode]
    const chosen = street ? roads.filter(r => r.properties.name === street) : roads
    const ranked = [...roads].sort((a,b) => b.properties[key] - a.properties[key])
    const ranks = new Map(ranked.map((r,i) => [r.properties.way, i]))
    const topCount = Math.max(1, Math.round(roads.length * .1))
    const middleCount = Math.round(roads.length * .25)
    const group = L.featureGroup().addTo(map)
    for (const road of chosen) {
      const props = road.properties
      const rank = ranks.get(props.way)!
      const level = rank < topCount ? 2 : rank < middleCount ? 1 : 0
      if (!all && (mode === 'hot' ? !props.hot : level < 2)) continue
      const color = mode === 'hot' ? (props.hot ? colors[2] : '#637e95') : colors[level]
      const background = !street && (mode === 'hot' ? !props.hot : level === 0)
      const line = L.geoJSON(road, {
        style: { color, weight: background ? width * 0.55 : width, opacity: background ? 0.45 : 0.88 },
      }).addTo(group)
      line.on('click', event => {
        onSelect?.(road)
        const content = document.createElement('div')
        const title = document.createElement('strong')
        title.textContent = props.name || 'Ruas tanpa nama'
        content.append(title, document.createElement('br'), 'Indeks bahaya ' + format(props.H, 3),
          document.createElement('br'), props.hot ? 'Dalam zona rawan' : 'Di luar zona rawan')
        L.popup().setLatLng(event.latlng).setContent(content).openOn(map)
      })
    }
    return () => { map.closePopup(); group.remove() }
  }, [map, roads, mode, street, all, onSelect, width])
  return null
}

function ZoomListener({ change }: { change: (zoom:number) => void }) {
  const map = useMapEvents({ zoomend: () => change(map.getZoom()) })
  useEffect(() => { change(map.getZoom()) }, [map, change])
  return null
}

function Focus({ roads, street, result, local }: Props) {
  const map = useMap()
  useEffect(() => {
    const layer = L.featureGroup().addTo(map)
    map.closePopup()
    const focusBounds = L.latLngBounds([])
    if (street || local) {
      for (const road of roads) {
        if (street && road.properties.name !== street) continue
        for (const [lon,lat] of road.geometry.coordinates) focusBounds.extend([lat, lon])
      }
    }
    if (result) {
      const coords = (route: Comparison['fastest']) =>
        route.path.map(([lon, lat]): L.LatLngTuple => [lat, lon])
      L.polyline(coords(result.fastest), { color: '#343956', weight: 5, dashArray: '8 8' }).addTo(layer)
      const path = coords(result.alternative)
      L.polyline(path, { color: '#008878', weight: 5 }).addTo(layer)
      for (const index of [0, path.length - 1]) {
        const name = index === 0 ? 'Asal' : 'Tujuan'
        L.circleMarker(path[index], { radius: 7, color: 'white', fillOpacity: 1, fillColor: '#172742' })
          .bindTooltip(name, { permanent: true, direction: 'top', offset: [0, -6] }).addTo(layer)
      }
    }
    function fit() {
      map.invalidateSize()
      const bounds = focusBounds.isValid() ? focusBounds : layer.getBounds()
      if (bounds.isValid()) map.fitBounds(bounds, { padding: local && !street ? [22, 35] : [52, 55], maxZoom: 17, animate: false })
      else map.setView(center, map.getSize().x < 520 ? 12.5 : 13.25, { animate: false })
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(map.getContainer())
    return () => { observer.disconnect(); layer.remove() }
  }, [map, roads, result, street, local])
  return null
}


export default function RoadMap({ roads, mode = 'risk', street, result, onSelect, local }: Props) {
  const renderer = useMemo(() => L.canvas({ tolerance: 3 }), [])
  const [zoom,setZoom] = useState(13.25)
  const noHot = mode === 'hot' && !roads.some(r => r.properties.hot)
  const noTraffic = (mode === 'risk' || mode === 'travel') && !roads.some(r => r.properties[field[mode]] > 0)
  const showRoads = roads.length > 0 && !noTraffic
  const heat = showRoads && !result && !street && mode === 'risk' && zoom < 14
  const detailed = Boolean(street) || zoom >= 15
  const [expanded, setExpanded] = useState(false)
  const [reset, setReset] = useState(0)
  const container = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onFullscreen() { setExpanded(document.fullscreenElement === container.current) }
    document.addEventListener('fullscreenchange', onFullscreen)
    return () => document.removeEventListener('fullscreenchange', onFullscreen)
  }, [])

  return <div className="map" ref={container}>
    <MapContainer center={center} zoom={13.25} zoomSnap={0.25} renderer={renderer} minZoom={11} maxZoom={18}
      scrollWheelZoom={Boolean(onSelect)} maxBounds={[[5.40, 95.15], [5.70, 95.50]]}>
      <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' />

      <ZoomListener change={setZoom} />
      {heat ? <Heat roads={roads} /> :
        (showRoads || result) && <Roads roads={roads} street={street} mode={result ? 'hot' : mode}
          zoom={result ? 13 : zoom} onSelect={onSelect} />}
      <Focus key={reset} local={local} roads={roads} street={street} result={result} />
    </MapContainer>
    <div className="map-tools">
      <button title="Pusatkan peta" onClick={() => setReset(reset + 1)}><Crosshair size={17} /></button>
      {document.fullscreenEnabled && <button title={expanded ? 'Perkecil peta' : 'Layar penuh'}
        onClick={() => expanded ? document.exitFullscreen() : container.current?.requestFullscreen()}>
        {expanded ? <Minimize size={17} /> : <Maximize size={17} />}
      </button>}
    </div>
    {!result && (!roads.length || noTraffic || (noHot && !street)) &&
      <div className="map-note" role="status">{!roads.length
        ? 'Tidak ada ruas yang cocok dengan filter.' : noTraffic
          ? 'Tidak ada nilai positif untuk indikator ini.' : 'Tidak ada ruas zona rawan dalam pilihan ini.'}</div>}
    {(showRoads || result) && <div className="legend">
      {result && <><span className="fast">Tercepat</span><span className="safe">SAFERA</span></>}
      {heat ? <>Rendah <i className="gradient" /> Tinggi</> :
        mode === 'hot' || result ? <>
          {(!noHot || result) && <span className="hot">Zona rawan</span>}
          {(detailed || noHot) && !result && <span className="outside">Di luar zona</span>}
        </> : detailed ? <>
          <span className="low">75% terbawah</span><span className="high">15% berikutnya</span><span className="hot">10% teratas</span>
        </> : <span className="hot">10% ruas teratas</span>}
    </div>}
  </div>
}
