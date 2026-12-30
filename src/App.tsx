import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  ArrowLeftRight, ArrowUpRight, BookOpen, ChartColumn, ChevronRight, ClipboardCheck, FlaskConical,
  Landmark, LayoutDashboard, ListOrdered, Map, MapPin, Menu, Route, ShieldCheck, Smartphone, X,
  type LucideIcon,
} from 'lucide-react'
import { request, type Road, type Summary } from './data'
import { accounts, activeRole, switchAccount, type Role } from './accounts'
import './App.css'
import './Overview.css'
import Login from './Login'

const MitraDemo = lazy(() => import('./MitraDemo'))
const Explorer = lazy(() => import('./Explorer'))
const RouteTest = lazy(() => import('./RouteTest'))

const AreaAnalysis = lazy(() => import('./Dashboard').then(m => ({default:m.AreaAnalysis})))
const Monitoring = lazy(() => import('./Dashboard').then(m => ({default:m.Monitoring})))
const Corridors = lazy(() => import('./Dashboard').then(m => ({default:m.Corridors})))
const Exposure = lazy(() => import('./Dashboard').then(m => ({default:m.Exposure})))
const Sources = lazy(() => import('./Research').then(m => ({default:m.Sources})))
const Scenarios = lazy(() => import('./Research').then(m => ({default:m.Scenarios})))
const Overview = lazy(() => import('./Overview'))

type Section = {
  path: string
  icon: LucideIcon
  label: string
  title: string
  subtitle?: string
  access: Role | 'shared' | 'public'
  map?: boolean
}

const sections: Section[] = [
  { path: '/', icon: LayoutDashboard, label: 'Ringkasan', title: 'Ringkasan keselamatan jalan',
    access: 'Dishub', map: true, subtitle: 'Peta risiko mengacu pada simulasi 18.000 perjalanan ojol.' },
  { path: '/peta', icon: Map, label: 'Peta risiko', title: 'Peta risiko', access: 'Dishub', map: true },
  { path: '/koridor', icon: ListOrdered, label: 'Prioritas koridor', title: 'Prioritas koridor',
    access: 'Dishub', subtitle: '15 koridor dengan paparan risiko terbesar dalam simulasi.' },
  { path: '/simulasi', icon: FlaskConical, label: 'Simulasi dampak', title: 'Simulasi dampak', access: 'Dishub' },
  { path: '/pemantauan', icon: ClipboardCheck, label: 'Pemantauan K3', title: 'Pemantauan K3',
    access: 'shared', subtitle: 'Kondisi awal dan target keselamatan kerja setelah 24 bulan penerapan SAFERA.' },
  { path: '/paparan', icon: Map, label: 'Paparan wilayah', title: 'Paparan risiko per wilayah',
    access: 'BPJS', map: true, subtitle: 'Sebaran paparan risiko pengemudi dalam simulasi perjalanan.' },
  { path: '/uji-rute', icon: Route, label: 'Uji SAFERA API', title: 'Uji rekomendasi rute', access: 'public', map: true },
  { path: '/metodologi', icon: BookOpen, label: 'Sumber data', title: 'Sumber data', access: 'public' },
]
const role = activeRole()
const path = location.pathname.replace(/\/$/, '') || '/'
const isMitraDemo = path === '/prototipe-mitra'
const current = sections.find(item => item.path === path)
const topic = new URLSearchParams(location.search).get('topik')
const summary = path === '/' && !topic

function canView(section: Section, account: Role | null) {
  return section.access === 'public' || (account && (section.access === 'shared' || section.access === account))
}

function destination(account: Role) {
  return current && canView(current, account) ? current.path + location.search : accounts[account].home
}

// A restored document can still hold the previous demo account after switching.
window.addEventListener('pageshow', event => {
  if (event.persisted && activeRole() !== role) location.reload()
})

function Navigation({ onClose }: { onClose: () => void }) {
  function items(tools: boolean, extra = false) {
    return sections.filter(item => canView(item, role) && (item.access === 'public') === tools)
      .filter(item => !summary || extra === ['/simulasi', '/metodologi'].includes(item.path))
      .map(({ path, icon, label }) => {
        const Icon = summary && path === '/pemantauan' ? ChartColumn : icon
        return <a key={path} href={path} aria-current={current?.path === path && !topic ? 'page' : undefined}>
          <Icon size={20} />{summary && path === '/koridor' ? 'Koridor prioritas' : label}
          {summary && path === '/uji-rute' && <ArrowUpRight size={16} />}
        </a>
      })
  }
  const partner = <a href="/prototipe-mitra"><Smartphone size={19} />Demo ANTAR</a>
  const docs = <a href="http://127.0.0.1:8017/docs"><BookOpen size={19} />Dokumentasi API</a>
  return <aside>
    <div className="brand"><ShieldCheck size={summary ? 39 : 33} strokeWidth={2.4} />SAFERA
      <button className="mobile" aria-label="Tutup menu" onClick={onClose}><X /></button>
    </div>
    <nav aria-label="Menu utama">
      {role && <><h2>Dasbor K3</h2>{items(false)}</>}
      {!summary && <h2>Alat & referensi</h2>}{items(true)}
      {summary ? <details className="extra-menu">
        <summary>Lainnya</summary>
        <a href="/?topik=hot"><Map size={19} />Analisis wilayah</a>
        {items(false, true)}{items(true, true)}{partner}{docs}
      </details> : <>{partner}{docs}</>}
    </nav>
    {summary && <div className="study-area">
      <strong><MapPin size={16} />Wilayah studi</strong>Banda Aceh dan sekitarnya
    </div>}
  </aside>
}

