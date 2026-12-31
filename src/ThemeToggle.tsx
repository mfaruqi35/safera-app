import { Moon, Sun } from 'lucide-react'
import { useNeon } from './useNeon'

export function ThemeToggle() {
  const neon = useNeon()
  const label = neon ? 'Gunakan tema terang Emerald' : 'Gunakan tema gelap Neon'
  function toggle() {
    const theme = neon ? 'emerald' : 'neon'
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('safera.theme', theme)
    } catch {
      // The current page still supports a theme change without storage.
    }
  }
  return <button type="button" className="theme-toggle" aria-label={label} title={label} onClick={toggle}>
    {neon ? <Sun size={21} /> : <Moon size={21} />}
  </button>
}
