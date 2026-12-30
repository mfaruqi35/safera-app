import {
  memo,
  useState,
  useRef,
  useEffect,
  type CSSProperties,
  type ReactNode,
} from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  RotateCcw,
  Route,
  PanelsTopLeft,
  Play,
  Pause,
  Expand,
  ZoomIn,
  Ellipsis,
  X,
} from 'lucide-react'
import { request, type Comparison } from './data'
import { categories, saveReport, sites, type RouteId } from './nearMiss'
import { routeLabels } from './AntarRoute'
import layout from './antar.json'
import './MitraDemo.css'
import './AntarMotion.css'

// Page 4 uses fixed coordinates. Layers share style records and image assets across frames.
type Link = [
  label: string,
  x: number,
  y: number,
  width: number,
  height: number,
  target: number,
  delay: number,
  duration: number,
]
type Frame = { title: string; root: number; links: Link[] }
type Layer = {
  style: number
  text?: string
  image?: string
  children?: number[]
}
const frames: Record<number, Frame> = layout.frames as unknown as Record<
  number,
  Frame
>
const layers: Layer[] = layout.layers
// Almost opaque panels already obscure the map. Avoid a second blur pass on these.
const styles: CSSProperties[] = (layout.styles as CSSProperties[]).map(
  (style) => {
    const bg = String(style.background)
    if (
      style.backdropFilter &&
      /^#[0-9a-f]{8}$/i.test(bg) &&
      parseInt(bg.slice(-2), 16) >= 220
    )
      return { ...style, backdropFilter: undefined, background: bg.slice(0, 7) }
    return style
  },
)
const query = new URLSearchParams(location.search)
const initial = Number(query.get('layar'))
const chooser = (route: RouteId, light: boolean) =>
  (route === 'alternative' ? 264 : 348) + (light ? 1266 : 0)
const isK3 = (id: number) => frames[id].title.includes('K3')
function viewport() {
  return { w: document.documentElement.clientWidth, h: document.documentElement.clientHeight }
}

function Artwork({
  id,
  data,
  choice,
}: {
  id: number
  data: Comparison
  choice: RouteId
}) {
  const title = frames[id].title
  const street = sites[choice].name.replace(/^Jalan /, 'Jl. ')
  const arrival = title.includes('Tiba')
  const trip = title.includes('cepat') ? data.fastest : data.alternative
  let ringLayer = 0
  const label = routeLabels(data)
  function draw(index: number, key: number): ReactNode {
    const item = layers[index]
    const style = styles[item.style]
    if (
      arrival &&
      style.width === '160px' &&
      style.height === '160px' &&
      ++ringLayer === 2
    ) {
      const angle = 360 * Math.min(1, trip.hotKm / Math.max(0.001, trip.km))
      return (
        <div
          key={key}
          style={{
            ...style,
            borderRadius: '50%',
            background:
              'conic-gradient(var(--orange) ' + angle + 'deg,transparent 0)',
            maskImage: 'radial-gradient(circle,transparent 66px,black 67px)',
          }}
        />
      )
    }
    if (item.text === 'Jl. Teuku Umar' && !isK3(id)) {
      const centered = style.left === '119px'
      return (
        <span
          key={key}
          style={{
            ...style,
            ...(centered
              ? { left: 0, width: '100%', textAlign: 'center' }
              : {}),
            fontSize: street.length > 19 ? '17px' : style.fontSize,
          }}
        >
          {street}
        </span>
      )
    }
    if (item.image)
      return <img key={key} style={style} src={'/antar/' + item.image} alt="" />
    if (item.text !== undefined)
      return (
        <span key={key} style={style}>
          {label(item.text)}
        </span>
      )
    const ripple =
      /Peluncuran|Identitas|Selamat datang|Beranda|Zona rawan/.test(title) &&
      style.width === style.height &&
      parseFloat(String(style.width)) >= 80 &&
      !!style.borderRadius &&
      !item.children
    const progress =
      style.top === '644px' && style.height === '7px' && style.width !== '320px'
    const isBar =
      style.height === '4px' &&
      style.left === '37px' &&
      style.top === '587px' &&
      style.width !== '312px'
    const width = isBar
      ? 312 *
        Math.min(
          1,
          data.alternative.hotKm / Math.max(data.fastest.hotKm, 0.001),
        )
      : undefined
    return (
      <div
        key={key}
        className={
          progress
            ? 'antar-progress'
            : ripple
              ? 'antar-wave'
              : isBar
                ? 'antar-meter'
                : undefined
        }
        style={width === undefined ? style : { ...style, width }}
      >
        {item.children?.map(draw)}
      </div>
    )
  }
  const root = layers[frames[id].root]
  const parts = root.children ?? []
  // Group contiguous Page 4 layers without changing their order or coordinates.
  // Only the pieces that actually move become separate compositor surfaces.
  const views: ReactNode[] = []
  for (let i = 0; i < parts.length;) {
    const style = styles[layers[parts[i]].style]
    let group = ''
    let end = i + 1
    if (style.width === '368px' && style.left === '11px') {
      group = 'sheet'
      while (
        end < parts.length &&
        parseFloat(String(styles[layers[parts[end]].style].top)) >= 380
      )
        end++
    } else if (style.width === '390px' && style.height === '380px') {
      group = 'path'
      end = i + 3 // route and its two map labels
    } else if (style.width === '360px' && style.height === '106px') {
      group = 'banner'
      end = i + 4
    } else if (i === 2 && /Identitas|Selamat datang/.test(title)) {
      group = 'identity'
      end = title.includes('Identitas') ? 6 : 7
    }
    views.push(
      group ? (
        <div key={i} className={'motion-' + group}>
          {parts.slice(i, end).map(draw)}
        </div>
      ) : (
        draw(parts[i], i)
      ),
    )
    i = end
  }
  return <div style={styles[root.style]}>{views}</div>
}

