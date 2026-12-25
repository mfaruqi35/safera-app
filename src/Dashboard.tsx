import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, ChevronRight, MapPinned, Route, TriangleAlert, ChartPie, MapPin, ChevronDown } from 'lucide-react'
import { format, type Summary, type Road, type Corridor } from './data'
import { RegionFilter } from './RegionFilter'
import { useRegion } from './useRegion'
import RoadMap from './RoadMap'

export function Monitoring({ data }: { data: Summary }) {
  const indicators = [
    ['Perjalanan dengan rute SAFERA', '0% sebelum penerapan', '≥ 70%'],
    ['Porsi jarak tempuh di zona rawan', format(data.hotspot_riderkm_pct, 1) + '% (simulasi)', '≤ 25%'],
    ['Kecepatan rata-rata di koridor prioritas', 'Belum diukur', 'Turun ≥ 10 km/jam'],
    ['Pengemudi bekerja lebih dari 11 jam/hari', 'Belum diukur', '< 5%'],
    ['Laporan kejadian nyaris celaka ditindaklanjuti dalam 14 hari', 'Belum diukur', '≥ 80%'],
    ['Kecelakaan yang melibatkan pengemudi daring', 'Belum diukur', 'Turun ≥ 15%'],
  ]
  return <section className="panel table-panel">
    <h2>Target keselamatan</h2>
    <table><thead><tr><th>Indikator</th><th>Kondisi awal</th><th>Target bulan ke-24</th></tr></thead>
      <tbody>{indicators.map(([name, baseline, target]) =>
        <tr key={name}><td>{name}</td><td>{baseline}</td><td>{target}</td></tr>)}</tbody>
    </table>
  </section>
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
  const max = sorted[0][topic.field] || 1
  return <details className="area-chart panel">
    <summary>Bandingkan wilayah menurut paper · {topic.comparison}</summary>
    <p>Angka asli penelitian menggunakan batas gampong yang bisa berbeda dari filter peta.</p>
    {sorted.map(area =>
      <div key={area.kec} className="paper-area">
        {area.kec}
        <span className="bar" aria-hidden="true">
          <span style={{ width: 100 * area[topic.field] / max + '%' }} />
        </span>
        <b>{areaValue(area, topic)}</b>
      </div>)}
  </details>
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

function Highlight({ data, area, topic, bpjs }: {
  data: Summary; area?: Area; topic: Topic; bpjs: boolean
}) {
  const content = {
    hot: {
      title: 'Panjang jalan di zona rawan',
      value: format(data.hotspot_km, 1) + ' km',
      note: area
        ? 'Total panjang jalan yang dianalisis di wilayah ini adalah ' + format(area.km, 2) + ' km.'
        : 'Dari setiap 100 km jalan yang dianalisis, ' + format(data.hotspot_len_pct) + ' km masuk zona rawan.',
      explanation: 'Zona rawan adalah kumpulan ruas dengan risiko tinggi yang letaknya berdekatan.',
    },
    risk: {
      title: area ? 'Porsi paparan risiko' : 'Paparan risiko di zona rawan',
      value: format(data.hotspot_risk_pct, 1) + '%',
      note: area
        ? 'Persentase ini dihitung dari total paparan risiko pengemudi di semua wilayah.'
        : 'Zona rawan mencakup ' + format(data.hotspot_len_pct) + '% panjang jalan, tetapi menyumbang ' + format(data.hotspot_risk_pct, 1) + '% dari total paparan risiko.',
      explanation: 'Paparan risiko menggabungkan tingkat bahaya jalan dan jarak yang ditempuh pengemudi.',
    },
    travel: {
      title: area ? 'Porsi jarak tempuh' : 'Jarak tempuh di zona rawan',
      value: format(data.hotspot_riderkm_pct, 1) + '%',
      note: area ? 'Persentase ini dihitung dari total jarak tempuh pengemudi di semua wilayah.'
        : 'Dari setiap 100 km perjalanan pengemudi, sekitar ' + format(data.hotspot_riderkm_pct, 1) + ' km dilalui di zona rawan.',
      explanation: 'Jarak tempuh menjumlahkan perjalanan semua pengemudi. Ruas yang dilalui berkali-kali dihitung setiap kali dilewati.',
    },
  }[topic.id]

  return <section className="highlight">
    <div aria-live="polite" aria-atomic="true">
      <span className="scope"><MapPin size={15} />{area?.kec ?? 'Seluruh wilayah studi'}</span>
      <h2>{content.title}</h2>
      <strong>{area ? areaValue(area, topic) : content.value}</strong>
      <p>{content.note}</p>
    </div>
    <details key={topic.id + (area?.kec ?? '')}>
      <summary>Bagaimana membacanya? <ChevronDown size={16} /></summary>
      <p>{content.explanation}</p>
      {!area && <p>Dari {format(data.total)} ruas yang dianalisis, {format(data.hotspot_ways)} ruas masuk zona rawan.</p>}
      <a href="/metodologi">Baca metodologi <ArrowRight size={15} /></a>
    </details>
    {!area && <a className="primary" href={bpjs ? '/pemantauan' : '/koridor'}>
      {bpjs ? 'Lihat target K3' : 'Lihat jalan prioritas'} <ArrowRight size={16} />
    </a>}
  </section>
}

export function Overview({ data, roads, bpjs }: { data: Summary; roads: Road[]; bpjs: boolean }) {
  const params = new URLSearchParams(location.search)
  const defaultTopic = bpjs ? topics[1] : topics[0]
  const [topic, setTopic] = useState<Topic>(() =>
    topics.find(item => item.id === params.get('topik')) ?? defaultTopic)
  const region = useRegion(roads)
  const area = useMemo(() => region.code ? summarize(roads, region.roads, region.name) : undefined,
    [roads, region.code, region.roads, region.name])
  const mapUrl = '/peta?mode=' + topic.id + (region.code ? '&wilayah=' + region.code : '')

  useEffect(() => {
    const url = new URL(location.href)
    if (topic === defaultTopic) url.searchParams.delete('topik')
    else url.searchParams.set('topik', topic.id)
    history.replaceState(null, '', url)
  }, [topic, defaultTopic])

  return <>
    <div className="overview-controls">
      <div role="group" aria-label="Topik ringkasan" className="topic-picker">
        {topics.map(item => <button key={item.id} aria-pressed={item === topic}
          onClick={() => setTopic(item)}>
          <item.icon size={17} />{item.label}
        </button>)}
      </div>
      <RegionFilter region={region} />
    </div>
    <div className="panel overview">
      <Highlight data={data} area={area} topic={topic} bpjs={bpjs} />
      <section className="map-panel">
        <div className="row panel-title"><h2>{topic.mapTitle}</h2>
          <a href={mapUrl}>Jelajahi peta <ArrowRight size={16} /></a>
        </div>
        <RoadMap roads={region.roads} mode={topic.id} local={Boolean(region.code)} />
      </section>
    </div>
    <AreaChart areas={data.by_kecamatan} topic={topic} />
  </>
}

export function CorridorInfo({ road, rank }: { road: Corridor; rank: number }) {
  return <div className="detail">
    <small>Peringkat {rank} dari 15 koridor</small>
    <h2>{road.name}</h2>
    <p>Koridor ini menyumbang {format(road.pct, 1)}% dari total paparan risiko pengemudi dalam simulasi.</p>
    <dl>
      <dt>Skor paparan</dt><dd>{format(road.risk_km)} km-bahaya</dd>
      <dt>Panjang zona rawan</dt><dd>{format(road.hot_km, 2)} km</dd>
    </dl>
    <p>Skor menggabungkan tingkat bahaya jalan dengan total jarak tempuh pengemudi. Peringkat ini membantu Dishub memilih lokasi inspeksi.</p>
  </div>
}

export function Corridors({ data }: { data: Summary }) {
  const roads = data.top_roads
  const index = Number(new URLSearchParams(location.search).get('peringkat')) - 1
  const [road, setRoad] = useState(roads[index] ?? roads[0])
  return <div className="main-grid corridors">
    <section className="panel">
      {roads.map((item,i) => <button key={item.name} className="road-link" aria-pressed={item === road}
        onClick={() => {
          setRoad(item)
          history.replaceState(null,'','?peringkat=' + (i + 1))
          if (window.innerWidth < 901) document.querySelector('.corridor-info')?.scrollIntoView({block:'center'})
        }}>
        <span className="rank">{i+1}</span>{item.name}
        <b>{format(item.pct, 1)}%</b><ChevronRight size={16} />
      </button>)}
    </section>
    <section className="panel corridor-info">
      <CorridorInfo road={road} rank={roads.indexOf(road)+1} />
      <a className="primary" href={'/peta?jalan=' + encodeURIComponent(road.name)}><MapPinned size={17} />Lihat di peta</a>
    </section>
  </div>
}
