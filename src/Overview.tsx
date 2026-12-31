import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, ClipboardCheck, MapPin, Search, TriangleAlert, X } from 'lucide-react'
import { format, type Road, type Summary } from './data'
import { useRegion, type Region } from './useRegion'
import { RegionFilter } from './RegionFilter'
import { inspectSite, loadReports, r6, sites } from './nearMiss'
import { useFollowUps, statuses, type FollowUp } from './useFollowUps'
import FollowUps from './FollowUps'
import PriorityMap from './PriorityMap'
import { corridorSummary, type PriorityRoad } from './corridorSummary'

function short(name: string) {
  return name.replace(/^Jalan /, 'Jl. ')
}

const pageSize = 5

function searchName(value: string) {
  return value.toLowerCase().trim().replace(/^(jalan|jl)\.?\s+/, '').replace(/[^\p{L}\p{N}]/gu, '')
}

function percent(value: number | null, digits = 1) {
  if (value === null) return 'N/A'
  if (value > 0 && value < 0.05) return '<0,1%'
  if (value > 99.95 && value < 100) return '>99,9%'
  return format(value, digits) + '%'
}

function ReportNotice({ region, items }: { region: Region; items: FollowUp[] }) {
  const [state, setState] = useState(loadReports)
  useEffect(() => {
    const refresh = () => setState(loadReports())
    const timer = window.setInterval(refresh, 60000)
    window.addEventListener('pageshow', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('pageshow', refresh)
    }
  }, [])
  const locations = Object.values(sites)
    .filter(site => region.roads.some(r => r.properties.way === site.way))
    .map(site => ({
      ...inspectSite(site, state.reports, state.now),
      latest: items.find(item => item.corridor === site.name),
    }))
  if (state.error) return <p role="alert">{state.error}</p>
  const pending = locations.filter(item => item.flagged && !item.latest)
  const current = pending[0] ?? locations.find(item => item.flagged) ?? locations[0]
  if (!current) return null
  const { latest, site, matches, flagged } = current
  const managed = flagged && latest
  const Icon = managed ? ClipboardCheck : TriangleAlert
  const title = managed ? latest.kind + ' · ' + latest.status
    : flagged ? pending.length + ' lokasi perlu ditinjau' : 'Laporan nyaris celaka'
  const url = '/?topik=near-miss&lokasi=' + site.id + (region.code ? '&wilayah=' + region.code : '')
  return <section className={'report-notice' + (managed ? ' managed' : '')}>
    <h2><Icon size={18} />{title}</h2>
    <p>{matches.length} laporan dalam radius {r6.radius} m selama {r6.days} hari terakhir.</p>
    <a href={url}>{managed ? 'Lihat tindakan di' : 'Tinjau'} {short(site.name)} <ArrowRight size={17} /></a>
  </section>
}

function Progress({ items }: { items: FollowUp[] }) {
  const counts = statuses.map(status => items.filter(item => item.status === status).length)
  return <section className="panel action-progress" aria-live="polite">
    <div><h2>Progres tindak lanjut</h2><p>{items.length ? items.length + ' tindakan simulasi' : 'Belum ada tindakan simulasi'}</p></div>
    <div>
      <div className="progress-labels">{statuses.map((status, i) =>
        <span key={status}><b>{counts[i]}</b> {status}</span>)}</div>
      <div className="progress-track" aria-hidden="true">{counts.map((count, i) =>
        <span key={statuses[i]} style={{ flex: count }} hidden={!count} />)}</div>
    </div>
  </section>
}