const Scene = memo(Artwork)
const assets = new Map<string, HTMLImageElement>()
function preload(id: number) {
  function visit(index: number) {
    const { image, children } = layers[index]
    if (image && !assets.has(image)) {
      const img = new Image()
      img.src = '/antar/' + image
      assets.set(image, img)
      void img.decode().catch(() => assets.delete(image))
    }
    children?.forEach(visit)
  }
  visit(frames[id].root)
}

function transition(from: number, to: number) {
  const title = frames[to].title
  const link = frames[from].links.find((l) => l[5] === to)
  const theme = frames[from].title.split('/')[1] === title.split('/')[1]
  if (theme) return 'blend'
  if (title.includes('Peluncuran')) return 'launch'
  if (title.includes('Identitas')) return 'identity'
  if (
    title.includes('Selamat datang') &&
    frames[from].title.includes('Identitas')
  )
    return 'welcome'
  if (
    title.includes('Navigasi') &&
    /Rute SAFERA|Rute tercepat/.test(frames[from].title)
  )
    return 'navigate'
  if (title.includes('Sinyal')) return 'signal'
  if (title.includes('Zona rawan')) return 'warning'
  if (title.includes('Analisis perjalanan')) return 'evaluate'
  if (/Order masuk|Tunda order|Indeks ruas|Beranda/.test(title)) return 'sheet'
  if (/Rute |Navigasi|Tiba/.test(title)) return 'blend'
  if (/Kembali|Beranda|Batal|Pulang/.test(link?.[0] ?? '')) return 'back'
  return 'rise'
}

function Screen({
  paused,
  id,
  data,
  choice,
}: {
  id: number
  data: Comparison
  choice: RouteId
  paused: boolean
}) {
  const [current, setCurrent] = useState(id)
  const [previous, setPrevious] = useState<number>()
  if (id !== current) {
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    setPrevious(!reduced && isK3(current) === isK3(id) ? current : undefined)
    setCurrent(id)
  }
  const motion = previous === undefined ? undefined : transition(previous, id)
  const duration =
    previous === undefined
      ? 0
      : (frames[previous].links.find((l) => l[5] === id)?.[7] ?? 300)
  useEffect(() => {
    if (previous === undefined || paused) return
    // Safety net if a media preference changes during an animation.
    const handle = window.setTimeout(
      () => setPrevious(undefined),
      duration + 200,
    )
    return () => clearTimeout(handle)
  }, [id, previous, duration, paused])
  useEffect(() => {
    const targets = new Set(frames[id].links.map((l) => l[5]))
    if (targets.has(264) || targets.has(1530))
      targets.add(chooser('fastest', frames[id].title.startsWith('Emerald')))
    targets.forEach(preload)
  }, [id])
  return (
    <>
      {[previous, id].map((n) =>
        n === undefined ? null : (
          <div
            className="antar-art"
            key={n}
            aria-hidden={n !== id}
            data-motion={n === id ? motion : undefined}
            data-exit={n !== id ? motion : undefined}
            onAnimationEnd={(event) => {
              if (n === id && event.target === event.currentTarget)
                setPrevious(undefined)
            }}
            style={{ animationDuration: duration + 'ms' }}
          >
            <Scene id={n} data={data} choice={choice} />
          </div>
        ),
      )}
    </>
  )
}