function Page({ roads, data, section }: { roads: Road[]; data: Summary; section: Section }) {
  switch (section.path) {
    case '/peta': return <Explorer roads={roads} data={data} />
    case '/koridor': return <Corridors data={data} />
    case '/pemantauan': return <Monitoring data={data} showExposure={role === 'BPJS'} />
    case '/paparan': return <Exposure data={data} roads={roads} />
    case '/simulasi': return <Scenarios data={data} />
    case '/metodologi': return <Sources />
    default: return summary
      ? <Suspense fallback={<p className="message" role="status">Memuat ringkasan…</p>}>
          <Overview data={data} roads={roads} />
        </Suspense>
      : <AreaAnalysis data={data} roads={roads} />
  }
}

let initialData: Promise<[Road[], Summary | undefined]> | undefined

function Dashboard({ section }: { section: Section }) {
  const [data, setData] = useState<[Road[], Summary | undefined]>()
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const Institution = role === 'BPJS' ? ChartColumn : Landmark

  useEffect(() => {
    initialData ??= Promise.all([
      section.map ? request<Road[]>('v1/roads') : Promise.resolve([]),
      section.path === '/uji-rute' ? Promise.resolve(undefined) : request<Summary>('v1/dashboard/summary'),
    ])
    initialData.then(setData).catch(() => setFailed(true))
  }, [section])

  useEffect(() => {
    if (!open) return
    const trigger = menuButton.current
    document.querySelector<HTMLButtonElement>('.brand button')?.focus()
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    function resize() {
      if (window.innerWidth > 1060) setOpen(false)
    }
    window.addEventListener('keydown', escape)
    window.addEventListener('resize', resize)
    return () => {
      window.removeEventListener('keydown', escape)
      window.removeEventListener('resize', resize)
      trigger?.focus()
    }
  }, [open])

  return <div className={`shell${open ? ' open' : ''}${summary ? ' summary-shell' : ''}`}>
    {open && <button className="scrim" aria-label="Tutup navigasi" onClick={() => setOpen(false)} />}
    <Navigation onClose={() => setOpen(false)} />
    <header inert={open}>
      <button ref={menuButton} className="mobile" aria-label="Buka menu" aria-expanded={open} onClick={() => setOpen(true)}><Menu /></button>
      <strong className="mobile">SAFERA</strong>
      {summary ? <div className="summary-crumb">Dasbor K3 <ChevronRight size={16} /><b>Ringkasan</b></div> : <>
        <div className="city"><MapPin size={17} />Banda Aceh dan sekitarnya</div>
        <a className="model" href="/metodologi">Data simulasi</a>
      </>}
      {role ? <>
        <div className="role">
          <Institution size={21} />
          <div>{accounts[role].name}<small>{accounts[role].access}</small></div>
        </div>
        <button className="account-action" onClick={switchAccount} aria-label="Ganti akun demo">
          <ArrowLeftRight size={17} /> <span>Ganti akun<span className="demo-label"> demo</span></span>
        </button>
      </> : <a className="account-action" href="/login">Pilih akun demo</a>}
    </header>
    <main inert={open}>
      {!summary && <div className="heading">
        <small className="mobile">Banda Aceh dan sekitarnya · Data simulasi</small>
        <h1>{topic === 'near-miss' && path === '/' ? 'Tinjauan lokasi' : section.title}</h1>
        {section.subtitle && <p>{section.subtitle}</p>}
      </div>}
      {failed ? <section className="panel message" role="alert">Data SAFERA gagal dimuat. Pastikan API sudah berjalan.
        <button className="primary" onClick={() => location.reload()}>Coba lagi</button></section>
        : !data ? <p className="message" role="status">Memuat data simulasi…</p>
        : <Suspense fallback={<p className="message" role="status">Memuat tampilan…</p>}>
            {data[1] ? <Page section={section} data={data[1]} roads={data[0]} /> : <RouteTest roads={data[0]} />}
          </Suspense>}
    </main>
  </div>
}

export default function App() {
  const allowed = current && canView(current, role)
  useEffect(() => {
    if (role && !allowed && path !== '/login' && !isMitraDemo) location.replace(accounts[role].home)
    document.title = 'SAFERA · ' + (isMitraDemo ? 'Prototipe mitra' : allowed ? current.title : 'Pilih akun demo')
  }, [allowed])

  if (isMitraDemo) return <Suspense fallback={<div className="partner-loading" role="status">Memuat ANTAR…</div>}><MitraDemo /></Suspense>
  if (current && allowed) return <Dashboard section={current} />
  if (role && path !== '/login') return null
  return <Login destination={destination} />
}
