import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, ChevronRight, MapPinned, Route, TriangleAlert, ChartPie, MapPin, Flag } from 'lucide-react'
import { format, type Summary, type Road, type Corridor } from './data'
import { RegionFilter } from './RegionFilter'
import { useRegion } from './useRegion'
import RoadMap from './RoadMap'
import FollowUps from './FollowUps'
import { useFollowUps, type FollowUpStore } from './useFollowUps'
import NearMissPanel from './NearMissPanel'

export function Monitoring({ data, showExposure }: { data: Summary; showExposure: boolean }) {
  const indicators = [
    ['Perjalanan dengan rute SAFERA', '0% sebelum penerapan', '≥ 70%'],
    ['Porsi jarak tempuh di zona rawan', format(data.hotspot_riderkm_pct, 1) + '% (simulasi)', '≤ 25%'],
    ['Kecepatan rata-rata di koridor prioritas', 'Belum diukur', 'Turun ≥ 10 km/jam'],
    ['Pengemudi bekerja lebih dari 11 jam/hari', 'Belum diukur', '< 5%'],
    ['Laporan kejadian nyaris celaka ditindaklanjuti dalam 14 hari', 'Belum diukur', '≥ 80%'],
    ['Kecelakaan yang melibatkan pengemudi daring', 'Belum diukur', 'Turun ≥ 15%'],
  ]
  const targets = <section className="panel table-panel targets">
    <h2>Target keselamatan</h2>
    <table><thead><tr><th>Indikator</th><th>Kondisi awal</th><th>Target bulan ke-24</th></tr></thead>
      <tbody>{indicators.map(([name, baseline, target]) =>
        <tr key={name}><td>{name}</td><td>{baseline}</td><td>{target}</td></tr>)}</tbody>
    </table>
  </section>
  const delta = data.hotspot_riderkm_pct - 25
  return <>
    <section className="risk-target panel">
      <div>
        <h2>Jarak tempuh di zona rawan</h2>
        <strong>{format(data.hotspot_riderkm_pct, 1)}%</strong>
        <p>{delta > 0 ? format(delta, 1) + ' poin persentase di atas target bulan ke-24.' : 'Simulasi berada dalam batas target bulan ke-24.'}</p>
      </div>
      <div className="target-scale">
        <div className="row"><span>Kondisi awal · simulasi</span><b>{format(data.hotspot_riderkm_pct, 1)}%</b></div>
        <div className="track"><div style={{width:data.hotspot_riderkm_pct+'%'}} /></div>
        <div className="row"><span>Target bulan ke-24</span><b>≤ 25%</b></div>
        <div className="track"><div style={{width:'25%'}} /></div>
      </div>
    </section>
    {showExposure ? <div className="monitoring">{targets}<AreaExposure data={data} /></div> : targets}
  </>
}

function AreaExposure({ data, map = false }: { data: Summary; map?: boolean }) {
  const areas = data.by_kecamatan.filter(area => area.kec !== 'Luar batas')
    .sort((a,b) => b.rk_pct - a.rk_pct)
  return <section className="panel area-exposure">
    <h2>Paparan per kecamatan</h2>
    <p>Porsi dari total paparan risiko di wilayah studi.</p>
    {areas.length ? <AreaBars sorted={areas} topic={topics[1]} /> : <p>Data kecamatan belum tersedia.</p>}
    <a className="link" href={map ? '/pemantauan' : '/paparan'}>
      {map ? 'Lihat target K3' : 'Lihat peta paparan'} <ArrowRight size={16} />
    </a>
  </section>
}

export function Exposure({ data, roads }: { data: Summary; roads: Road[] }) {
  return <div className="monitoring">
    <section className="panel map-panel">
      <h2 className="panel-title">Konsentrasi paparan risiko</h2>
      <RoadMap roads={roads} aggregateOnly />
    </section>
    <AreaExposure data={data} map />
  </div>
}

const topics = [
  { id: 'hot', label: 'Zona rawan', icon: TriangleAlert, field: 'hot_km',
    mapTitle: 'Ruas di zona rawan', comparison: 'Panjang zona rawan' },
  { id: 'risk', label: 'Paparan risiko', icon: ChartPie, field: 'rk_pct',
    mapTitle: 'Konsentrasi risiko', comparison: 'Porsi paparan risiko' },
  { id: 'travel', label: 'Jarak tempuh', icon: Route, field: 'vk_pct',
    mapTitle: 'Jarak tempuh per ruas', comparison: 'Porsi jarak tempuh' },
] as const

type Topic = typeof topics[number]
type Area = Summary['by_kecamatan'][number]

