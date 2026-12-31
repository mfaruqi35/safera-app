import { useState } from 'react'
import { ArrowRight, Route, TrafficCone, Timer, Map, MapPinned, FileChartColumn, Waypoints, BookOpen, ArrowUpRight } from 'lucide-react'
import { format, type Summary } from './data'

export function Scenarios({ data }: { data: Summary }) {
  const [choice,setChoice] = useState(0)
  const [weight,setWeight] = useState('2')
  const row = data.lambda.find(item => item.lam === weight)!
  const options = [
    { name:'Pemilihan rute', icon:Route, title:'Rute sadar risiko', description:'Bandingkan rute saat lalu lintas lancar. Semakin besar bobot bahaya, semakin kuat pengaruh risiko jalan dalam pemilihan rute.',
      change:row.dr_pct, metric:'indeks paparan perjalanan',
      note:weight === '0' ? 'Rute tercepat menjadi acuan perbandingan.' : 'Rata-rata waktu tempuh bertambah ' + format(row.dt_s,1) + ' detik (' + format(row.dt_pct,1) + '%) dibandingkan rute tercepat.' },
    { name:'Rekayasa jalan', icon:TrafficCone, title:'Kecepatan turun 10 km/jam di zona rawan',
      description:'Penelitian memodelkan penurunan kecepatan melalui rekayasa jalan di ruas zona rawan.',
      change:data.engineering_minus10_fatal_pct, metric:'indeks kecelakaan fatal',
      note:'Pada skenario ini indeks cedera juga diperkirakan turun ' + format(data.engineering_minus10_injury_pct,1) + '%.' },
    { name:'Kebijakan kerja', icon:Timer, title:'Kecepatan rata-rata turun 5%',
      description:'Model mengasumsikan pengaturan tenggat dan jam kerja dapat mengurangi tekanan untuk berkendara cepat.',
      change:data.admin_minus5pct_fatal, metric:'indeks kecelakaan fatal',
      note:'Estimasi ini bergantung pada asumsi bahwa kecepatan rata-rata benar-benar turun 5%.' },
  ]
  const active = options[choice]
  return <>
    <div className="tabs scenarios">{options.map((item,i) => <button key={item.name} aria-pressed={choice === i}
      onClick={() => setChoice(i)}><item.icon size={17} />{item.name}</button>)}</div>
    <section className="panel scenario">
      <div key={choice}>
        <h2>{active.title}</h2><p>{active.description}</p>
        {choice === 0 && <>
          <label>Bobot bahaya
            <select value={weight} onChange={event => setWeight(event.target.value)}>
              {data.lambda.map(item => <option key={item.lam} value={item.lam}>{item.lam.replace('.',',')}{item.lam === '2' ? ' · SAFERA' : item.lam === '0' ? ' · Tercepat' : ''}</option>)}
            </select>
          </label>
          <a className="primary" href="/uji-rute">Coba satu perjalanan <ArrowRight size={16} /></a>
        </>}
      </div>
      <div className="chart" aria-live="polite">
        <h2>Perubahan {active.metric}</h2>
        <strong key={choice + weight}>{active.change ? 'Turun ' + format(active.change,1) + '%' : 'Tetap'}</strong>
        {[100,100-active.change].map((num,i) => <div key={i}>
          <div className="row"><span>{i ? 'Setelah simulasi' : 'Kondisi awal (indeks)'}</span><b>{format(num,1)}</b></div>
          <div className="track"><div style={{transform:'scaleX(' + (num / 100) + ')'}} /></div>
        </div>)}
        <p>{active.note}</p>
      </div>
    </section>
  </>
}

const sources = [
  { icon: Map, name: 'Jaringan jalan', source: 'OpenStreetMap', link: 'https://www.openstreetmap.org/copyright' },
  { icon: MapPinned, name: 'Batas gampong', source: 'Cahya DSN · Lisensi', link: '/wilayah-LICENSE.txt' },
  { icon: Waypoints, name: 'Simulasi perjalanan', source: 'SAFERA dan Potensi Desa 2024' },
  { icon: FileChartColumn, name: 'Zona rawan dan paparan risiko', source: 'Paper SAFERA, subbab 3.4–3.8 dan 4.3–4.7' },
  { icon: BookOpen, name: 'Simulasi dampak', source: 'Paper SAFERA, lampiran 9 dan 10' },
]

export function Sources() {
  return <div className="main-grid research">
    <section className="panel">
      <h2>Studi Banda Aceh dan sekitarnya</h2>
      <dl>{sources.map(({ icon: Icon, name, source, link }) =>
        <div key={name}>
          <dt><Icon size={19} />{name}</dt>
          <dd>{link ? <a className="link" href={link}>{source}<ArrowUpRight size={15} /></a> : source}</dd>
        </div>)}</dl>
    </section>
    <section className="panel">
      <h2>Membaca hasil simulasi</h2>
      <p>Dasbor menggunakan simulasi 18.000 perjalanan pengemudi ojek online di Banda Aceh dan sekitarnya.</p>
      <p>Indeks paparan memperhitungkan jarak tempuh dan tingkat bahaya ruas yang dilalui. Penurunan indeks belum membuktikan penurunan jumlah kecelakaan.</p>
      <a className="primary" href="/uji-rute">Bandingkan dua rute <ArrowRight size={16} /></a>
    </section>
  </div>
}
