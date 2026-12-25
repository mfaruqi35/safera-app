import { useState } from 'react'
import { ArrowLeft, CheckCircle2, Play, RotateCcw } from 'lucide-react'
import { format, request, type Comparison, type Road } from './data'
import RoadMap from './RoadMap'

function Results({ result }: { result: Comparison }) {
  const reduction = result.reductionPct
  return <>
    <div className="row"><h2>Perbandingan rute</h2><span className="ok"><CheckCircle2 size={15} /> API aktif</span></div>
    <table className="comparison">
      <thead><tr><th>Metrik</th><th>Tercepat</th><th>SAFERA</th></tr></thead>
      <tbody>{[
        ['Waktu (menit)', result.fastest.seconds / 60, result.alternative.seconds / 60],
        ['Jarak (km)', result.fastest.km, result.alternative.km],
        ['Zona rawan (km)', result.fastest.hotKm, result.alternative.hotKm],
        ['Indeks paparan', result.fastest.risk, result.alternative.risk],
      ].map(([label, a, b], index) => <tr key={label}>
        <td>{label}</td><td>{format(Number(a), index === 3 ? 3 : 2)}</td>
        <td>{format(Number(b), index === 3 ? 3 : 2)}</td></tr>)}</tbody>
    </table>
    {(!result.fastest.complete || !result.alternative.complete) && <p>Data hotspot sebagian ruas belum tersedia.</p>}
    <div className="decision">
      <b>Rute bawaan · {result.selected === 'fastest' ? 'Tercepat' : 'SAFERA'}</b>
      <p>{reduction == null ? 'Persentase paparan tidak tersedia.' :
        'Paparan rute SAFERA ' + format(Math.abs(reduction), 1) + '% ' + (reduction >= 0 ? 'lebih rendah' : 'lebih tinggi') + '.'}
        {' '}Waktu tempuh SAFERA bertambah {format(result.delay)} detik ({format(result.extraPct, 2)}%). {result.reason}</p>
    </div>
  </>
}

export default function RouteTest({ roads }: { roads: Road[] }) {
  const [result, setResult] = useState<Comparison>()
  const [state, setState] = useState('idle')
  async function run() {
    setState('loading')
    setResult(undefined)
    try {
      setResult(await request<Comparison>('demo/routes', 'POST'))
      setState('done')
    } catch { setState('error') }
  }
  return <>
    <div className="main-grid test">
      <section className="panel map-panel">
        <div className="panel-title"><h2>{result ? 'Peta dua rute' : 'Konsentrasi paparan risiko'}</h2></div>
        <RoadMap roads={roads} result={result} />
      </section>
      <section className="panel runner" aria-live="polite">
        {result ? <Results result={result} /> : <>
          <h2>Contoh perjalanan</h2>
          <p>Gunakan satu contoh perjalanan di Banda Aceh untuk membandingkan rute tercepat dengan alternatif yang memperhitungkan bahaya jalan.</p>
          <p>API menghitung waktu, jarak, dan indeks paparan untuk kedua rute. Batas tambahan waktu untuk pemilihan otomatis adalah 3%.</p>
        </>}
        {state === 'error' && <p role="alert">Perhitungan gagal. Periksa koneksi ke API dan coba lagi.</p>}
        <button className="primary" disabled={state === 'loading'} onClick={run}>
          {result ? <RotateCcw size={17} /> : <Play size={17} />}
          {state === 'loading' ? 'Menghitung rute…' : state === 'error' ? 'Coba lagi' : result ? 'Jalankan ulang' : 'Jalankan contoh dari paper'}
        </button>
        <small>Simulasi graf dua arah dengan λ = 2, tanpa penalti jalan permukiman.</small>
      </section>
    </div>
    <a className="back" href="/"><ArrowLeft size={16} /> Kembali ke dasbor</a>
  </>
}
