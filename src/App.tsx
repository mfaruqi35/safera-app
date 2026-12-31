import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  ArrowLeftRight, ArrowUpRight, BookOpen, CodeXml, Layers3, ChartColumn, ChevronRight, ClipboardCheck, FlaskConical,
  Landmark, LayoutDashboard, ListOrdered, Map, MapPin, Menu, Route, Smartphone, X,
  type LucideIcon,
} from 'lucide-react'
import { request, type Road, type Summary } from './data'
import { accounts, activeRole, switchAccount, type Role } from './accounts'
import SaferaBrand from './SaferaBrand'
import { ThemeToggle } from './ThemeToggle'
import './App.css'
import './Shell.css'
import './Overview.css'
import Login from './Login'
import ServerWait from './ServerWait'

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
const analysis = path === '/' && Boolean(topic)
const summary = path === '/' && !analysis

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
  function links(tools: boolean, extra = false) {
    return sections.filter(item => canView(item, role) && (item.access === 'public') === tools)
      .filter(item => !summary || extra === ['/simulasi', '/metodologi'].includes(item.path))
      .map(({ path, icon: Icon, label }) =>
        <a key={path} href={path} aria-current={current?.path === path && !analysis ? 'page' : undefined}>
          <Icon size={19} />{label}
        </a>)
  }
  const demos = <>
    <a href="/prototipe-mitra"><Smartphone size={19} />Demo ANTAR<ArrowUpRight size={15} /></a>
    <a href="/api/docs"><CodeXml size={19} />Dokumentasi API<ArrowUpRight size={15} /></a>
  </>
  return <aside id="site-menu">
    <div className="brand">
      <a href={role ? accounts[role].home : '/'}><SaferaBrand /></a>
      <button className="mobile" aria-label="Tutup menu" onClick={onClose}><X /></button>
    </div>
    <nav aria-label="Menu utama">
      {role && <>
        <h2>Dasbor K3</h2>
        {links(false)}
      </>}
      {!summary && <h2>Alat & referensi</h2>}
      {links(true)}
      {summary ? <details className="extra-menu">
        <summary>Lainnya</summary>
        <a href="/?topik=hot"><Layers3 size={19} />Analisis wilayah</a>
        {links(false, true)}{links(true, true)}{demos}
      </details> : demos}
    </nav>
    <div className="study-area">
      <MapPin size={19} /><div><strong>Banda Aceh</strong>dan sekitarnya</div>
    </div>
  </aside>
}

function Loading({ label }: { label?: string }) {
  return <div className="loading-view" role="status">
    {label ? <span>{label}</span> : <ServerWait label="Memuat data simulasi…" />}
    <div aria-hidden="true"><i /><i /><i /></div>
  </div>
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
      ? <Suspense fallback={<Loading label="Memuat ringkasan…" />}>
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
  const sectionName = analysis ? 'Analisis wilayah' : section.label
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
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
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
      document.body.style.overflow = overflow
      trigger?.focus({ preventScroll: true })
    }
  }, [open])

  return <div className={`shell${open ? ' open' : ''}`}>
    {open && <button tabIndex={-1} className="scrim" aria-label="Tutup navigasi" onClick={() => setOpen(false)} />}
    <Navigation onClose={() => setOpen(false)} />
    <header inert={open}>
      <button ref={menuButton} className="mobile" aria-label="Buka menu" aria-controls="site-menu" aria-expanded={open} onClick={() => setOpen(true)}><Menu /></button>
      <strong className="mobile"><SaferaBrand /></strong>
      <div className="crumb">
        {section.access === 'public' ? 'Alat & referensi' : 'Dasbor K3'} <ChevronRight size={15} />
        <b>{sectionName}</b>
      </div>
      <ThemeToggle />
      {role ? <>
        <div className="role">
          <Institution size={21} />
          <div>{accounts[role].name}<small>{accounts[role].access}</small></div>
        </div>
        <button className="account-action" onClick={switchAccount} aria-label="Ganti akun demo">
          <ArrowLeftRight size={17} /> <span>Ganti akun</span>
        </button>
      </> : <a className="account-action" href="/login">Pilih akun demo</a>}
    </header>
    <main inert={open}>
      {!summary && <div className="heading">
        <a className="study-link" href="/metodologi">Banda Aceh · Data simulasi <ArrowUpRight size={14} /></a>
        <h1>{analysis ? sectionName : section.title}</h1>
        {!analysis && section.subtitle && <p>{section.subtitle}</p>}
      </div>}
      {failed ? <section className="panel message" role="alert">Data SAFERA belum bisa dimuat. Periksa koneksi lalu coba lagi.
        <button className="primary" onClick={() => location.reload()}>Coba lagi</button></section>
        : !data ? <Loading />
        : <Suspense fallback={<Loading label="Memuat tampilan…" />}>
            {data[1] ? <Page section={section} data={data[1]} roads={data[0]} /> : <RouteTest roads={data[0]} />}
          </Suspense>}
    </main>
  </div>
}

export default function App() {
  const allowed = current && canView(current, role)
  useEffect(() => {
    if (role && !allowed && path !== '/login' && !isMitraDemo) location.replace(accounts[role].home)
    document.title = 'SAFERA · ' + (isMitraDemo ? 'Prototipe mitra' : allowed ? analysis ? 'Analisis wilayah' : current.title : 'Pilih akun demo')
  }, [allowed])

  if (isMitraDemo) return <Suspense fallback={<div className="partner-loading" role="status">Memuat ANTAR…</div>}><MitraDemo /></Suspense>
  if (current && allowed) return <Dashboard section={current} />
  if (role && path !== '/login') return null
  return <Login destination={destination} />
}