function guide(title: string, reason: string) {
  if (/Layar utama|Peluncuran|Identitas|Selamat datang/.test(title))
    return [
      'Mulai perjalanan',
      'Ketuk ikon ANTAR, lalu masuk sebagai mitra untuk mencoba perjalanan di Banda Aceh.',
    ]
  if (/Beranda|Order|Tunda|Indeks|Analisis/.test(title))
    return [
      'Terima pesanan',
      'Buka contoh pesanan. Saat kamu menerimanya, SAFERA membandingkan dua rute.',
    ]
  if (/Navigasi|Zona rawan/.test(title))
    return [
      'Di perjalanan',
      'Saat mendekati zona rawan, peringatan muncul otomatis dan waktu antar diperpanjang.',
    ]
  if (/Tiba|Lapor|Jeda|Aktivitas/.test(title))
    return [
      'Setelah berhenti',
      'Cek ringkasan perjalanan, ambil jeda, atau laporkan kejadian di jalan.',
    ]
  return ['Bandingkan rute', reason]
}

let inFlight: Promise<Comparison> | undefined
function loadDemoRoutes() {
  // StrictMode may subscribe twice while the first request is still pending.
  inFlight ??= request<Comparison>('demo/routes', 'POST').finally(() => {
    inFlight = undefined
  })
  return inFlight
}

// Auto-play follows the same Figma buttons as a driver. It never submits reports.
const demoActions = [
  'Buka ANTAR',
  'Masuk sebagai mitra',
  'Simulasikan order masuk',
  'Terima order',
  'Mulai navigasi',
]
type Playback = 'manual' | 'playing' | 'paused'
function routeFor(id: number) {
  if ([264, 1530, 772, 2038, 433, 1699].includes(id)) return 'alternative'
  if ([348, 1614, 820, 2086, 958, 2224].includes(id)) return 'fastest'
}

