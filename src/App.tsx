import { useEffect, useState } from 'react'
import {
  ArrowUpRight, BookOpen, Building2, ChevronDown, ClipboardCheck, FlaskConical,
  LayoutDashboard, ListOrdered, Map, MapPin, Menu, Route, ShieldCheck, Smartphone, X,
} from 'lucide-react'
import { request, type Road, type Summary } from './data'
import { Overview, Monitoring, Corridors } from './Dashboard'
import { Method, Scenarios } from './Research'
import Explorer from './Explorer'
import RouteTest from './RouteTest'
import './App.css'

const sections = [
  { path: '/', icon: LayoutDashboard, label: 'Ringkasan', title: 'Ringkasan keselamatan jalan',
    subtitle: 'Pilih topik dan wilayah untuk melihat hasil simulasi 18.000 perjalanan ojol.' },
  { path: '/peta', icon: Map, label: 'Peta Risiko', title: 'Peta risiko',
    subtitle: 'Pilih satu tampilan peta atau cari jalan untuk memeriksa ruas tertentu.' },
  { path: '/koridor', icon: ListOrdered, label: 'Prioritas Koridor', title: 'Prioritas koridor',
    subtitle: '15 koridor dengan paparan risiko terbesar dalam simulasi. Pilih satu untuk melihat rinciannya.' },
  { path: '/simulasi', icon: FlaskConical, label: 'Simulasi Dampak', title: 'Simulasi dampak',
    subtitle: 'Bandingkan hasil skenario penelitian untuk pemilihan rute dan pengendalian kecepatan.' },
  { path: '/pemantauan', icon: ClipboardCheck, label: 'Pemantauan K3', title: 'Pemantauan K3',
    subtitle: 'Target keselamatan dan kesehatan kerja yang diusulkan untuk 24 bulan penerapan SAFERA.' },
  { path: '/uji-rute', icon: Route, label: 'Uji SAFERA API', title: 'Uji rekomendasi rute',
    subtitle: 'Lihat cara SAFERA API menilai dua pilihan rute untuk satu perjalanan.' },
  { path: '/metodologi', icon: BookOpen, label: 'Metodologi', title: 'Metodologi',
    subtitle: 'Cara membaca peta, indikator, dan hasil simulasi di dasbor SAFERA.' },
]
const current = sections.find(item => item.path === location.pathname.replace(/\/$/, '')) ?? sections[0]
const figma = import.meta.env.VITE_FIGMA_URL
const needsMap = ['/', '/peta', '/uji-rute'].includes(current.path)

function Navigation({ onClose }: { onClose: () => void }) {
  function items(start: number, end?: number) {
    return sections.slice(start, end).map(({ path, icon: Icon, label }) =>
      <a key={path} href={path} aria-current={current.path === path ? 'page' : undefined}>
        <Icon size={19} />{label}
      </a>)
  }
  return <aside>
    <div className="brand"><ShieldCheck size={33} strokeWidth={2.4} />SAFERA
      <button className="mobile" aria-label="Tutup menu" onClick={onClose}><X /></button>
    </div>
    <nav>
      <h2>Dasbor K3</h2>{items(0, 5)}
      <h2>Alat & referensi</h2>{items(5)}
      <a href={figma || '/api/demo/mitra'} target="_blank" rel="noreferrer">
        <Smartphone size={19} />{figma ? 'Prototipe Figma' : 'Mockup Mitra'}<ArrowUpRight size={15} />
      </a>
    </nav>
  </aside>
}

function Page({ roads, data, bpjs }: { roads: Road[]; data: Summary; bpjs: boolean }) {
  switch (current.path) {
    case '/peta': return <Explorer roads={roads} data={data} />
    case '/koridor': return <Corridors data={data} />
    case '/pemantauan': return <Monitoring data={data} />
    case '/simulasi': return <Scenarios data={data} />
    case '/uji-rute': return <RouteTest roads={roads} />
    case '/metodologi': return <Method />
    default: return <Overview key={bpjs ? 'BPJS' : 'Dishub'} data={data} roads={roads} bpjs={bpjs} />
  }
}

let initialData: Promise<[Road[], Summary]> | undefined

export default function App() {
  const [data, setData] = useState<[Road[], Summary]>()
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState(false)
  const [role, setRole] = useState(() => sessionStorage.getItem('safera-view') || 'Dishub')

  useEffect(() => {
    document.title = 'SAFERA · ' + current.title
    initialData ??= Promise.all([
      needsMap ? request<Road[]>('v1/roads') : Promise.resolve([]),
      request<Summary>('v1/dashboard/summary'),
    ])
    initialData.then(setData).catch(() => setFailed(true))
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [])

  return <div className={open ? 'shell open' : 'shell'}>
    {open && <button className="scrim" aria-label="Tutup navigasi" onClick={() => setOpen(false)} />}
    <Navigation onClose={() => setOpen(false)} />
    <header>
      <button className="mobile" aria-label="Buka menu" aria-expanded={open} onClick={() => setOpen(true)}><Menu /></button>
      <strong className="mobile">SAFERA</strong>
      <div className="city"><MapPin size={17} />Banda Aceh dan sekitarnya</div>
      <a className="model" href="/metodologi">Data simulasi</a>
      <label className="role"><Building2 size={18} />
        <select aria-label="Tampilan ringkasan" value={role} onChange={event => {
          sessionStorage.setItem('safera-view', event.target.value)
          setRole(event.target.value)
          if (current.path !== '/') location.assign('/')
          else history.replaceState(null, '', '/')
        }}>
          <option>Dishub</option><option value="BPJS">BPJS Ketenagakerjaan</option>
        </select><ChevronDown size={15} />
      </label>
    </header>
    <main>
      <div className="heading">
        <small className="mobile">Banda Aceh dan sekitarnya · Data simulasi</small>
        <h1>{current.title}</h1>
        <p>{current.subtitle}</p>
      </div>
      {failed ? <section className="panel message" role="alert">Data SAFERA gagal dimuat. Pastikan API sudah berjalan.
        <button className="primary" onClick={() => location.reload()}>Coba lagi</button></section>
        : !data ? <p className="message">Memuat data simulasi…</p>
        : <Page data={data[1]} roads={data[0]} bpjs={role === 'BPJS'} />}
    </main>
  </div>
}
