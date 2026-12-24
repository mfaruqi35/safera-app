import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight, ArrowRight, ArrowLeft, ChevronDown, ChevronRight, MapPin,
  ChartNoAxesCombined, LayoutDashboard, Route as RouteIcon, ShieldCheck, TriangleAlert,
  Gauge, Building2, Smartphone, X, Play, CheckCircle2, CircleHelp, RotateCcw,
} from 'lucide-react'
import { format, request, type Comparison, type Corridor, type Road, type Summary } from './data'
import RoadMap from './RoadMap'
import './App.css'

const testing = window.location.pathname.replace(/\/$/, '') === '/uji-rute'
const figma = import.meta.env.VITE_FIGMA_URL

function Header() {
  return <header>
    <div className="wrap navbar">
      <a href="/" className="brand"><ShieldCheck size={34} strokeWidth={2.3} />SAFERA</a>
      <nav>
        <a href="/" aria-current={!testing ? 'page' : undefined}><LayoutDashboard />Dasbor K3</a>
        <a href="/uji-rute" aria-current={testing ? 'page' : undefined}><RouteIcon />Uji Rute</a>
      </nav>
      <a className="prototype" href={figma || '/api/demo/mitra'} target="_blank" rel="noreferrer">
        <Smartphone size={17} />{figma ? 'Prototipe Figma' : 'Mockup Mitra'}<ArrowUpRight size={15} />
      </a>
    </div>
  </header>
}

function Metrics({ data }: { data: Summary }) {
  const stats = [
    { icon: TriangleAlert, color: 'red', name: 'Ruas hotspot', value: format(data.hotspot_ways),
      note: format(data.hotspot_km, 1) + ' km · ' + format(data.total) + ' ruas dianalisis' },
    { icon: ChartNoAxesCombined, color: 'orange', name: 'Paparan di hotspot',
      value: format(data.hotspot_risk_pct, 1) + '%', note: format(data.hotspot_riderkm_pct, 1) + '% jarak tempuh pengemudi' },
    { icon: RouteIcon, color: 'teal', name: 'Penurunan paparan', value: '7,7–14%',
      note: 'Skenario rute SAFERA' },
    { icon: Gauge, color: 'blue', name: 'Penurunan indeks fatal',
      value: format(data.engineering_minus10_fatal_pct, 1) + '%', note: 'Skenario kecepatan −10 km/jam' },
  ]
  return <div className="metrics">{stats.map(({ icon: Icon, color, name, value, note }) =>
    <article key={name} className="panel metric">
      <div className="row"><h2>{name}</h2><div className={'symbol ' + color}><Icon size={20} /></div></div>
      <strong>{value}</strong><p>{note}</p>
    </article>)}</div>
}

function Monitoring({ data }: { data: Summary }) {
  const indicators = [
    ['Perjalanan dengan rute SAFERA', '0% sebelum penerapan', '≥ 70%'],
    ['Porsi jarak tempuh di hotspot', format(data.hotspot_riderkm_pct, 1) + '% (simulasi)', '≤ 25%'],
    ['Kecepatan rata-rata di koridor prioritas', 'Belum diukur', 'Turun ≥ 10 km/jam'],
    ['Pengemudi bekerja lebih dari 11 jam/hari', 'Belum diukur', '< 5%'],
    ['Laporan near-miss ditindaklanjuti dalam 14 hari', 'Belum diukur', '≥ 80%'],
    ['Kecelakaan yang melibatkan pengemudi daring', 'Belum diukur', 'Turun ≥ 15%'],
  ]
  return <section className="panel table-panel">
    <h2>Pemantauan pengendalian K3</h2>
    <table><thead><tr><th>Indikator</th><th>Kondisi awal</th><th>Target bulan ke-24</th></tr></thead>
      <tbody>{indicators.map(([name, baseline, target]) =>
        <tr key={name}><td>{name}</td><td>{baseline}</td><td>{target}</td></tr>)}</tbody>
    </table>
  </section>
}

function Districts({ data }: { data: Summary }) {
  return <section className="panel table-panel">
    <h2>Paparan per wilayah</h2>
    <table><thead><tr><th>Wilayah</th><th>Porsi jarak tempuh</th><th>Porsi paparan</th><th>Hotspot (km)</th></tr></thead>
      <tbody>{data.by_kecamatan.map(area =>
        <tr key={area.kec}><td>{area.kec}</td><td>{format(area.vk_pct, 2)}%</td>
          <td>{format(area.rk_pct, 2)}%</td><td>{format(area.hot_km, 2)}</td></tr>)}</tbody>
    </table>
  </section>
}