function areaValue(area: Area, topic: Topic) {
  const value = area[topic.field]
  return (value > 0 && value < 0.01 ? '<0,01' : format(value, 2)) + (topic.id === 'hot' ? ' km' : '%')
}

function AreaChart({ areas, topic }: { areas: Area[]; topic: Topic }) {
  const sorted = [...areas].sort((a, b) => b[topic.field] - a[topic.field])
  return <details className="area-chart panel">
    <summary>Perbandingan wilayah · {topic.comparison}</summary>
    <p>Angka asli penelitian menggunakan batas gampong yang bisa berbeda dari filter peta.</p>
    <AreaBars sorted={sorted} topic={topic} />
  </details>
}

function AreaBars({ sorted, topic }: { sorted: Area[]; topic: Topic }) {
  const max = sorted[0]?.[topic.field] || 1
  return sorted.map(area =>
      <div key={area.kec} className="paper-area">
        {area.kec}
        <span className="bar" aria-hidden="true">
          <span style={{ width: 100 * area[topic.field] / max + '%' }} />
        </span>
        <b>{areaValue(area, topic)}</b>
      </div>)
}

function summarize(all: Road[], selected: Road[], name: string): Area {
  function sum(roads: Road[], field: 'length' | 'veh_km' | 'risk_km') {
    return roads.reduce((total, road) => total + road.properties[field], 0)
  }
  return {
    kec: name,
    km: sum(selected, 'length') / 1000,
    hot_km: sum(selected.filter(road => road.properties.hot), 'length') / 1000,
    vk_pct: 100 * sum(selected, 'veh_km') / sum(all, 'veh_km'),
    rk_pct: 100 * sum(selected, 'risk_km') / sum(all, 'risk_km'),
  }
}

function Highlight({ data, area, topic }: {
  data: Summary; area?: Area; topic: Topic
}) {
  const content = {
    hot: {
      title: 'Panjang jalan di zona rawan',
      value: format(data.hotspot_km, 1) + ' km',
      note: area
        ? 'Total panjang jalan yang dianalisis di wilayah ini adalah ' + format(area.km, 2) + ' km.'
        : 'Dari setiap 100 km jalan yang dianalisis, ' + format(data.hotspot_len_pct) + ' km masuk zona rawan.',
    },
    risk: {
      title: area ? 'Porsi paparan risiko' : 'Paparan risiko di zona rawan',
      value: format(data.hotspot_risk_pct, 1) + '%',
      note: area
        ? 'Dari total paparan risiko di seluruh wilayah studi.'
        : 'Zona rawan mencakup ' + format(data.hotspot_len_pct) + '% panjang jalan, tetapi menyumbang ' + format(data.hotspot_risk_pct, 1) + '% dari total paparan risiko.',
    },
    travel: {
      title: area ? 'Porsi jarak tempuh' : 'Jarak tempuh di zona rawan',
      value: format(data.hotspot_riderkm_pct, 1) + '%',
      note: area ? 'Dari total jarak tempuh di seluruh wilayah studi.'
        : 'Dari setiap 100 km perjalanan pengemudi, sekitar ' + format(data.hotspot_riderkm_pct, 1) + ' km dilalui di zona rawan.',
    },
  }[topic.id]

  return <section className="highlight">
    <div aria-live="polite" aria-atomic="true">
      <span className="scope"><MapPin size={15} />{area?.kec ?? 'Seluruh wilayah studi'}</span>
      <h2>{content.title}</h2>
      <strong key={topic.id + area?.kec}>{area ? areaValue(area, topic) : content.value}</strong>
      <p>{content.note}</p>
    </div>
    <a className="primary" href="/koridor">
      Lihat semua jalan prioritas <ArrowRight size={16} />
    </a>
  </section>
}

