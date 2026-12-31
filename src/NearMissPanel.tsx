import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Flag, RotateCcw, Smartphone } from 'lucide-react'
import type { Road } from './data'
import type { Region } from './useRegion'
import type { FollowUpStore } from './useFollowUps'
import FollowUps from './FollowUps'
import NearMissMap from './NearMissMap'
import { inspectSite, loadReports, r6, reportTime, resetReports, saveReport, sites } from './nearMiss'
import './NearMiss.css'

type Props = { region: Region; roads: Road[]; store: FollowUpStore }

export default function NearMissPanel({ region, roads, store }: Props) {
  const [state, setState] = useState(loadReports)
  const [selection, setSelection] = useState(() => new URLSearchParams(location.search).get('lokasi'))
  const [detail, setDetail] = useState(false)
  const [error, setError] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const reset = useRef<HTMLDialogElement>(null)
  const locations = Object.values(sites)
    .filter(site => region.roads.some(road => road.properties.way === site.way))
    .map(site => inspectSite(site, state.reports, state.now))
  const current = locations.find(item => item.site.id === selection)
    ?? locations.find(item => item.flagged) ?? locations[0]
  const site = current?.site

  useEffect(() => {
    function refresh() { setState(loadReports()) }
    const timer = window.setInterval(refresh, 60000)
    window.addEventListener('pageshow', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('pageshow', refresh)
    }
  }, [])

  useEffect(() => {
    const url = new URL(location.href)
    if (site) url.searchParams.set('lokasi', site.id)
    else url.searchParams.delete('lokasi')
    history.replaceState(null, '', url)
  }, [site])

  if (state.error) return <section className="panel message" role="alert">{state.error}
    <button className="primary" onClick={() => setState(loadReports())}>Coba lagi</button>
  </section>
  if (!current) return <section className="panel message" role="status">
    Belum ada lokasi simulasi near-miss di {region.name}.
    <button className="primary" onClick={() => region.setCode('')}>Tampilkan semua wilayah</button>
  </section>

  const { matches, flagged } = current
  const latest = store.items.find(item => item.corridor === site.name)
  const canReset = state.reports.some(item => item.site === site.id && item.source !== 'Contoh awal')

  function changeReports(restart: boolean) {
    reset.current?.close()
    try {
      if (restart) resetReports(site)
      else saveReport(site, 'Hampir bertabrakan', 'Simulasi Dishub')
      setSelection(site.id)
      setState(loadReports())
      setError('')
      heading.current?.focus()
    } catch {
      setError('Perubahan belum tersimpan. Periksa penyimpanan tab ini dan coba lagi.')
    }
  }

  function showDetail(open: boolean) {
    setDetail(open)
    requestAnimationFrame(() => heading.current?.focus())
  }

  return <div className="overview with-corridor incidents">
    <section className="map-panel" aria-label="Peta laporan near-miss">
      <label className="incident-selector">Lokasi simulasi
        <select value={site.id} onChange={event => {
          setSelection(event.target.value)
          setDetail(false)
          setError('')
        }}>
          {locations.map(item => <option key={item.site.id} value={item.site.id}>
            {item.site.name}{item.site !== site && item.flagged ? ' · Perlu inspeksi' : ''}
          </option>)}
        </select>
      </label>
      <NearMissMap roads={region.roads} context={roads} result={current} onOpen={() => showDetail(true)} />
    </section>
    <section className="panel corridor-info incident-info" aria-label="Laporan near-miss">
      {detail && <button className="link" onClick={() => showDetail(false)}>
        <ArrowLeft size={16} />Kembali ke laporan
      </button>}
      <h2 tabIndex={-1} ref={heading}>{detail ? site.name : 'Kejadian nyaris celaka'}</h2>
      <div className="incident-status" role="status" aria-atomic="true">
        <strong key={site.id + matches.length}>{matches.length} laporan</strong>
        <div className="report-meter" aria-hidden="true">
          {Array.from({length:r6.minimum}, (_,i) => <span key={i} data-filled={i < matches.length} />)}
        </div>
        <p>Dalam radius {r6.radius} meter selama {r6.days} hari terakhir.</p>
        {flagged ? <b><Flag size={16} />Perlu inspeksi · R6 terpenuhi</b> :
          <p>Aturan R6 menandai lokasi untuk inspeksi mulai dari {r6.minimum} laporan.</p>}
      </div>
      {detail ? <FollowUps key={site.name} store={store} corridor={site.name} /> : <>
        {latest && <p className="incident-action">{latest.kind} · {latest.status}</p>}
        {!flagged && <button className="primary" onClick={() => changeReports(false)}>
          Simulasikan laporan ke-{matches.length + 1}
        </button>}
        {(flagged || latest) && <button className={flagged ? 'primary' : 'link'} onClick={() => showDetail(true)}>
          Buka tindak lanjut
        </button>}
        {error && <p role="alert">{error}</p>}
        <h3>Laporan di lokasi ini</h3>
        {matches.length ? <ol className="incident-log">
          {matches.map((item, i) => <li key={item.time + '-' + i}>
            <strong>{item.category}</strong>
            <p>{reportTime.format(item.time)} WIB · {item.source}</p>
          </li>)}
        </ol> : <p>Belum ada laporan dalam {r6.days} hari terakhir.</p>}
        <div className="incident-links">
          {canReset && <button className="link" onClick={() => reset.current?.showModal()}>
            <RotateCcw size={16} />Ulangi simulasi
          </button>}
          <a className="link" href={'/prototipe-mitra?rute=' + site.id}><Smartphone size={16} />Coba dari sisi pengemudi</a>
        </div>
        <p className="incident-note">Laporan simulasi hanya tersimpan di tab ini.</p>
        <dialog ref={reset} aria-labelledby="reset-reports-title">
          <h2 id="reset-reports-title">Ulangi simulasi?</h2>
          <p>Laporan di <strong>{site.name}</strong> akan kembali ke dua contoh awal. Catatan tindak lanjut dan laporan di lokasi lain tetap tersimpan.</p>
          <div className="row">
            <button className="link" onClick={() => reset.current?.close()}>Batal</button>
            <button className="primary" onClick={() => changeReports(true)}>Ulangi</button>
          </div>
        </dialog>
      </>}
    </section>
  </div>
}