function Dashboard({ data, roads }: { data: Summary; roads: Road[] }) {
  const [role, setRole] = useState('Dishub')
  const [selected, setSelected] = useState<Corridor>()
  const list = useRef<HTMLDialogElement>(null)
  const mapPanel = useRef<HTMLElement>(null)
  const info = useRef<HTMLDialogElement>(null)

  function selectStreet(street: Corridor) {
    list.current?.close()
    setSelected(street)
    if (window.innerWidth <= 850) mapPanel.current?.scrollIntoView({ block: 'center' })
  }

  return <>
    <div className="row heading">
      <div>
        <h1>Dasbor K3</h1>
        <div className="context"><MapPin size={15} />Kota Banda Aceh<i />
          <button onClick={() => info.current?.showModal()}>Simulasi model <CircleHelp size={14} /></button>
        </div>
      </div>
      <label className="role"><Building2 size={17} />
        <select aria-label="Lihat sebagai" value={role} onChange={event => setRole(event.target.value)}>
          <option>Dishub</option><option>BPJS Ketenagakerjaan</option>
        </select><ChevronDown size={16} /></label>
    </div>
    <Metrics data={data} />
    {role === 'Dishub' ? <div className="main-grid">
      <section className="panel map-panel" ref={mapPanel}>
        <div className="row panel-title"><h2>Peta paparan risiko</h2>
          <span>{format(data.hotspot_len_pct, 1)}% jaringan di hotspot</span>
        </div>
        <RoadMap roads={roads} street={selected?.name} />
        {selected && <div className="selection row"><div><strong>{selected.name}</strong>
          <p>{format(selected.risk_km)} km-bahaya · {format(selected.hot_km, 2)} km hotspot</p></div>
          <button aria-label="Hapus pilihan koridor" onClick={() => setSelected(undefined)}><X size={18} /></button>
        </div>}
      </section>
      <section className="panel ranking">
        <h2>Prioritas koridor</h2><p>Paparan risiko dalam km-bahaya</p>
        <ol>{data.top_roads.slice(0, 5).map((road, index) =>
          <li key={road.name}>
            <button onClick={() => selectStreet(road)} aria-pressed={selected === road}>
              <span className="rank">{index + 1}</span>
              <span className="bar-area">
                <span className="row"><span>{road.name.replace('Jalan ', 'Jl. ')}</span><b>{format(road.risk_km)}</b></span>
                <span className="track"><span style={{width: 100 * road.risk_km / data.top_roads[0].risk_km + '%'}} /></span>
              </span>
            </button>
          </li>)}</ol>
        <button className="all" onClick={() => list.current?.showModal()}>Lihat semua koridor <ArrowRight size={16} /></button>
      </section>
    </div> : <Districts data={data} />}
    <Monitoring data={data} />
    <dialog ref={list} aria-label="Semua koridor prioritas">
      <div className="row"><h2>Prioritas inspeksi koridor</h2>
        <button aria-label="Tutup" onClick={() => list.current?.close()}><X /></button></div>
      <p>Pilih koridor untuk melihat lokasinya di peta.</p>
      {data.top_roads.map((road, index) => <button className="road-link" key={road.name} onClick={() => selectStreet(road)}>
        <span>{index + 1}. {road.name}</span><b>{format(road.risk_km)} km-bahaya</b><ChevronRight size={16} />
      </button>)}
    </dialog>
    <dialog ref={info} aria-label="Tentang simulasi">
      <div className="row"><h2>Simulasi Banda Aceh</h2>
        <button aria-label="Tutup" onClick={() => info.current?.close()}><X /></button></div>
      <p>Model SAFERA menggabungkan bahaya relatif ruas jalan (H) dengan simulasi 18.000 perjalanan. Hotspot menandai klaster risiko menurut analisis Getis-Ord Gi*.</p>
      <p>Satuan km-bahaya mengalikan jarak perjalanan dengan indeks bahaya ruas. Angka penurunan menunjukkan hasil skenario model. Dampak pada kecelakaan nyata masih perlu diukur saat uji lapangan.</p>
    </dialog>
  </>
}

