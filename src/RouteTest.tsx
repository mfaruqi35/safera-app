import { useState } from 'react'
import ServerWait from './ServerWait'
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  MapPinCheck,
  RotateCcw,
  Route,
  ShieldCheck,
  Smartphone,
  TriangleAlert,
} from 'lucide-react'
import { format, request, type Comparison, type Road } from './data'
import RoadMap from './RoadMap'
import './RouteTest.css'

function travelTime(seconds: number) {
  const value = Math.round(seconds)
  return Math.floor(value / 60) + ' mnt ' + (value % 60) + ' dtk'
}

function difference(value: number, digits: number) {
  const sign = value > 0 ? '+' : value < 0 ? '−' : ''
  return sign + format(Math.abs(value), digits)
}

function Scenario() {
  return (
    <>
      <div className="route-scenario">
        <code>
          <b>POST</b> /api/demo/routes
        </code>
        <h2>Perjalanan di Banda Aceh</h2>
        <p>
          Bandingkan rute tercepat dan rute SAFERA untuk perjalanan yang sama.
        </p>
      </div>
      <div className="route-conditions">
        <h3>Kapan SAFERA memilih rute alternatif?</h3>
        <ul>
          <li>
            <TriangleAlert size={18} />
            Rute tercepat melewati zona rawan.
          </li>
          <li>
            <ShieldCheck size={18} />
            Indeks paparan alternatif lebih rendah.
          </li>
          <li>
            <Clock3 size={18} />
            <span>
              Tambahan waktu maksimal <b>3%</b>.
            </span>
          </li>
        </ul>
      </div>
    </>
  )
}

function Results({
  result,
  current,
}: {
  result: Comparison
  current: boolean
}) {
  const { fastest, alternative, reductionPct, selected, delay, extraPct } =
    result
  return (
    <div className="route-results">
      <div className="row">
        <h2>Perbandingan rute</h2>
        {current && (
          <span className="route-status">
            <CheckCircle2 size={15} /> API aktif
          </span>
        )}
      </div>
      <p>Rute SAFERA dibanding rute tercepat</p>
      <dl className="route-changes">
        <div>
          <dt>Indeks paparan</dt>
          <dd className={(reductionPct ?? 0) < 0 ? 'above-limit' : undefined}>
            {reductionPct == null ? (
              <small>Belum tersedia</small>
            ) : (
              difference(-reductionPct, 1) + '%'
            )}
          </dd>
        </div>
        <div>
          <dt>Waktu tempuh</dt>
          <dd className={extraPct > 3 ? 'above-limit' : undefined}>
            {difference(delay, 1)} dtk
          </dd>
        </div>
      </dl>
      <table aria-label="Perbandingan rute">
        <thead>
          <tr>
            <th scope="col">Metrik</th>
            <th scope="col">Tercepat</th>
            <th scope="col">SAFERA</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Waktu tempuh</th>
            <td>{travelTime(fastest.seconds)}</td>
            <td>{travelTime(alternative.seconds)}</td>
          </tr>
          <tr>
            <th scope="row">Jarak</th>
            <td>{format(fastest.km, 2)} km</td>
            <td>{format(alternative.km, 2)} km</td>
          </tr>
          <tr>
            <th scope="row">Zona rawan</th>
            <td>{format(fastest.hotKm, 2)} km</td>
            <td>{format(alternative.hotKm, 2)} km</td>
          </tr>
          <tr>
            <th scope="row">Indeks paparan</th>
            <td>{format(fastest.risk, 3)}</td>
            <td>{format(alternative.risk, 3)}</td>
          </tr>
        </tbody>
      </table>
      {(!fastest.complete || !alternative.complete) && (
        <p>Data zona rawan sebagian ruas belum tersedia.</p>
      )}
      <div className="route-decision">
        <b>
          <MapPinCheck size={18} />
          Rute bawaan · {selected === 'fastest' ? 'Tercepat' : 'SAFERA'}
        </b>
        <p>
          Selisih waktu {difference(extraPct, 2)}%. {result.reason}
        </p>
      </div>
    </div>
  )
}

export default function RouteTest({ roads }: { roads: Road[] }) {
  const [result, setResult] = useState<Comparison>()
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>(
    'idle',
  )
  const loading = state === 'loading'
  const ActionIcon = loading ? LoaderCircle : result ? RotateCcw : Route
  let action = result ? 'Jalankan ulang' : 'Bandingkan rute'
  if (state === 'error') action = 'Coba lagi'
  if (loading) action = result ? 'Menghitung…' : 'Menghitung rute…'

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
    <div className="route-test">
      <div className="route-layout">
        <section className="panel map-panel">
          <div className="panel-title row">
            <h2>{result ? 'Peta dua rute' : 'Peta paparan risiko'}</h2>
            <small>{format(roads.length)} ruas jalan</small>
          </div>
          <RoadMap roads={roads} result={result} />
        </section>
        <section className="panel route-runner" aria-live="polite">
          {result ? (
            <Results result={result} current={state === 'done'} />
          ) : (
            <Scenario />
          )}
          {loading && <ServerWait label="" />}
          {state === 'error' && (
            <p role="alert">
              Perhitungan gagal. Periksa koneksi ke API dan coba lagi.
              {result && ' Peta dan angka masih menampilkan hasil sebelumnya.'}
            </p>
          )}
          <div className="route-actions">
            <button
              className={result ? 'route-repeat' : 'primary'}
              disabled={loading}
              onClick={run}
            >
              <ActionIcon
                className={loading ? 'route-spinner' : undefined}
                size={18}
              />
              {action}
            </button>
            {result && (
              <a
                className="primary"
                href={'/prototipe-mitra?rute=' + result.selected}
              >
                <Smartphone size={18} />
                Coba di ANTAR
              </a>
            )}
          </div>
        </section>
      </div>
      <div className="route-links">
        <a href="/">
          <ArrowLeft size={16} />
          Kembali ke SAFERA
        </a>
        <small>
          Simulasi graf dua arah dengan λ = 2, tanpa penalti jalan permukiman.
        </small>
        <a href="/api/docs">
          <BookOpen size={16} />
          Dokumentasi API
        </a>
      </div>
    </div>
  )
}
