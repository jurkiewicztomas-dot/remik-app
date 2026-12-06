import { useSyncExternalStore } from 'react'
import { pobierzStan, subskrybujStan } from './synchronizacja.ts'

/** Aktualny stan synchronizacji; komponent odświeża się przy każdej zmianie */
export const useStanSynchronizacji = () => useSyncExternalStore(subskrybujStan, pobierzStan)
