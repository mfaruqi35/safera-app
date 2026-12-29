import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowUpRight, CheckCircle2, Clock3, MapPin, Route, ShieldCheck, Smartphone, TriangleAlert } from 'lucide-react'
import fastestMap from './assets/mitra-fastest.svg'
import saferMap from './assets/mitra-alternative.svg'
import { activeRole } from './accounts'
import { categories, r6, reportTime, saveReport, sites, type Category } from './nearMiss'
import './MitraDemo.css'

const figma = 'https://www.figma.com/proto/wvgEufXq2eRhFzon7azRAN/SAFERA?page-id=13-1840&node-id=13-1841&starting-point-node-id=13-1841&scaling=scale-down'
const routes = {
  fastest: {
    name: 'Tercepat', time: '10 mnt 28 dtk', distance: '6,90 km',
    hotspot: '3,92 km', exposure: '56,8%', map: fastestMap,
  },
  alternative: {
    name: 'SAFERA', time: '10 mnt 50 dtk', distance: '5,40 km',
    hotspot: '0,29 km', exposure: '5,3%', map: saferMap,
  },
} as const

type Choice = keyof typeof routes
type Phase = 'route' | 'travel' | 'summary' | 'report' | 'sent' | 'skipped'

const steps = [
  { id: 'route', label: 'Pilih rute', title: 'SAFERA menilai dua rute dari mitra.',
    body: 'Alternatif SAFERA menurunkan paparan risiko. API memilih rute bawaan berdasarkan ambang tambahan waktu 3%.' },
  { id: 'travel', label: 'Zona rawan', title: 'Peringatan muncul saat memasuki zona rawan.',
    body: 'Aturan R3 memicu peringatan visual dan pelonggaran tenggat antar. Pada simulasi ini peringatan tampil otomatis.' },
  { id: 'summary', label: 'Ringkasan kerja', title: 'Ringkasan tampil setelah pengemudi berhenti.',
    body: 'Aturan R4 mengingatkan pengemudi mengambil jeda 15 menit setelah berkendara 4 jam tanpa jeda. Durasi kerja merupakan ilustrasi.' },
  { id: 'report', label: 'Near-miss', title: 'Satu ketukan mengirim laporan contoh.',
    body: 'Lokasi mengikuti rute yang dipilih. Jika ada sedikitnya tiga laporan dalam radius 100 meter selama 30 hari, aturan R6 menandai lokasi untuk inspeksi Dishub.' },
] as const

function RouteImage({ choice }: { choice: Choice }) {
  return <figure className="mitra-map">
    <img src={routes[choice].map} width={354} height={244} alt="Peta jaringan jalan Banda Aceh dengan rute tercepat biru dan rute SAFERA hijau" />
    <figcaption><span className="fast-key">Tercepat</span><span className="safer-key">SAFERA</span>
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a></figcaption>
  </figure>
}