function Results({ result }: { result: Comparison }) {
  const reduction = result.reductionPct
  return <>
    <div className="row"><h2>Perbandingan rute</h2><span className="ok"><CheckCircle2 size={15} /> API aktif</span></div>
    <table className="comparison">
      <thead><tr><th>Metrik</th><th>Tercepat</th><th>SAFERA</th></tr></thead>
      <tbody>{[
        ['Waktu (menit)', result.fastest.seconds / 60, result.alternative.seconds / 60],
        ['Jarak (km)', result.fastest.km, result.alternative.km],
        ['Hotspot (km)', result.fastest.hotKm, result.alternative.hotKm],
        ['Indeks paparan', result.fastest.risk, result.alternative.risk],
      ].map(([label, a, b], index) => <tr key={label}>
        <td>{label}</td><td>{format(Number(a), index === 3 ? 3 : 2)}</td>
        <td>{format(Number(b), index === 3 ? 3 : 2)}</td></tr>)}</tbody>
    </table>
    {(!result.fastest.complete || !result.alternative.complete) && <p>Data hotspot sebagian ruas belum tersedia.</p>}
    <div className="decision">
      <b>Rute bawaan · {result.selected === 'fastest' ? 'Tercepat' : 'SAFERA'}</b>
      <p>{reduction == null ? 'Persentase paparan tidak tersedia.' :
        'Paparan rute SAFERA ' + format(Math.abs(reduction), 1) + '% ' + (reduction >= 0 ? 'lebih rendah' : 'lebih tinggi') + '.'}
        {' '}Waktu tempuh SAFERA bertambah {format(result.delay)} detik ({format(result.extraPct, 2)}%). {result.reason}</p>
    </div>
  </>
}

function RouteTest({ roads }: { roads: Road[] }) {
  const [result, setResult] = useState<Comparison>()
  const [state, setState] = useState('idle')
  async function run() {
    setState('loading')
    setResult(undefined)
    try {
      setResult(await request<Comparison>('demo/routes', 'POST'))
      setState('done')
    } catch { setState('error') }
  }
  return <>
    <div className="heading">
      <h1>Uji rekomendasi rute</h1>
      <div className="context"><MapPin size={15} />Kota Banda Aceh<i />Simulasi model</div>
    </div>
    <div className="main-grid test">
      <section className="panel map-panel">
        <div className="panel-title"><h2>{result ? 'Peta dua rute' : 'Jaringan jalan Banda Aceh'}</h2></div>
        <RoadMap roads={roads} result={result} />
      </section>
      <section className="panel runner" aria-live="polite">
        {result ? <Results result={result} /> : <>
          <h2>Contoh perjalanan</h2>
          <p>Gunakan satu perjalanan dari penelitian SAFERA untuk membandingkan rute tercepat dengan alternatif yang memperhitungkan bahaya jalan.</p>
          <p>API menghitung waktu, jarak, dan indeks paparan untuk kedua rute. Batas tambahan waktu untuk pemilihan otomatis adalah 3%.</p>
        </>}
        {state === 'error' && <p role="alert">Perhitungan gagal. Periksa koneksi ke API dan coba lagi.</p>}
        <button className="primary" disabled={state === 'loading'} onClick={run}>
          {result ? <RotateCcw size={17} /> : <Play size={17} />}
          {state === 'loading' ? 'Menghitung rute…' : state === 'error' ? 'Coba lagi' : result ? 'Jalankan ulang' : 'Jalankan contoh dari paper'}
        </button>
        <small>Graf dua arah. Estimasi waktu mengikuti model penelitian.</small>
      </section>
    </div>
    <a className="back" href="/"><ArrowLeft size={16} /> Kembali ke dasbor</a>
  </>
}

let initialData: Promise<[Road[], Summary]> | undefined

export default function App() {
  const [data, setData] = useState<[Road[], Summary]>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    initialData ??= Promise.all([request<Road[]>('v1/roads'), request<Summary>('v1/dashboard/summary')])
    initialData.then(setData).catch(() => setFailed(true))
  }, [])
  return <>
    <Header />
    <main className="wrap">
      {failed ? <section className="panel message" role="alert">Data SAFERA gagal dimuat. Pastikan API sudah berjalan.
        <button className="primary" onClick={() => location.reload()}>Coba lagi</button></section>
        : !data ? <p className="message">Memuat jaringan jalan…</p>
        : testing ? <RouteTest roads={data[0]} /> : <Dashboard roads={data[0]} data={data[1]} />}
    </main>
  </>
}