export default function MitraDemo() {
  const [size, setSize] = useState(viewport)
  const [playback, setPlayback] = useState<Playback>('manual')
  const [menu, setMenu] = useState(false)
  const [fit, setFit] = useState(false)
  const [hidden, setHidden] = useState(document.hidden)
  const [id, setId] = useState(frames[initial] ? initial : 13)
  const [data, setData] = useState<Comparison>()
  const [pending, setPending] = useState(false)
  const [attempt, retry] = useState(0)
  const firstLoad = useRef(true)
  const [error, setError] = useState('')
  const [choice, choose] = useState<RouteId>('fastest')
  const [receipt, setReceipt] = useState<ReturnType<typeof saveReport>>()
  const frame = frames[id]
  const light = frame.title.startsWith('Emerald')
  const wide = isK3(id)
  const desktop = size.w > 790 && size.h >= 585 && !wide
  const availableHeight = Math.max(120, size.h - (desktop ? 34 : 72))
  const boardScale = Math.min(size.w / 1280, availableHeight / 840, 1.3)
  const compactBoard = boardScale < 0.7
  const zoom = wide
    ? fit || !compactBoard
      ? boardScale
      : Math.max(0.82, boardScale)
    : Math.min(
        (size.w - (desktop ? 395 : 0)) / 390,
        availableHeight / 844,
        1.15,
      )
  const finished = /Tiba/.test(frame.title) && !/Transisi/.test(frame.title)
  const paused = hidden || menu || playback === 'paused'
  const active = !finished && playback !== 'manual'
  const playing = active && playback === 'playing'
  useEffect(() => {
    const change = () => {
      setHidden(document.hidden)
      if (!document.hidden) setSize(viewport())
    }
    document.addEventListener('visibilitychange', change)
    return () => document.removeEventListener('visibilitychange', change)
  }, [])
  useEffect(() => {
    const update = () => {
      const next = viewport()
      setSize(previous => previous.w === next.w && previous.h === next.h ? previous : next)
      setMenu(false)
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenu(false)
    }
    window.addEventListener('keydown', escape)
    window.addEventListener('resize', update)
    const observer = new ResizeObserver(update)
    observer.observe(document.documentElement)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', update)
      window.removeEventListener('keydown', escape)
    }
  }, [])
  useEffect(() => {
    let current = true
    loadDemoRoutes()
      .then((result) => {
        if (!current) return
        if (
          ![result.fastest, result.alternative].every(
            (r) => r && [r.seconds, r.km, r.hotKm].every(Number.isFinite),
          )
        )
          throw Error()
        setPending(false)
        setData(result)
        const route = query.get('rute')
        const selected =
          route === 'alternative' || route === 'fastest'
            ? route
            : result.selected
        if (firstLoad.current) choose(routeFor(initial) ?? selected)
        if (firstLoad.current && !frames[initial] && route)
          setId(chooser(selected, false))
        firstLoad.current = false
      })
      .catch(() => {
        if (current) {
          setPending(false)
          setError('API SAFERA belum bisa dihubungi.')
        }
      })
    return () => {
      current = false
    }
  }, [attempt])
  // Preserve the remaining time when the demo is paused, hidden or covered by its menu.
  const countdown = useRef<{ id: number; remaining: number } | null>(null)
  const timer = frame.links.find((link) => link[6] > 0)
  const recommended = data ? chooser(data.selected, light) : 0
  const autoAction =
    playing && !timer
      ? frame.links.find((link) => demoActions.includes(link[0]))
      : undefined

  useEffect(() => {
    if (paused || !recommended || error) return
    const action = timer ?? autoAction
    if (
      !action ||
      (pending && /Indeks ruas|Analisis perjalanan/.test(frame.title))
    )
      return
    const target = action[5]
    const next = target === 264 || target === 1530 ? recommended : target
    const delay = timer
      ? Math.max(timer[6], [2559, 2614].includes(target) ? 480 : 390)
      : action[0] === 'Buka ANTAR'
        ? 740
        : action[0] === 'Mulai navigasi'
          ? 3200
          : 1950
    const remaining =
      countdown.current?.id === id ? countdown.current.remaining : delay
    const start = performance.now()
    const handle = window.setTimeout(() => {
      if (action[0] === 'Terima order') {
        setPending(true)
        retry((n) => n + 1)
      }
      const route = routeFor(next)
      if (route) choose(route)
      setId(next)
    }, remaining)
    return () => {
      window.clearTimeout(handle)
      countdown.current = {
        id,
        remaining: Math.max(0, remaining - (performance.now() - start)),
      }
    }
  }, [timer, autoAction, id, paused, recommended, error, pending, frame.title])

  function go(next: number) {
    setMenu(false)
    setPlayback('manual')
    const route = routeFor(next)
    if (route) choose(route)
    setId(next)
  }
  function follow(link: Link) {
    const [name, , , , , target] = link
    if (name === 'Rute' && [348, 1614, 264, 1530].includes(id)) return
    setError('')
    const category = categories.find((c) => c === name)
    if (category) {
      try {
        setReceipt(saveReport(sites[choice], category, 'Prototipe mitra'))
      } catch {
        setError('Laporan gagal disimpan. Periksa penyimpanan tab ini.')
        return
      }
    }
    if (name === 'Terima order') {
      setPending(true)
      retry((n) => n + 1)
    }
    const useApi =
      name === 'Lihat rekomendasi' ||
      (name === 'Rute' && !/Model risiko|Batas 3%/.test(frame.title))
    go(useApi ? recommended : target)
  }
  function restart() {
    setPending(true)
    setReceipt(undefined)
    setError('')
    go(light ? 1279 : 13)
    retry((n) => n + 1)
  }
  const [heading, hint] = guide(frame.title, data?.reason ?? '')
  function play() {
    setMenu(false)
    if (!active) {
      countdown.current = null
      setReceipt(undefined)
      setId(light ? 1279 : 13)
      if (error) {
        setError('')
        setPending(true)
        retry((n) => n + 1)
      }
    }
    setPlayback(playing ? 'paused' : 'playing')
  }
  const playbackButton = (
    <button className="partner-play" onClick={play}>
      {playing ? (
        <Pause fill="currentColor" size={16} />
      ) : (
        <Play fill="currentColor" size={16} />
      )}
      {playing ? 'Jeda demo' : active ? 'Lanjutkan demo' : 'Putar demo'}
    </button>
  )
  const boardButton = (
    <button
      onClick={() => {
        setFit(false)
        go(wide ? (light ? 1358 : 92) : light ? 2367 : 1101)
      }}
    >
      <PanelsTopLeft size={17} />
      {wide ? 'Aplikasi mitra' : 'Dasbor K3'}
    </button>
  )
  const controls = (
    <>
      {(desktop || wide) && (
        <button onClick={restart}>
          <RotateCcw size={17} /> Ulangi demo
        </button>
      )}
      <button disabled={pending} onClick={() => go(recommended)}>
        <Route size={17} />
        Langsung pilih rute
      </button>
      {!wide && boardButton}
      <div className="partner-links">
        <a href="/uji-rute">
          Uji SAFERA API <ArrowUpRight size={14} />
        </a>
        <a
          href="https://www.figma.com/design/5W3nHHOFfjAY3onq2haacz/Untitled?node-id=78-12"
          target="_blank"
          rel="noreferrer"
        >
          Buka Figma <ArrowUpRight size={14} />
        </a>
      </div>
    </>
  )
  const exit = (
    <a href="/" className="partner-home">
      <ArrowLeft size={17} /> Kembali ke SAFERA
    </a>
  )
  if (!data)
    return (
      <main className="antar" role="status">
        {error || 'Memuat rute SAFERA…'}
        {error && (
          <button
            onClick={() => {
              setError('')
              retry((n) => n + 1)
            }}
          >
            Coba lagi
          </button>
        )}
      </main>
    )
  return (
    <main
      className={
        'antar' +
        (light ? ' emerald' : '') +
        (wide ? ' wide' : '') +
        (!desktop ? ' compact' : '')
      }
    >
      {desktop && (
        <div className="partner-aside">
          {exit}
          <div>
            <small>
              <i /> SIMULASI MITRA
            </small>
            <h1>
              <img
                src={
                  '/antar/' +
                  (light ? '783c1cb37f3c4a97' : '6fc92da8a7baf087') +
                  '.svg'
                }
                alt=""
              />
              ANTAR
            </h1>
            <div className="partner-guide" key={heading}>
              <strong>{heading}</strong>
              <p>{hint}</p>
            </div>
          </div>
          {playbackButton}
          {controls}
        </div>
      )}
      <div className={wide ? 'partner-board' : 'partner-stage'}>
        <section
          className="phone"
          inert={menu}
          data-paused={paused || undefined}
          aria-label={frame.title}
          style={{ zoom, width: wide ? 1280 : 390, height: wide ? 840 : 844 }}
        >
          <Screen id={id} data={data} choice={choice} paused={paused} />
          {frame.links.map((link, i) => {
            const [name, left, top, width, height, target, delay] = link
            if (delay) return null
            return (
              <button
                key={id + '-' + i}
                className="antar-hit"
                data-launch={name === 'Buka ANTAR' || undefined}
                disabled={(pending || !!error) && name === 'Lihat rekomendasi'}
                aria-label={
                  name === 'Pilih rute' || name.startsWith('+')
                    ? routeFor(target) === 'alternative'
                      ? 'Pilih rute SAFERA'
                      : 'Pilih rute tercepat'
                    : name
                }
                style={{ left, top, width, height }}
                onClick={() => follow(link)}
              />
            )
          })}
        </section>
      </div>
      {menu && (
        <button
          aria-label="Tutup menu"
          className="partner-scrim"
          onClick={() => setMenu(false)}
        />
      )}
      {!desktop && (
        <div className="partner-tools">
          {wide ? boardButton : playbackButton}
          {wide && compactBoard && (
            <button onClick={() => setFit((v) => !v)}>
              {fit ? <ZoomIn size={16} /> : <Expand size={16} />}
              {fit ? 'Perbesar' : 'Sesuaikan'}
            </button>
          )}
          {!wide && (
            <button aria-label="Ulangi demo" onClick={restart}>
              <RotateCcw size={18} />
            </button>
          )}
          <button
            aria-label="Menu demo"
            aria-expanded={menu}
            onClick={() => setMenu((v) => !v)}
          >
            {menu ? <X size={20} /> : <Ellipsis size={20} />}
          </button>
          {menu && (
            <div className="partner-popover">
              {exit}
              {controls}
            </div>
          )}
        </div>
      )}
      {receipt &&
        !wide &&
        frame.title.includes('Laporan') &&
        !frame.title.endsWith('Lapor') && (
          <a
            className="partner-result"
            href={'/?topik=near-miss&lokasi=' + choice}
          >
            {receipt.matches.length} laporan · Lihat di dasbor Dishub
          </a>
        )}
      {error && (
        <button
          className="partner-result"
          onClick={() => {
            setPending(true)
            setError('')
            retry((n) => n + 1)
          }}
        >
          {error} Coba lagi
        </button>
      )}
    </main>
  )
}