export default function MitraDemo() {
  const [phase, setPhase] = useState<Phase>('route')
  const [choice, setChoice] = useState<Choice>(() =>
    new URLSearchParams(location.search).get('rute') === 'alternative' ? 'alternative' : 'fastest')
  const [receipt, setReceipt] = useState<ReturnType<typeof saveReport>>()
  const [reportStarted, setReportStarted] = useState(0)
  const [error, setError] = useState('')
  const screen = useRef<HTMLDivElement>(null)
  const previousPhase = useRef<Phase>(phase)
  const route = routes[choice]
  const site = sites[choice]
  const street = site.name.replace(/^Jalan /, 'Jl. ')
  const role = activeRole()
  const step = phase === 'sent' || phase === 'report' ? 3 : phase === 'skipped' ? 2 :
    steps.findIndex(item => item.id === phase)

  useEffect(() => {
    if (phase !== 'travel') return
    const timer = window.setTimeout(() => setPhase('summary'), 8000)
    return () => window.clearTimeout(timer)
  }, [phase])

  useEffect(() => {
    if (previousPhase.current === phase) return
    previousPhase.current = phase
    screen.current?.querySelector<HTMLElement>('h2')?.focus()
  }, [phase])

  function restart() {
    setPhase('route')
    setChoice('fastest')
    setReceipt(undefined)
    setError('')
  }

  function send(category: Category) {
    try {
      setReceipt(saveReport(site, category, 'Prototipe mitra'))
      setPhase('sent')
      setError('')
    } catch {
      setError('Laporan belum tersimpan. Periksa penyimpanan tab ini lalu pilih lagi kategorinya.')
    }
  }

  return <div className="mitra-demo">
    <header className="mitra-topbar">
      <a className="mitra-brand" href="/"><ShieldCheck size={27} /> SAFERA</a>
      <a href="/" className="mitra-back"><ArrowLeft size={17} /> Kembali ke website</a>
    </header>
    <main className="mitra-layout">
      <div className="mitra-intro">
        <p className="mitra-label"><Smartphone size={17} /> Prototipe aplikasi mitra</p>
        <h1>SAFERA di ponsel pengemudi</h1>
        <p>Coba alur dari memilih rute sampai melaporkan kejadian nyaris celaka di aplikasi mitra fiktif Laju Mitra.</p>
        <div className="mitra-intro-links">
          <a className="mitra-figma" href={figma} target="_blank" rel="noreferrer">Buka prototipe Figma <ArrowUpRight size={16} /></a>
          <a href="/uji-rute"><Route size={17} /> Uji SAFERA API</a>
        </div>
      </div>

      <section className="mitra-phone" aria-label="Simulasi ponsel pengemudi">
        <div className="mitra-phone-head">
          <strong>Laju Mitra</strong>
          <span>{phase === 'route' ? 'Pengantaran · Studi Banda Aceh' : phase === 'travel' ? 'Navigasi · ' + route.name : 'Pengemudi sudah berhenti'}</span>
        </div>
        <div className="mitra-screen" aria-live="polite" ref={screen}>
          {phase === 'route' && <>
            <h2 tabIndex={-1}>Pilih rute pengantaran</h2>
            <RouteImage choice={choice} />
            <div className="mitra-options" role="group" aria-label="Pilihan rute">
              {(['fastest', 'alternative'] as const).map(id => <button type="button" key={id}
                className={'mitra-route ' + id} aria-pressed={choice === id} onClick={() => setChoice(id)}>
                <span className="mitra-route-head"><b>{routes[id].name}{choice === id && ' · Dipilih'}</b><strong>{routes[id].time}</strong></span>
                <span>{routes[id].distance} · {routes[id].hotspot} di zona rawan</span>
                {id === 'alternative' && <strong className="mitra-risk">49,3% paparan lebih rendah</strong>}
              </button>)}
            </div>
            <p className="mitra-note">Tambahan 22 detik (3,55%) melebihi batas otomatis 3%. Rute tercepat menjadi bawaan.</p>
            <button className="mitra-primary" onClick={() => setPhase('travel')}>Gunakan rute ini</button>
          </>}
          {phase === 'travel' && <>
            <h2 tabIndex={-1}>Dalam perjalanan</h2>
            <RouteImage choice={choice} />
            <div className="mitra-warning">
              <h3><TriangleAlert size={21} /> Zona rawan di depan</h3>
              <strong>{street}</strong>
              <p>Tenggat waktu antar dilonggarkan. Kecepatan disarankan di bawah 40 km/jam.</p>
            </div>
            <b>Tetap fokus ke jalan.</b>
            <p className="mitra-note">Simulasi peringatan visual dari aturan R3. Tampilan berlanjut otomatis setelah 8 detik.</p>
          </>}
          {phase === 'summary' && <>
            <h2 tabIndex={-1}>Order selesai</h2>
            <section className="mitra-card">
              <p className="mitra-note">Perjalanan · {route.name}</p>
              <strong className="mitra-trip">{route.distance} / {route.time}</strong>
              <p>Jarak di zona rawan {route.hotspot}</p>
              <b className="mitra-risk">{route.exposure} dari jarak perjalanan</b>
            </section>
            <section className="mitra-card">
              <h3>Ringkasan kerja hari ini</h3>
              <strong className="mitra-hours">4 jam 00 menit</strong>
              <p className="mitra-note">Contoh durasi berkendara tanpa jeda</p>
            </section>
            <div className="mitra-rest"><Clock3 size={22} /><div><h3>Ambil jeda 15 menit</h3><p>Insentif harian tetap aman sesuai skenario R4.</p></div></div>
            <h3>Ada kejadian nyaris celaka?</h3>
            <button className="mitra-primary" onClick={() => {
              setReportStarted(Date.now())
              setPhase('report')
            }}>Laporkan kejadian</button>
            <button className="mitra-secondary" onClick={() => setPhase('skipped')}>Tidak ada kejadian</button>
          </>}
          {phase === 'report' && <>
            <h2 tabIndex={-1}>Laporan near-miss</h2>
            <section className="mitra-card">
              <p className="mitra-note"><MapPin size={16} /> Lokasi kejadian (contoh)</p>
              <h3>{street}</h3><p>{reportTime.format(reportStarted)} WIB · Lokasi berdasarkan rute tadi</p>
            </section>
            <h3>Apa yang terjadi?</h3>
            <p className="mitra-note">Pilih satu kategori untuk mengirim laporan simulasi.</p>
            {categories.map(category => <button className="mitra-category" key={category} onClick={() => send(category)}>
              {category}<ArrowUpRight size={16} /></button>)}
            {error && <p className="mitra-warning" role="alert">{error}</p>}
            <button className="mitra-secondary" onClick={() => { setError(''); setPhase('summary') }}>Batal</button>
          </>}
          {phase === 'sent' && receipt && <>
            <h2 tabIndex={-1}>Laporan diterima</h2>
            <div className="mitra-rest"><CheckCircle2 size={26} /><div>
              <h3>Terima kasih sudah melapor.</h3>
              <p>{receipt.matches[0].category} · {street}</p>
              <p>{reportTime.format(receipt.matches[0].time)} WIB</p>
            </div></div>
            <section className="mitra-card">
              <p className="mitra-note">Skenario aturan R6</p>
              <strong className="mitra-hours">{receipt.matches.length} laporan</strong>
              <p>Dalam radius {r6.radius} meter selama {r6.days} hari terakhir. {receipt.flagged
                ? 'Lokasi ditandai untuk inspeksi Dishub.' : 'Ambang inspeksi belum tercapai.'}</p>
            </section>
            <p className="mitra-note">Laporan simulasi hanya tersimpan di tab ini.</p>
            {role !== 'BPJS' && <a className="mitra-secondary" href={'/?topik=near-miss&lokasi=' + choice}>
              {role ? 'Lihat di dasbor Dishub' : 'Masuk sebagai Dishub untuk melihat laporan'}
            </a>}
            <button className="mitra-primary" onClick={restart}>Selesai · Mulai ulang</button>
          </>}
          {phase === 'skipped' && <>
            <h2 tabIndex={-1}>Perjalanan selesai</h2>
            <div className="mitra-rest"><CheckCircle2 size={26} /><div><h3>Terima kasih.</h3><p>Ambil jeda sebelum menerima order berikutnya.</p></div></div>
            <button className="mitra-primary" onClick={restart}>Mulai ulang demo</button>
          </>}
        </div>
        <div className="mitra-phone-foot">Contoh aplikasi mitra · Modul SAFERA</div>
      </section>

      <section className="mitra-explain" aria-labelledby="mitra-explain-title">
        <p className="mitra-label">Alur integrasi</p>
        <h2 id="mitra-explain-title">{steps[step].title}</h2>
        <p>{steps[step].body}</p>
        <ol>{steps.map((item,i) => <li key={item.id} aria-current={step === i ? 'step' : undefined}>
          <span>{i+1}</span><b>{item.label}</b>
        </li>)}</ol>
        {phase === 'travel' && <button className="mitra-explain-action" onClick={() => setPhase('summary')}>Selesaikan perjalanan simulasi</button>}
        {phase === 'sent' && receipt && <div className="mitra-r6" role="status">
          <b>{receipt.matches.length} laporan contoh di {street}</b>
          <p>{receipt.flagged ? 'Dishub dapat membuka penanda di peta dan memilih tindak lanjut.'
            : 'Penanda inspeksi akan muncul setelah ada tiga laporan di lokasi ini.'}</p>
        </div>}
        <p className="mitra-disclosure">Angka rute berasal dari contoh paper dan hasil API lokal. Peringatan, jam kerja, dan laporan kejadian merupakan skenario simulasi.</p>
      </section>
    </main>
  </div>
}
