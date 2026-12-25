import { useState } from 'react'
import { ArrowRight, ChevronRight, MapPinned, Route, TriangleAlert, ChartPie, Lightbulb } from 'lucide-react'
import { format, type Summary, type Road, type Corridor } from './data'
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

function Districts({ data }: { data: Summary }) {
  return <section className="panel table-panel">
    <h2>Paparan per wilayah</h2>
    <table><thead><tr><th>Wilayah</th><th>Porsi jarak tempuh</th><th>Porsi paparan risiko</th><th>Zona rawan (km)</th></tr></thead>
      <tbody>{data.by_kecamatan.map(area =>
        <tr key={area.kec}><td>{area.kec}</td><td>{format(area.vk_pct, 2)}%</td>
          <td>{format(area.rk_pct, 2)}%</td><td>{format(area.hot_km, 2)}</td></tr>)}</tbody>
    </table>
  </section>
}


function Ranking({ data }: { data: Summary }) {
  return <section className="panel ranking">
    <h2>5 koridor prioritas</h2>
    <p>Porsi dari total paparan risiko pengemudi</p>
    <ol>{data.top_roads.slice(0,5).map((road, index) =>
      <li key={road.name}>
        <a href={'/koridor?peringkat=' + (index + 1)}>
          <span className="rank">{index + 1}</span>
          <div className="bar-area">
            <div className="row"><span>{road.name.replace('Jalan ', 'Jl. ')}</span><b>{format(road.pct, 1)}%</b></div>
            <div className="track"><div style={{width: 100 * road.pct / data.top_roads[0].pct + '%'}} /></div>
          </div>
        </a>
      </li>)}</ol>
    <a className="all" href="/koridor">Lihat 15 koridor <ArrowRight size={16} /></a>
  </section>
}

export function Overview({ data, roads, bpjs }: { data: Summary; roads: Road[]; bpjs: boolean }) {
  const length = format(data.hotspot_len_pct) + '%'
  const risk = format(data.hotspot_risk_pct, 1) + '%'
  const stats = [
    { icon: TriangleAlert, color: 'red', name: 'Ruas di zona rawan', value: format(data.hotspot_ways), unit: 'ruas',
      note: 'Dari ' + format(data.total) + ' ruas yang dianalisis' },
    { icon: Route, color: 'orange', name: 'Panjang zona rawan', value: format(data.hotspot_km, 1), unit: 'km',
      note: length + ' dari panjang jaringan jalan' },
    { icon: ChartPie, color: 'teal', name: 'Paparan di zona rawan', value: risk, unit: '',
      note: 'Dari total paparan risiko pengemudi' },
  ]
  return <>
    <div className="metrics">{stats.map(({ icon: Icon, color, name, value, unit, note }) =>
      <article key={name} className="panel metric">
        <div className="metric-head"><span className={'symbol ' + color}><Icon size={19} /></span>{name}</div>
        <strong>{value} <small>{unit}</small></strong><p>{note}</p>
      </article>)}</div>
    {bpjs ? <Districts data={data} /> :
      <div className="main-grid">
        <section className="panel map-panel">
          <div className="row panel-title"><h2>Konsentrasi paparan risiko</h2>
            <a href="/peta">Jelajahi peta <ArrowRight size={16} /></a></div>
          <RoadMap roads={roads} />
        </section>
        <Ranking data={data} />
      </div>}
    <section className="insight">
      <Lightbulb size={22} />
      <div><h2>Temuan utama</h2>
        <p>Zona rawan mencakup <b>{length} panjang jaringan jalan</b> dan menyumbang <b>{risk} paparan risiko</b>.
        {' '}Dari setiap 100 km perjalanan pengemudi, sekitar {format(data.hotspot_riderkm_pct,1)} km melewati zona rawan.</p></div>
      <a href="/simulasi">Simulasi dampak <ArrowRight size={16} /></a>
    </section>
    {bpjs && <Monitoring data={data} />}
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
