export const accounts = {
  Dishub: {
    name: 'Dinas Perhubungan',
    access: 'Pengelola koridor',
    description: 'Lihat peta risiko dan kelola tindak lanjut koridor.',
    home: '/',
  },
  BPJS: {
    name: 'BPJS Ketenagakerjaan',
    access: 'Akses baca',
    description: 'Pantau target K3 dan paparan risiko per wilayah.',
    home: '/pemantauan',
  },
} as const

export type Role = keyof typeof accounts

const key = 'safera.demo.role'

export function activeRole(): Role | null {
  try {
    const role = sessionStorage.getItem(key)
    return role === 'Dishub' || role === 'BPJS' ? role : null
  } catch {
    return null
  }
}

export function switchAccount() {
  sessionStorage.removeItem(key)
  location.replace('/login')
}

export function signIn(role: Role, destination: string, navigation: 'replace' | 'assign' = 'replace') {
  sessionStorage.setItem(key, role)
  location[navigation](destination)
}
