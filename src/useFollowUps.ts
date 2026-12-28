import { useEffect, useState } from 'react'
import { activeRole } from './accounts'

const key = 'safera.followups.v1'
export const kinds = ['Inspeksi lapangan', 'Evaluasi rambu', 'Evaluasi marka jalan', 'Evaluasi kecepatan'] as const
export const statuses = ['Direncanakan', 'Dalam proses', 'Selesai'] as const

export type Fields = {
  kind: typeof kinds[number]
  status: typeof statuses[number]
  date: string
  notes: string
}
export type FollowUp = Fields & { id: string; corridor: string }
export type FollowUpStore = ReturnType<typeof useFollowUps>

function validDate(date: string) {
  if (date === '') return true
  const value = new Date(date + 'T00:00:00Z')
  return date.length === 10 && Number.isFinite(value.getTime()) && value.toISOString().slice(0,10) === date
}

function validFields(fields: Fields) {
  return kinds.includes(fields.kind) && statuses.includes(fields.status)
    && typeof fields.notes === 'string' && typeof fields.date === 'string' && validDate(fields.date)
}

function readItems(): FollowUp[] {
  const stored = sessionStorage.getItem(key)
  if (stored === null) return []
  const items = JSON.parse(stored)
  if (!Array.isArray(items) || !items.every(item => item && typeof item.id === 'string'
    && typeof item.corridor === 'string' && validFields(item))) {
    throw new Error('Data tidak valid.')
  }
  return items
}

function load() {
  try {
    return { items: readItems(), error: '' }
  } catch {
    return { items: [], error: 'Catatan sesi tidak bisa dibaca. Periksa penyimpanan browser.' }
  }
}

export function useFollowUps() {
  const [state, setState] = useState(load)
  function reload() { setState(load()) }

  useEffect(() => {
    // Browser Back may restore the list from before an edit on the map.
    function restore(event: PageTransitionEvent) {
      if (event.persisted) reload()
    }
    window.addEventListener('pageshow', restore)
    return () => window.removeEventListener('pageshow', restore)
  }, [])

  function write(items: FollowUp[]) {
    if (activeRole() !== 'Dishub') throw new Error('Masuk kembali dengan akun demo Dishub.')
    try {
      sessionStorage.setItem(key, JSON.stringify(items))
    } catch {
      throw new Error('Penyimpanan sesi tidak tersedia atau penuh. Perubahan belum disimpan.')
    }
    setState({ items, error: '' })
  }

  function currentItems() {
    const latest = load()
    if (latest.error) throw new Error(latest.error)
    return latest.items
  }

  function save(corridor: string, fields: Fields, id?: string) {
    if (!validFields(fields)) throw new Error('Periksa jenis tindakan, status, dan tanggal rencana.')
    const items = currentItems()
    const active = items.find(item => item.corridor === corridor && item.status !== 'Selesai')
    if (id && active?.id !== id) throw new Error('Catatan sudah berubah. Muat ulang halaman.')
    if (!id && active) throw new Error('Selesaikan tindakan aktif di koridor ini terlebih dahulu.')
    if (id) {
      write(items.map(item => item.id === id ? { ...item, ...fields } : item))
    } else {
      // Newest first, independent of the optional planned date.
      write([{ ...fields, corridor, id: crypto.randomUUID() }, ...items])
    }
  }

  function remove(id: string) {
    const items = currentItems()
    if (!items.some(item => item.id === id)) throw new Error('Catatan tidak ditemukan. Muat ulang halaman.')
    write(items.filter(item => item.id !== id))
  }

  return { ...state, save, remove, reload }
}
