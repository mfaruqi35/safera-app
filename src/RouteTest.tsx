import { useState } from 'react'
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Play,
  RotateCcw,
  Smartphone,
} from 'lucide-react'
import { format, request, type Comparison, type Road } from './data'
import RoadMap from './RoadMap'
import './RouteTest.css'

function travelTime(seconds: number) {
  const value = Math.round(seconds)
  return Math.floor(value / 60) + ' mnt ' + (value % 60) + ' dtk'
}

function Results({ result }: { result: Comparison }) {
  const { fastest, alternative, reductionPct, selected } = result
  return (
    <>
      <div className="row">
        <h2>Perbandingan rute</h2>
        <span className="ok">
          <CheckCircle2 size={15} /> API aktif
        </span>
      </div>
      <table className="comparison">
        <thead>
          <tr>
            <th>Metrik</th>
            <th>Tercepat</th>
            <th>SAFERA</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Waktu tempuh</td>
            <td>{travelTime(fastest.seconds)}</td>
            <td>{travelTime(alternative.seconds)}</td>
          </tr>
          <tr>
            <td>Jarak</td>
            <td>{format(fastest.km, 2)} km</td>
            <td>{format(alternative.km, 2)} km</td>
          </tr>
          <tr>
            <td>Zona rawan</td>
            <td>{format(fastest.hotKm, 2)} km</td>
            <td>{format(alternative.hotKm, 2)} km</td>
          </tr>
          <tr>
            <td>Indeks paparan</td>
            <td>{format(fastest.risk, 3)}</td>
            <td>{format(alternative.risk, 3)}</td>
          </tr>
        </tbody>
      </table>
      {(!fastest.complete || !alternative.complete) && (
        <p>Data zona rawan sebagian ruas belum tersedia.</p>
      )}
      <div className="decision">
        <b>Rute bawaan · {selected === 'fastest' ? 'Tercepat' : 'SAFERA'}</b>
        <p>
          {reductionPct == null
            ? 'Persentase paparan tidak tersedia.'
            : 'Indeks paparan rute SAFERA ' +
              format(Math.abs(reductionPct), 1) +
              '% ' +
              (reductionPct >= 0 ? 'lebih rendah' : 'lebih tinggi') +
              '.'}{' '}
          Waktu tempuh bertambah {format(result.delay)} detik (
          {format(result.extraPct, 2)}%). {result.reason}
        </p>
      </div>
      <a className="primary" href={'/prototipe-mitra?rute=' + selected}>
        <Smartphone size={18} />
        Coba di ANTAR
      </a>
    </>
  )
}

export default function RouteTest({ roads }: { roads: Road[] }) {
  const [result, setResult] = useState<Comparison>()
  const [state, setState] = useState('idle')
  async function run() {
    setState('loading')
    try {
      setResult(await request<Comparison>('demo/routes', 'POST'))
      setState('done')
    } catch {
      setState('error')
    }
  }
  return (
    <>
      <div className="main-grid test">
        <section className="panel map-panel">
          <div className="panel-title">
            <h2>{result ? 'Peta dua rute' : 'Konsentrasi paparan risiko'}</h2>
          </div>
          <RoadMap roads={roads} result={result} />
        </section>
        <section className="panel runner" aria-live="polite">
          {state === 'done' && result ? (
            <Results result={result} />
          ) : (
            <>
              <code>
                <b>POST</b> /api/demo/routes
              </code>
              <h2>Perjalanan di Banda Aceh</h2>
              <p>
                Bandingkan rute tercepat dan rute SAFERA dari titik awal ke
                tujuan yang sama.
              </p>
              <p>
                SAFERA memilih alternatif jika rute tercepat melewati zona
                rawan, indeks paparan turun, dan waktu tempuh bertambah maksimal{' '}
                <strong>3%</strong>.
              </p>
            </>
          )}
          {state === 'error' && (
            <p role="alert">
              Perhitungan gagal. Periksa koneksi ke API dan coba lagi.
            </p>
          )}
          <button
            className={result && state === 'done' ? 'rerun' : 'primary'}
            disabled={state === 'loading'}
            onClick={run}
          >
            {result ? <RotateCcw size={17} /> : <Play size={17} />}
            {state === 'loading'
              ? 'Menghitung rute…'
              : state === 'error'
                ? 'Coba lagi'
                : result
                  ? 'Jalankan ulang'
                  : 'Bandingkan rute'}
          </button>
          <small>
            Simulasi graf dua arah dengan λ = 2, tanpa penalti jalan permukiman.
          </small>
        </section>
      </div>
      <div className="test-links">
        <a href="/">
          <ArrowLeft size={16} />
          Kembali ke SAFERA
        </a>
        <a href="http://127.0.0.1:8017/docs">
          <BookOpen size={16} />
          Dokumentasi API
        </a>
      </div>
    </>
  )
}
