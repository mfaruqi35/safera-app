import { useMemo, useState } from 'react'
import { ArrowRight, Search, X } from 'lucide-react'
import { type Road, type Summary, format } from './data'
import { CorridorInfo } from './Dashboard'
import RoadMap, { type Mode } from './RoadMap'

const modes = [
  { id: 'risk', label: 'Konsentrasi risiko', hint: 'Warna pekat menunjukkan konsentrasi paparan tinggi. Ketuk area berwarna untuk melihat ruas dengan intensitas risiko tertinggi.' },
  { id: 'hazard', label: 'Bahaya jalan', hint: 'Ruas diurutkan menurut indeks bahaya (H) dari karakteristik jalan. Nilai mendekati 1 berarti bahaya relatif lebih tinggi.' },
  { id: 'travel', label: 'Paparan pengemudi', hint: 'Ruas diurutkan menurut total kilometer yang ditempuh pengemudi dalam 18.000 perjalanan simulasi.' },
  { id: 'hot', label: 'Zona rawan', hint: 'Garis merah menunjukkan ruas dalam klaster risiko tinggi yang diidentifikasi dengan Getis-Ord Gi*.' },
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
  const initial = new URLSearchParams(location.search).get('jalan')
  const [street, setStreet] = useState(roads.some(r=>r.properties.name === initial) ? initial ?? '' : '')
  const [query, setQuery] = useState(street)
  const [category, setCategory] = useState('')
  const [mode, setMode] = useState<Mode>(street ? 'hot' : 'risk')
  const [selected, setSelected] = useState<Road>()
  const filtered = useMemo(() => category ? roads.filter(r => roadClass(r) === category) : roads, [category,roads])
  const names = useMemo(() => Array.from(new Set(filtered.flatMap(r => r.properties.name ? [r.properties.name] : []))).sort(), [filtered])
  const matches = query.trim() && query !== street ? names.filter(name => normalize(name).includes(normalize(query))).slice(0,6) : []
  const active = modes.find(item => item.id === mode)!
  const corridor = data.top_roads.find(r => r.name === street)
  const detail = selected?.properties

  function focus(name:string) {
    setStreet(name)
    setQuery(name)
    setSelected(undefined)
    history.replaceState(null, '', name ? '?jalan=' + encodeURIComponent(name) : '/peta')
  }

  return <>
    <div className="tabs">
      {modes.map(item => <button key={item.id} aria-pressed={item.id === mode}
        onClick={() => { setMode(item.id); setSelected(undefined) }}>{item.label}</button>)}
    </div>
    <div className="main-grid explorer">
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
        <RoadMap roads={filtered} mode={mode} street={street} onSelect={setSelected}/>
      </section>
      <section className="panel guide">
        <h2>{active.label}</h2>
        <p>{street && mode === 'risk' ? 'Warna menunjukkan peringkat intensitas risiko tiap ruas jalan yang dipilih.' : active.hint}</p>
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
          <button className="link" onClick={() => setSelected(undefined)}>Tutup detail</button>
        </div> : corridor ? <CorridorInfo road={corridor} rank={data.top_roads.indexOf(corridor)+1} /> :
          <div className="detail">
            <h2>{street || 'Cara membaca peta'}</h2>
            <p>{street ? 'Pilih garis jalan untuk melihat data tiap ruas.' : 'Perbesar peta untuk melihat lebih banyak ruas. Pilih garis jalan untuk melihat rinciannya.'}</p>
            {mode !== 'hot' && <p>Persentase pada legenda menunjukkan peringkat ruas dalam kelas jalan yang ditampilkan. Merah menandai kelompok 10% teratas.</p>}
          </div>}
        <a className="link" href="/metodologi">Cara menghitung risiko <ArrowRight size={15} /></a>
      </section>
    </div>
  </>
}
