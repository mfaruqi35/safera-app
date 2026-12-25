import { useEffect, useMemo, useState } from 'react'
import index from './regions.json'
import type { Road } from './data'

const names: Record<string, string> = index.names
const codes = Object.keys(names).sort((a,b) => names[a].localeCompare(names[b], 'id'))
const cities = codes.filter(code => code.length === 5).reverse()

function initialRegion() {
  const param = new URLSearchParams(location.search).get('wilayah')
  if (!param) return ''
  if (codes.includes(param)) return param
  // Support earlier overview URLs that used a Banda Aceh district name.
  return codes.find(code => code.startsWith('11.71.') && code.length === 8 && names[code] === param) ?? ''
}

export function useRegion(roads: Road[]) {
  const [code, setCode] = useState(initialRegion)
  const city = code.slice(0,5)
  const district = code.length >= 8 ? code.slice(0,8) : ''
  const village = code.length === 13 ? code : ''
  const filtered = useMemo(() => code ? roads.filter(road => {
    const id = index.byWay[road.properties.way]
    return index.villages[id]?.startsWith(code)
  }) : roads, [roads, code])

  useEffect(() => {
    const url = new URL(location.href)
    if (code) url.searchParams.set('wilayah', code)
    else url.searchParams.delete('wilayah')
    history.replaceState(null, '', url)
  }, [code])

  const levels = [
    { label: 'Kota / kabupaten', value: city, parent: '', placeholder: 'Semua wilayah', options: cities },
    ...(city ? [{ label: 'Kecamatan', value: district, parent: city, placeholder: 'Semua kecamatan',
      options: codes.filter(c => c.length === 8 && c.startsWith(city)) }] : []),
    ...(district ? [{ label: 'Gampong', value: village, parent: district, placeholder: 'Semua gampong',
      options: codes.filter(c => c.startsWith(district + '.')) }] : []),
  ]
  return { code, setCode, levels, roads: filtered, name: names[code], partial: city === '11.06' }
}

export type Region = ReturnType<typeof useRegion>
export function regionName(code: string) {
  return names[code]
}
