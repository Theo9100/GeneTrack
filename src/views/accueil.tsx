import { useEffect, useState } from 'preact/hooks'
import { Cloud, CloudOff, RefreshCw, Settings } from 'lucide-preact'
import { useSyncStatus, SYNC_LABEL } from '../cloud'
import { cloudEnabled } from '../config'
import { getSetting } from '../db'
import type { Data } from '../types'
import { Glyph, KIND } from '../icons'
import { Meadow, PALETTES, moment } from '../meadow'
import { Group, Page, Reste, Round, Row, Tag, jour, nameOf } from '../ui'
import { addDays, agenda, calvedSet, categorie, isoToday, type Alerte, type Categorie } from '../logic'

const CATS: [Categorie, string, string][] = [
  ['vache', 'Vache', 'Vaches'],
  ['genisse', 'Génisse', 'Génisses'],
  ['veau', 'Veau', 'Veaux'],
  ['taureau', 'Taureau', 'Taureaux'],
]

export function Accueil({ data }: { data: Data }) {
  const today = isoToday()
  const sync = useSyncStatus()
  const [last, setLast] = useState<number | null>()
  useEffect(() => {
    getSetting<number | null>('lastBackup', null).then(setLast)
  }, [data])
  // La barre d'état du téléphone prend la couleur du ciel.
  useEffect(() => {
    const metas = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')]
    const avant = metas.map((m) => m.content)
    metas.forEach((m) => (m.content = PALETTES[moment()].ciel[0]))
    return () => metas.forEach((m, i) => (m.content = avant[i]))
  }, [])
  const byId = new Map(data.animals.map((a) => [a.id, a]))
  const present = data.animals.filter((a) => a.statut === 'present')
  const calved = calvedSet(data.animals, data.velages)
  const counts: Record<Categorie, number> = { vache: 0, genisse: 0, veau: 0, taureau: 0 }
  present.forEach((a) => counts[categorie(a, today, calved)]++)
  const sauvegarder = data.animals.length > 0 && last !== undefined && (!last || Date.now() - last > 14 * 864e5)

  const alertes = agenda(data, today)
  const semaine = addDays(today, 7)
  const groupes: [string, Alerte[]][] = [
    ['En retard', alertes.filter((a) => a.date < today)],
    ['Cette semaine', alertes.filter((a) => a.date >= today && a.date <= semaine)],
    ['Plus tard', alertes.filter((a) => a.date > semaine)],
  ]
  const ligne = (a: Alerte) => {
    const produit = a.kind === 'rappel' || a.kind === 'attente' ? data.soins.find((s) => a.uid.endsWith(s.id))?.produit : ''
    const seul = a.animalIds.length === 1 ? byId.get(a.animalIds[0]) : undefined
    const n = a.animalIds.length
    return (
      <Row
        key={a.uid}
        href={a.lien}
        lead={<Glyph k={a.kind} />}
        title={seul ? <>{nameOf(seul)} <Tag a={seul} size="sm" /></> : `${n} animaux`}
        sub={[a.kind === 'attente' ? 'Fin d’attente' : KIND[a.kind].nom, produit, jour(a.date)].filter(Boolean).join(' · ')}
        trail={<Reste today={today} date={a.date} retard={a.kind !== 'chaleur'} />}
      />
    )
  }
  const Nuage = sync.state === 'synced' ? Cloud : sync.state === 'error' ? CloudOff : RefreshCw

  return (
    <Page
      title="Troupeau"
      actions={
        <>
          {cloudEnabled && <Round href="/reglages" label={`Synchronisation : ${SYNC_LABEL[sync.state]}`} tone={'sync ' + sync.state}><Nuage size={21} /></Round>}
          <Round href="/reglages" label="Réglages" badge={sauvegarder}><Settings size={21} /></Round>
        </>
      }
      hero={
        <header class="hero">
          <Meadow />
          <div class="hero-txt">
            <p>{new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            <h1><b>{present.length}</b> {present.length > 1 ? 'bêtes' : 'bête'}</h1>
          </div>
          <div class="cats glass">
            {CATS.map(([c, un, des]) => (
              <a key={c} href={`#/animaux?cat=${c}`}>
                <b>{counts[c]}</b>
                {counts[c] > 1 ? des : un}
              </a>
            ))}
          </div>
        </header>
      }
    >
      <div class="nappe">
        {!data.animals.length ? (
          <div class="vide">
            <Glyph k="animal" size={64} />
            <a class="cta" href="#/animaux/new">Ajouter un animal</a>
          </div>
        ) : alertes.length ? (
          groupes.map(([titre, l]) => l.length > 0 && <Group key={titre} title={titre}><ul class="list">{l.map(ligne)}</ul></Group>)
        ) : (
          <div class="vide">Rien à prévoir</div>
        )}
      </div>
    </Page>
  )
}
