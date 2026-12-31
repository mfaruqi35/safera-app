import { useEffect, useState } from 'react'
import { warmApi } from './data'
import { ArrowRight, BookOpen, ChartColumn, Landmark, Route, Smartphone } from 'lucide-react'
import { accounts, signIn, type Role } from './accounts'
import SaferaBrand from './SaferaBrand'
import { ThemeToggle } from './ThemeToggle'
import LoginMap from './LoginMap'
import './Login.css'

export default function Login({ destination }: { destination: (role: Role) => string }) {
  const [failed, setFailed] = useState(false)
  useEffect(warmApi, [])

  function enter(role: Role) {
    try {
      signIn(role, destination(role))
    } catch {
      setFailed(true)
    }
  }

  return (
    <main className="login">
      <SaferaBrand />
      <div className="login-theme">
        <ThemeToggle />
      </div>
      <div className="login-intro">
        <h1>
          Keselamatan jalan <span>di Banda Aceh</span>
        </h1>
        <p>Pantau ruas rawan dan bandingkan risiko perjalanan pengemudi ojek online.</p>
        <div className="login-illustration">
          <LoginMap />
        </div>
      </div>
      <section className="login-panel" aria-labelledby="login-title">
        <h2 id="login-title">Pilih akun demo</h2>
        <p>Jelajahi dasbor tiap instansi tanpa kata sandi.</p>
        {(['Dishub', 'BPJS'] as const).map((role) => {
          const account = accounts[role]
          const Icon = role === 'Dishub' ? Landmark : ChartColumn
          return (
            <button type="button" key={role} onClick={() => enter(role)}>
              <Icon size={27} aria-hidden="true" />
              <span>
                <strong>{account.name}</strong>
                {account.description}
              </span>
              <ArrowRight size={21} aria-hidden="true" />
            </button>
          )
        })}
        {failed && (
          <p role="alert">Browser memblokir penyimpanan sesi. Izinkan penyimpanan situs lalu coba lagi.</p>
        )}
      </section>
      <div className="login-tools">
        <a href="/prototipe-mitra">
          <Smartphone size={18} aria-hidden="true" />
          Demo ANTAR
        </a>
        <a href="/uji-rute">
          <Route size={18} aria-hidden="true" />
          Uji SAFERA API
        </a>
        <a href="/api/docs">
          <BookOpen size={18} aria-hidden="true" />
          Dokumentasi API
        </a>
      </div>
      <div className="login-caption">
        Ilustrasi rute
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          Data studi © OpenStreetMap contributors
        </a>
      </div>
    </main>
  )
}
