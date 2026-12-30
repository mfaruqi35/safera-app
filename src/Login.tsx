import { useState } from 'react'
import { ArrowRight, BookOpen, ChartColumn, Landmark, Route, ShieldCheck, Smartphone } from 'lucide-react'
import { accounts, signIn, type Role } from './accounts'
import streets from './assets/banda-aceh.svg'
import './Login.css'

export default function Login({ destination }: { destination: (role: Role) => string }) {
  const [failed, setFailed] = useState(false)

  function enter(role: Role) {
    try {
      signIn(role, destination(role))
    } catch {
      setFailed(true)
    }
  }

  return <main className="login">
    <div className="login-cover">
      <img src={streets} width="900" height="820" fetchPriority="high" alt="" />
      <div className="login-brand"><ShieldCheck size={36} />SAFERA</div>
      <div className="login-intro">
        <p>Keselamatan jalan<br />di Banda Aceh</p>
        <span>Pantau ruas rawan dan bandingkan risiko perjalanan pengemudi ojek online.</span>
      </div>
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
        © OpenStreetMap contributors
      </a>
    </div>
    <section aria-labelledby="login-title">
      <h1 id="login-title">Pilih akun demo</h1>
      <p>Jelajahi dasbor tiap instansi tanpa kata sandi.</p>
      {(['Dishub', 'BPJS'] as const).map(role => {
        const account = accounts[role]
        const Icon = role === 'Dishub' ? Landmark : ChartColumn
        return <button type="button" key={role} onClick={() => enter(role)}>
          <Icon size={28} aria-hidden="true" />
          <span><strong>{account.name}</strong>{account.description}</span>
          <ArrowRight size={22} aria-hidden="true" />
        </button>
      })}
      {failed && <p role="alert">Browser memblokir penyimpanan sesi. Izinkan penyimpanan situs lalu coba lagi.</p>}
      <div className="login-tools">
        <a href="/prototipe-mitra"><Smartphone size={19} />Demo ANTAR</a>
        <a href="/uji-rute"><Route size={19} />Uji SAFERA API</a>
        <a href="http://127.0.0.1:8017/docs"><BookOpen size={19} />Dokumentasi API</a>
      </div>
    </section>
  </main>
}
