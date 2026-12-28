import { useEffect, useMemo, useState } from 'react'
import { Search, X } from 'lucide-react'
import { type Road, type Summary, format } from './data'
import { CorridorInfo } from './Dashboard'
import FollowUps from './FollowUps'
import { useFollowUps } from './useFollowUps'
import { RegionFilter } from './RegionFilter'
import { useRegion } from './useRegion'
import RoadMap, { type Mode } from './RoadMap'

const modes = [
  { id: 'risk', label: 'Konsentrasi risiko' },
  { id: 'hazard', label: 'Bahaya jalan' },
  { id: 'travel', label: 'Paparan pengemudi' },
  { id: 'hot', label: 'Zona rawan' },
] as const

const classes: Record<string,string> = {
  trunk:'Arteri utama', primary:'Primer', secondary:'Sekunder', tertiary:'Tersier',
  residential:'Permukiman', service:'Akses', living_street:'Lingkungan', unclassified:'Tanpa klasifikasi',
}

function roadClass(road: Road) {
  return road.properties.highway.replace('_link','')
}

function normalize(text: string) {
  return text.toLowerCase().replace(/^(jalan|jl)\.?\s+/, '').trim()
}

export default function Explorer({ roads, data }: {roads: Road[]; data: Summary}) {
  const region = useRegion(roads)
  const scoped = region.roads
  const params = new URLSearchParams(location.search)
  const initial = params.get('jalan')
  const initialMode = modes.find(item => item.id === params.get('mode'))?.id
  const [street, setStreet] = useState(scoped.some(r=>r.properties.name === initial) ? initial ?? '' : '')
  const [query, setQuery] = useState(street)
  const [category, setCategory] = useState('')
  const [mode, setMode] = useState<Mode>(initialMode ?? (street ? 'hot' : 'risk'))
  const [selected, setSelected] = useState<Road>()
  const filtered = useMemo(() => category ? scoped.filter(r => roadClass(r) === category) : scoped, [category,scoped])
  const names = useMemo(() => Array.from(new Set(filtered.flatMap(r => r.properties.name ? [r.properties.name] : []))).sort(), [filtered])
  const matches = query.trim() && query !== street ? names.filter(name => normalize(name).includes(normalize(query))).slice(0,6) : []
  const detail = selected?.properties
  const corridor = data.top_roads.find(r => r.name === (detail ? detail.name : street))
  const store = useFollowUps()

  useEffect(() => {
    const url = new URL(location.href)
    if (street) url.searchParams.set('jalan', street)
    else url.searchParams.delete('jalan')
    if (mode === (street ? 'hot' : 'risk')) url.searchParams.delete('mode')
    else url.searchParams.set('mode', mode)
    history.replaceState(null, '', url)
  }, [street, mode])

  function focus(name:string) {
    setStreet(name)
    setQuery(name)
    setSelected(undefined)
  }

  return <>
    <div className="tabs">
      {modes.map(item => <button key={item.id} aria-pressed={item.id === mode}
        onClick={() => { setMode(item.id); setSelected(undefined) }}>{item.label}</button>)}
    </div>
    <RegionFilter region={region} onChange={() => { setCategory(''); focus('') }} />
    <div className={corridor ? 'explorer with-corridor' : 'explorer'}>
      <section className="panel map-panel">
        <div className="filters">
          <div className="search">
            <Search size={17} />
            <input placeholder="Cari nama jalan" aria-label="Cari nama jalan" value={query}
              onChange={e => {
                if (street) focus('')
                setQuery(e.target.value)
              }}
              onKeyDown={e => {
                if (e.key === 'Enter' && matches.length) focus(matches[0])
                if (e.key === 'Escape') focus('')
              }} />
            {query && <button aria-label="Kosongkan pencarian" onClick={() => focus('')}><X size={17}/></button>}
            {query.trim() && query !== street && <div className="suggestions">
              {matches.map(name => <button key={name} onClick={() => focus(name)}>{name}</button>)}
              {!matches.length && <p>Jalan tidak ditemukan dalam pilihan kelas ini.</p>}
            </div>}
          </div>
          <select aria-label="Kelas jalan" value={category} onChange={e => { setCategory(e.target.value); focus('') }}>
            <option value="">Semua kelas jalan</option>
            {Object.entries(classes).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </div>
        <RoadMap context={roads} region={scoped} roads={filtered} mode={mode} street={street} onSelect={setSelected}/>
      </section>
      {(detail || corridor) && <section className="panel road-detail">
        {detail ? <div className="detail">
          <small>Ruas terpilih</small>
          <h2>{detail.name || 'Ruas tanpa nama'}</h2>
          <dl>
            <dt>Kelas jalan</dt><dd>{classes[detail.highway] ?? detail.highway}</dd>
            <dt>Panjang ruas</dt><dd>{format(detail.length,1)} m</dd>
            <dt>Indeks bahaya</dt><dd>{format(detail.H,3)} / 1</dd>
            <dt>Jarak pengemudi</dt><dd>{format(detail.veh_km,2)} km</dd>
            <dt>Intensitas risiko</dt><dd>{format(detail.risk,2)}</dd>
            <dt>Zona rawan</dt><dd>{detail.hot ? 'Ya' : 'Tidak'}</dd>
          </dl>
          {corridor && <p>Skor paparan koridor <strong>{format(corridor.risk_km)} km-bahaya</strong></p>}
          <button className="link" onClick={() => setSelected(undefined)}>Tutup detail</button>
        </div> : corridor && <CorridorInfo road={corridor} rank={data.top_roads.indexOf(corridor)+1} />}
        {corridor && <FollowUps key={corridor.name} corridor={corridor.name} store={store} />}
      </section>}
    </div>
  </>
}
