import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { MapContainer, TileLayer, useMap } from 'react-leaflet'
import { Crosshair, Layers, Maximize, Minimize } from 'lucide-react'
import 'leaflet/dist/leaflet.css'
import { format, type Comparison, type Road } from './data'

const center: L.LatLngTuple = [5.553, 95.327]
const hotColor = '#ef4942'
const highColor = '#f3a128'
const selectedColor = '#2563eb'

function Roads({ roads, mode }: { roads: Road[]; mode: string }) {
  const map = useMap()
  useEffect(() => {
    const layer = L.geoJSON(roads, {
      style: feature => {
        const props = feature!.properties
        const hot = props.hot && mode !== 'high'
        const high = props.highRisk && mode !== 'hot'
        if (hot || high) {
          return { color: hot ? hotColor : highColor, weight: hot ? 3.2 : 2.6, opacity: 0.91 }
        }
        const main = ['primary', 'secondary', 'tertiary', 'trunk'].includes(props.highway)
        return { color: main ? '#acb9c5' : '#c7d1d6', weight: main ? 1.8 : 0.8, opacity: 0.46 }
      },
    }).addTo(map)
    layer.on('click', event => {
      const props: Road['properties'] = event.layer.feature.properties
      const content = document.createElement('div')
      const title = document.createElement('strong')
      title.textContent = props.name || 'Ruas tanpa nama'
      content.append(title, document.createElement('br'), props.highway + ' · H ' + format(props.H, 3),
        document.createElement('br'), props.hot ? 'Termasuk hotspot' : 'Di luar klaster hotspot')
      L.popup().setLatLng(event.latlng).setContent(content).openOn(map)
    })
    return () => { map.closePopup(); layer.remove() }
  }, [map, roads, mode])
  return null
}

function Focus({ roads, street, result }: { roads: Road[]; street?: string; result?: Comparison }) {
  const map = useMap()
  useEffect(() => {
    const layer = L.featureGroup().addTo(map)
    map.closePopup()
    if (street) {
      L.geoJSON(roads.filter(road => road.properties.name === street), {
        style: { color: selectedColor, weight: 5, interactive: false },
      }).addTo(layer)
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
      const bounds = layer.getBounds()
      if (bounds.isValid()) map.fitBounds(bounds, { padding: [52, 55], maxZoom: 16, animate: false })
      else map.setView(center, map.getSize().x < 520 ? 12 : 13, { animate: false })
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(map.getContainer())
    return () => { observer.disconnect(); layer.remove() }
  }, [map, roads, result, street])
  return null
}

export default function RoadMap({ roads, street, result }: {
  roads: Road[]; street?: string; result?: Comparison
}) {
  const [mode, setMode] = useState('all')
  const [expanded, setExpanded] = useState(false)
  const [reset, setReset] = useState(0)
  const container = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onFullscreen() { setExpanded(document.fullscreenElement === container.current) }
    document.addEventListener('fullscreenchange', onFullscreen)
    return () => document.removeEventListener('fullscreenchange', onFullscreen)
  }, [])

  return <div className="map" ref={container}>
    <MapContainer center={center} zoom={13} preferCanvas minZoom={11} maxZoom={18}
      scrollWheelZoom={false} maxBounds={[[5.40, 95.15], [5.70, 95.50]]}>
      <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' />
      <Roads roads={roads} mode={result ? 'hot' : mode} />
      <Focus key={reset} roads={roads} street={street} result={result} />
    </MapContainer>
    <div className="map-tools">
      {!result && <label><Layers size={16} />
        <select aria-label="Lapisan peta" value={mode} onChange={event => setMode(event.target.value)}>
          <option value="all">Semua layer</option>
          <option value="hot">Hotspot</option>
          <option value="high">Risiko tinggi</option>
        </select></label>}
      <button title="Pusatkan peta" onClick={() => setReset(reset + 1)}><Crosshair size={17} /></button>
      {document.fullscreenEnabled && <button title={expanded ? 'Perkecil peta' : 'Layar penuh'}
        onClick={() => expanded ? document.exitFullscreen() : container.current?.requestFullscreen()}>
        {expanded ? <Minimize size={17} /> : <Maximize size={17} />}
      </button>}
    </div>
    <div className="legend">
      {result && <><span className="fast">Tercepat</span><span className="safe">SAFERA</span></>}
      {(result || mode !== 'high') && <span className="hot">Hotspot</span>}
      {!result && mode !== 'hot' && <span className="high">10% risiko tertinggi</span>}
      {street && <span className="focused">Koridor dipilih</span>}
    </div>
  </div>
}

