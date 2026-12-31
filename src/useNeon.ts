import { useSyncExternalStore } from 'react'

function subscribe(update: () => void) {
  const observer = new MutationObserver(update)
  observer.observe(document.documentElement, { attributeFilter: ['data-theme'] })
  return () => observer.disconnect()
}

// Canvas map layers and regular CSS share the same theme.
export function useNeon() {
  return useSyncExternalStore(subscribe, () => document.documentElement.dataset.theme === 'neon')
}