export default function Overview({ roads, data }: { roads: Road[]; data: Summary }) {
  const region = useRegion(roads)
  const store = useFollowUps()
  const stats = useMemo(() => corridorSummary(region.roads, region.code ? undefined : data),
    [data, region.code, region.roads])
  const { ranked } = stats
  const [selected, setSelected] = useState<PriorityRoad>()
  const [hovered, setHovered] = useState<PriorityRoad>()
  const [limit, setLimit] = useState(5)
  const [page, setPage] = useState(0)
  const [query, setQuery] = useState('')
  const term = searchName(query)
  const results = useMemo(() => {
    if (term) return ranked.filter(road => searchName(road.name).includes(term))
    if (!limit) return ranked
    return ranked.slice(0, limit).filter(road => road.risk > 0)
  }, [ranked, term, limit])
  const start = page * pageSize
  const rows = useMemo(() => results.slice(start, start + pageSize), [results, start])
  // Top N shows all N markers. Search and the full catalog only map the current page.
  const mapped = term || !limit ? rows : results
  const select = useCallback((road: PriorityRoad) => {
    setPage(Math.floor(results.indexOf(road) / pageSize))
    setSelected(road)
    setHovered(undefined)
    if (window.innerWidth <= 850) document.querySelector('.priority-panel')?.scrollIntoView({
      block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  }, [results])
  function changePage(index: number) {
    setPage(index)
    setHovered(undefined)
    setSelected(undefined)
  }
  function search(value: string) {
    setQuery(value)
    changePage(0)
  }
  const items = region.code ? store.items.filter(item => stats.byName.has(item.corridor)) : store.items
  const scope = region.name ?? 'Banda Aceh dan sekitarnya'
  const indicators = [
    ['Ruas rawan', format(stats.hot), 'Dari ' + format(region.roads.length) + ' ruas yang diteliti'],
    ['Panjang zona rawan', format(stats.km, 1) + ' km', percent(stats.lengthPct, region.code ? 1 : 0) + ' dari jaringan jalan'],
    ['Paparan di zona rawan', percent(stats.riskPct), 'Dari total paparan risiko'],
    ['Jarak di zona rawan', percent(stats.travelPct), 'Dari total jarak tempuh'],
  ]
  return <div className="road-overview">
    <div className="summary-heading">
      <div>
        <div className="summary-title">
          <h1>Keselamatan jalan</h1>
          <a className="study-link" href="/metodologi">Data simulasi <ArrowUpRight size={14} /></a>
        </div>
        <p>{scope} &nbsp;·&nbsp; {region.code ? (region.partial ? 'Cakupan sebagian Aceh Besar' : 'Menurut titik tengah ruas') : '18.000 perjalanan simulasi'}</p>
      </div>
      <RegionFilter region={region} onChange={() => search('')} />
    </div>
    <section className="indicators" aria-label="Indikator keselamatan" aria-live="polite">
      {indicators.map(([label, value, note]) => <div className="panel" key={label}>
        <h2>{label}</h2><strong key={region.code}>{value}</strong><p>{note}</p>
      </div>)}
    </section>
    <div className="priority-grid">
      <section className="panel priority-panel">
        <div className="priority-header">
          {selected ? <>
            <div><h2>{short(selected.name)}</h2>
              <p>{format(selected.hotLength / 1000, 2)} km zona rawan dari {format(selected.length / 1000, 2)} km panjang koridor</p>
            </div>
            <div className="row">
              <button className="link" onClick={() => changePage(page)}><ArrowLeft size={16} />Semua koridor</button>
              <a className="link" href="#tindak-lanjut">Tindak lanjut</a>
            </div>
          </> : <><h2>Peta koridor prioritas</h2><span>{scope}</span></>}
        </div>
        <PriorityMap roads={region.roads} context={roads} ranked={mapped} selected={selected}
          hovered={hovered} onHover={setHovered} onSelect={select} />
        <div className="priority-legend">
          {mapped.length ? <><span>{term || !limit ? 'Koridor ditampilkan' : 'Koridor prioritas'}</span>
            <span>Bagian di zona rawan</span></> : 'Tidak ada koridor yang cocok'}
        </div>
      </section>
      <section className="panel priority-list" aria-label="Peringkat koridor">
        <div className="priority-toolbar">
          <div className="row">
            <h2>{term ? 'Hasil pencarian' : limit ? 'Koridor prioritas' : 'Semua koridor'}</h2>
            <select aria-label="Jumlah koridor" value={term ? 0 : limit} disabled={!!term}
              onChange={event => { setLimit(Number(event.target.value)); changePage(0) }}>
              <option value={5}>Top 5</option>
              <option value={10}>Top 10</option>
              <option value={15}>Top 15</option>
              <option value={0}>Semua</option>
            </select>
          </div>
          <p>Porsi paparan risiko di wilayah ini</p>
          <div className="search">
            <Search size={16} />
            <input type="search" value={query} aria-label="Cari semua nama jalan"
              placeholder="Cari semua nama jalan" onChange={event => search(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Enter' && rows[0]) select(rows[0])
                if (event.key === 'Escape') search('')
              }} />
            {query && <button aria-label="Hapus pencarian" onClick={() => search('')}><X size={16} /></button>}
          </div>
        </div>
        {!results.length && <p role="status">{term ? 'Jalan tidak ditemukan. Coba nama lain atau ubah wilayah.'
          : 'Belum ada paparan yang tercatat di koridor bernama. Pilih wilayah lain untuk membandingkan.'}</p>}
        {rows.map(road => <button key={road.name} className="priority-row" aria-pressed={selected === road}
          data-highlight={hovered === road} onMouseEnter={() => setHovered(road)} onMouseLeave={() => setHovered(undefined)}
          onFocus={() => setHovered(road)} onBlur={() => setHovered(undefined)}
          onClick={() => selected === road ? changePage(page) : select(road)}>
          <span className="priority-rank">{road.rank}</span>
          <span className="priority-value">
            <span>{short(road.name)}</span><b>{percent(road.share)}</b>
            <span className="priority-bar"><span style={{ width: 100 * road.risk / (ranked[0].risk || 1) + '%' }} /></span>
          </span>
          {selected === road ? <MapPin size={17}/> : <ChevronRight size={17}/>}
        </button>)}
        {results.length > pageSize ? <div className="priority-pager">
          <button aria-label="Koridor sebelumnya" disabled={!page} onClick={() => changePage(page - 1)}><ChevronLeft size={18} /></button>
          <span role="status">{start + 1}–{start + rows.length} dari {results.length} koridor</span>
          <button aria-label="Koridor berikutnya" disabled={start + rows.length >= results.length}
            onClick={() => changePage(page + 1)}><ChevronRight size={18} /></button>
        </div> : results.length > 0 && (term || results.length < limit) &&
          <p role="status">{results.length} koridor ditemukan</p>}
      </section>
      <ReportNotice region={region} items={items} />
    </div>
    {selected && <section id="tindak-lanjut" tabIndex={-1} className="panel corridor-info summary-detail">
      <div className="row"><h2>{selected.name}</h2>
        <a className="link" href={'/peta?jalan=' + encodeURIComponent(selected.name) + '&wilayah=' + region.code}>Lihat di peta <ArrowRight size={16} /></a>
      </div>
      <FollowUps key={selected.name} corridor={selected.name} store={store} />
    </section>}
    {store.error ? <p role="alert">{store.error}</p> : <Progress items={items} />}
    <footer className="summary-foot">
      <span>Simulasi SAFERA &nbsp;/&nbsp; Jaringan jalan © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a></span>
      <span>Laporan dan tindak lanjut merupakan contoh.</span>
    </footer>
  </div>
}
