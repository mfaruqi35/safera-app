import { format, type Comparison } from './data'

function duration(seconds: number, long = false) {
  const s = Math.round(seconds)
  return (
    Math.floor(s / 60) +
    (long ? ' menit ' : ' mnt ') +
    (s % 60) +
    (long ? ' detik' : ' dtk')
  )
}

// Bind Page 4's route labels to one comparison, including the arrival screens.
export function routeLabels(result: Comparison) {
  const { fastest: f, alternative: a, reductionPct } = result
  const km = (value: number) => format(value, 1) + ' km'
  const delay = format(result.delay) + ' detik'
  const reduction =
    reductionPct === null
      ? 'Skor risiko belum tersedia.'
      : 'Skor risiko ' +
        format(Math.abs(reductionPct)) +
        '% lebih ' +
        (reductionPct >= 0 ? 'rendah' : 'tinggi') +
        ' di simulasi ini.'
  const values: Record<string, string> = {
    '10 mnt 48 dtk': duration(a.seconds),
    '10 mnt 30 dtk': duration(f.seconds),
    '10 menit 48 detik': duration(a.seconds, true),
    '10 menit 30 detik': duration(f.seconds, true),
    '5,4 km': km(a.km),
    '6,9 km': km(f.km),
    '0,3 km': km(a.hotKm),
    '3,9 km': km(f.hotKm),
    '300 m': format(a.hotKm * 1000) + ' m',
    '3,6 km': km(Math.abs(f.hotKm - a.hotKm)),
    '18 detik': delay,
    'Skor risiko 49% lebih rendah di simulasi ini.': reduction,
    'Lebih sedikit jalan rawan':
      a.hotKm < f.hotKm ? 'Lebih sedikit jalan rawan' : 'Rute alternatif',
    'Risiko lebih rendah':
      reductionPct && reductionPct > 0
        ? 'Risiko lebih rendah'
        : 'Perbandingan risiko',
  }
  const pattern = new RegExp(
    Object.keys(values)
      .map((k) => k.replaceAll('.', '\\.'))
      .join('|'),
    'g',
  )
  return (text: string) => text.replace(pattern, (key) => values[key])
}
