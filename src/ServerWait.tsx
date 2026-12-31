import { useEffect, useState } from 'react'

export default function ServerWait({ label }: { label: string }) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 5000)
    return () => window.clearTimeout(timer)
  }, [])
  if (!slow && !label) return null
  return <span>{slow ? 'Menunggu server SAFERA. Saat pertama dibuka, proses ini bisa memakan waktu sekitar satu menit.' : label}</span>
}
