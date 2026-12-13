// Czy przeglądarka ma sieć. false = na pewno nie ma; true nie gwarantuje, że serwer odpowie.
import { useSyncExternalStore } from 'react'

function subskrybuj(sluchacz: () => void) {
  window.addEventListener('online', sluchacz)
  window.addEventListener('offline', sluchacz)
  return () => {
    window.removeEventListener('online', sluchacz)
    window.removeEventListener('offline', sluchacz)
  }
}

export const useInternet = () => useSyncExternalStore(subskrybuj, () => navigator.onLine)
