import { useEffect, useState } from 'preact/hooks'
import { cloudEnabled } from './config'
import { db, setSetting } from './db'
import { createSync, type SyncStatus } from './sync'

let status: SyncStatus = { state: cloudEnabled ? 'connecting' : 'off' }
const listeners = new Set<(s: SyncStatus) => void>()
const setStatus = (s: Partial<SyncStatus>) => {
  status = { ...status, ...s }
  listeners.forEach((f) => f(status))
}

export function useSyncStatus(): SyncStatus {
  const [s, set] = useState(status)
  useEffect(() => {
    listeners.add(set)
    set(status)
    return () => void listeners.delete(set)
  }, [])
  return s
}

const fb = () => import('./firebase')
let stop: (() => void) | null = null

/** Démarre la synchronisation. Renvoie false si aucun compte n'est connecté sur cet appareil. */
export async function startCloud(): Promise<boolean | void> {
  if (!cloudEnabled || stop) return
  try {
    const m = await fb()
    const user = await m.currentUser()
    if (!user) {
      setStatus({ state: 'error', error: 'Non connecté.' })
      return false
    }
    setStatus({ email: user.email ?? '' })
    stop = createSync(db, m.remoteFor(user.uid), setStatus)
  } catch (e) {
    setStatus({ state: 'error', error: e instanceof Error ? e.message : String(e) })
  }
}

export async function cloudLogin(email: string, password: string, create: boolean) {
  return (await fb()).login(email, password, create)
}
export async function cloudReset(email: string) {
  return (await fb()).resetPassword(email)
}
export async function cloudLogout() {
  stop?.()
  stop = null
  await (await fb()).logout()
  await setSetting('syncEmail', '')
  setStatus({ state: 'error', error: 'Déconnecté.', email: '' })
}

export const SYNC_LABEL = {
  off: 'Désactivée',
  connecting: 'Connexion…',
  synced: 'À jour',
  pending: 'En attente de réseau',
  error: 'Erreur',
} as const
