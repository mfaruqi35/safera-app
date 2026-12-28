import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { format, type Summary } from './data'

export function Scenarios({ data }: { data: Summary }) {
  const [choice,setChoice] = useState(0)
  const [weight,setWeight] = useState('2')
  const row = data.lambda.find(item => item.lam === weight)!
  const options = [
    { name:'Pemilihan rute', title:'Rute sadar risiko', description:'Simulasi lalu lintas lancar.',
      change:row.dr_pct, metric:'indeks paparan perjalanan',
      note:weight === '0' ? 'Rute tercepat menjadi acuan perbandingan.' : 'Rata-rata waktu tempuh bertambah ' + format(row.dt_s,1) + ' detik (' + format(row.dt_pct,1) + '%) dibandingkan rute tercepat.' },
    { name:'Rekayasa jalan', title:'Kecepatan turun 10 km/jam di zona rawan',
      description:'Penelitian memodelkan penurunan kecepatan melalui rekayasa jalan di ruas zona rawan.',
      change:data.engineering_minus10_fatal_pct, metric:'indeks kecelakaan fatal',
      note:'Pada skenario ini indeks cedera juga diperkirakan turun ' + format(data.engineering_minus10_injury_pct,1) + '%.' },
    { name:'Kebijakan kerja', title:'Kecepatan rata-rata turun 5%',
      description:'Model mengasumsikan pengaturan tenggat dan jam kerja dapat mengurangi tekanan untuk berkendara cepat.',
      change:data.admin_minus5pct_fatal, metric:'indeks kecelakaan fatal',
      note:'Estimasi ini bergantung pada asumsi bahwa kecepatan rata-rata benar-benar turun 5%.' },
  ]
  const active = options[choice]
  return <>
    <div className="tabs">{options.map((item,i) => <button key={item.name} aria-pressed={choice === i}
      onClick={() => setChoice(i)}>{item.name}</button>)}</div>
    <section className="panel scenario">
      <div>
        <h2>{active.title}</h2><p>{active.description}</p>
        {choice === 0 && <>
          <label>Bobot bahaya
            <select value={weight} onChange={event => setWeight(event.target.value)}>
              {data.lambda.map(item => <option key={item.lam} value={item.lam}>{item.lam.replace('.',',')}{item.lam === '2' ? ' · SAFERA' : item.lam === '0' ? ' · Tercepat' : ''}</option>)}
            </select>
          </label>
          <a className="link" href="/uji-rute">Coba satu perjalanan <ArrowRight size={16} /></a>
        </>}
      </div>
      <div className="chart">
        <h2>Perubahan {active.metric}</h2>
        <strong>{active.change ? 'Turun ' + format(active.change,1) + '%' : 'Tetap'}</strong>
        {[100,100-active.change].map((num,i) => <div key={i}>
          <div className="row"><span>{i ? 'Setelah simulasi' : 'Kondisi awal (indeks)'}</span><b>{format(num,1)}</b></div>
          <div className="track"><div style={{width:num+'%'}} /></div>
        </div>)}
        <p>{active.note}</p>
      </div>
    </section>
  </>
}

export function Sources() {
  return <section className="panel table-panel">
    <h2>Studi Banda Aceh dan sekitarnya</h2>
    <table>
      <thead><tr><th>Data</th><th>Sumber</th></tr></thead>
      <tbody>
        <tr><td>Jaringan jalan</td><td>OpenStreetMap</td></tr>
        <tr><td>Batas gampong</td><td><a className="link" href="/wilayah-LICENSE.txt">Cahya DSN · Lisensi</a></td></tr>
        <tr><td>Simulasi perjalanan</td><td>SAFERA dan Potensi Desa 2024</td></tr>
        <tr><td>Zona rawan dan paparan risiko</td><td>Paper SAFERA, subbab 3.4–3.8 dan 4.3–4.7</td></tr>
        <tr><td>Simulasi dampak</td><td>Paper SAFERA, lampiran 9 dan 10</td></tr>
      </tbody>
    </table>
  </section>
}