export function AreaAnalysis({ data, roads }: { data: Summary; roads: Road[] }) {
  const [selected, setSelected] = useState<Road>()
  const corridor = data.top_roads.find(road => road.name === selected?.properties.name)
  const store = useFollowUps()
  const params = new URLSearchParams(location.search)
  const defaultTopic = topics[0]
  const [topic, setTopic] = useState<Topic | 'near-miss'>(() => params.get('topik') === 'near-miss'
    ? 'near-miss' : topics.find(item => item.id === params.get('topik')) ?? defaultTopic)
  const topicId = topic === 'near-miss' ? topic : topic.id
  const region = useRegion(roads)
  const area = useMemo(() => region.code ? summarize(roads, region.roads, region.name) : undefined,
    [roads, region.code, region.roads, region.name])
  const mapUrl = '/peta?mode=' + topicId + (region.code ? '&wilayah=' + region.code : '')

  useEffect(() => {
    const url = new URL(location.href)
    url.searchParams.set('topik', topicId)
    if (topicId !== 'near-miss') url.searchParams.delete('lokasi')
    history.replaceState(null, '', url)
  }, [topicId])

  const controls = <div className="overview-controls">
      <div role="group" aria-label="Topik ringkasan" className="topic-picker">
        {topics.map(item => <button key={item.id} aria-pressed={item === topic}
          onClick={() => { setSelected(undefined); setTopic(item) }}>
          <item.icon size={17} />{item.label}
        </button>)}
        <button aria-pressed={topic === 'near-miss'} onClick={() => { setSelected(undefined); setTopic('near-miss') }}>
          <Flag size={17} />Near-miss
        </button>
      </div>
      <a className="link back-summary" href={region.code ? '/?wilayah=' + region.code : '/'}><ArrowLeft size={16} />Kembali ke ringkasan</a>
      <RegionFilter region={region} onChange={() => setSelected(undefined)} />
    </div>
  if (topic === 'near-miss') return <>
    {controls}
    <NearMissPanel key={region.code} region={region} roads={roads} store={store} />
  </>

  return <>
    {controls}
    <div className={corridor ? 'overview with-corridor' : 'panel overview'}>
      {corridor ? <section className="panel corridor-info">
        <button className="link return-overview" onClick={() => setSelected(undefined)}>Kembali ke ringkasan</button>
        <CorridorInfo road={corridor} rank={data.top_roads.indexOf(corridor)+1} />
        <FollowUps key={corridor.name} corridor={corridor.name} store={store} />
      </section> : <Highlight data={data} area={area} topic={topic} />}
      <section className="map-panel">
        <div className="row panel-title"><h2>{corridor?.name ?? topic.mapTitle}</h2>
          <a href={mapUrl + (corridor ? '&jalan=' + encodeURIComponent(corridor.name) : '')}>Jelajahi peta <ArrowRight size={16} /></a>
        </div>
        <RoadMap roads={region.roads} mode={topic.id} context={roads} street={corridor?.name} onSelect={setSelected} />
      </section>
    </div>
    <AreaChart areas={data.by_kecamatan} topic={topic} />
  </>
}

export function CorridorInfo({ road, rank }: { road: Corridor; rank: number }) {
  return <div className="detail" key={road.name}>
    <small>Peringkat {rank} dari 15 koridor</small>
    <h2>{road.name}</h2>
    <p>Koridor ini menyumbang {format(road.pct, 1)}% dari total paparan risiko pengemudi dalam simulasi.</p>
    <dl>
      <dt>Skor paparan</dt><dd>{format(road.risk_km)} km-bahaya</dd>
      <dt>Panjang zona rawan</dt><dd>{format(road.hot_km, 2)} km</dd>
    </dl>
  </div>
}

function CorridorList({ data, road, onSelect, store }: {
  data: Summary; road: Corridor; onSelect: (road: Corridor) => void; store: FollowUpStore
}) {
  return <section className="panel" aria-label="Peringkat koridor">
    <div className="row corridor-labels"><span>Koridor</span><span>Porsi paparan</span></div>
    {data.top_roads.map((item,i) => {
      const latest = store.items.find(record => record.corridor === item.name)
      return <button key={item.name} className="road-link" aria-pressed={item === road}
        onClick={() => onSelect(item)}>
        <span className="rank">{i+1}</span>
        <span className="road-name">{item.name}
          <span className="bar" aria-hidden="true"><span style={{width: 100 * item.risk_km / (data.top_roads[0].risk_km || 1) + '%'}} /></span>
          {latest && <small className="list-status">{latest.status}</small>}</span>
        <b>{format(item.pct, 1)}%</b><ChevronRight size={16} />
      </button>
    })}
  </section>
}

export function Corridors({ data }: { data: Summary }) {
  const store = useFollowUps()
  const roads = data.top_roads
  const index = Number(new URLSearchParams(location.search).get('peringkat')) - 1
  const [road, setRoad] = useState(roads[index] ?? roads[0])
  if (!road) return <p className="message">Belum ada koridor prioritas.</p>
  return <div className="main-grid corridors">
    <CorridorList data={data} store={store} road={road} onSelect={item => {
      setRoad(item)
      history.replaceState(null,'','?peringkat=' + (roads.indexOf(item) + 1))
      if (window.innerWidth < 901) document.querySelector('.corridor-info')?.scrollIntoView({block:'start'})
    }} />
    <section className="panel corridor-info">
      <CorridorInfo road={road} rank={roads.indexOf(road)+1} />
      <a className="link corridor-map-link" href={'/peta?jalan=' + encodeURIComponent(road.name)}><MapPinned size={17} />Lihat di peta</a>
      <FollowUps key={road.name} corridor={road.name} store={store} />
    </section>
  </div>
}
