import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { Heart, House, Plus, Settings, Syringe, Truck } from 'lucide-preact'
import { cloudEnabled } from './config'
import { startCloud, useSyncStatus } from './cloud'
import { db, getSetting } from './db'
import { useLens } from './glass'
import { Cow, Glyph, type Kind } from './icons'
import { BANDES, creeLentille } from './lentille'
import { Login } from './login'
import { Sheet, Toaster, go, useData, useRoute } from './ui'
import { Accueil } from './views/accueil'
import { FicheAnimal, FormAnimal, ListeAnimaux } from './views/animaux'
import { FormChaleur, FormRepro, FormVelage, ListeRepro } from './views/reproduction'
import { FormSoin, ListeSoins } from './views/sante'
import { FormMouvement, ListeMouvements } from './views/mouvements'
import { Reglages, ReglagesRegistre } from './views/reglages'
import { FicheMedicament, ListeMedicaments } from './views/medicaments'
import { BilanRepro } from './views/bilan'
import { Registre } from './views/registre'
import { periodes } from './registre'
import { isoToday } from './logic'

const TABS = [
  { to: '/', Icon: House, text: 'Accueil', key: '' },
  { to: '/animaux', Icon: Cow, text: 'Animaux', key: 'animaux' },
  { to: '/repro', Icon: Heart, text: 'Repro', key: 'repro' },
  { to: '/sante', Icon: Syringe, text: 'Santé', key: 'sante' },
  { to: '/mouvements', Icon: Truck, text: 'Ventes', key: 'mouvements' },
]

/**
 * L'app s'ouvre directement, sans mot de passe : c'est le verrouillage du téléphone qui protège l'accès.
 * La connexion au compte n'est demandée qu'une fois par appareil, pour la synchronisation.
 */
export function App() {
  const [etat, setEtat] = useState<'?' | 'login' | 'ok'>(cloudEnabled ? '?' : 'ok')
  useEffect(() => {
    navigator.storage?.persist?.().catch(() => {})
    db.settings.delete('auth').catch(() => {}) // ancien verrouillage par mot de passe
    if (cloudEnabled) getSetting('syncEmail', '').then((e) => setEtat(e ? 'ok' : 'login'))
  }, [])
  useEffect(() => {
    if (etat === 'ok') startCloud().then((connecte) => connecte === false && setEtat('login'))
  }, [etat])
  if (etat === '?') return null
  return etat === 'login' ? <Login onDone={() => setEtat('ok')} /> : <Shell onLogout={() => setEtat('login')} />
}

/** Profondeur de l'écran précédent, pour savoir de quel côté faire glisser le nouveau. */
let profondeur = 0

function Shell({ onLogout }: { onLogout: () => void }) {
  const data = useData()
  const { parts, q } = useRoute()
  const routeKey = parts.join('/') + '?' + q.toString()
  const [section, a, b] = parts
  const p = section === undefined ? 0 : section === 'reglages' || section === 'medicaments' || section === 'registre' ? parts.length + 1 : parts.length
  const sens = useRef({ key: '', anim: '' })
  if (sens.current.key !== routeKey) {
    const avant = sens.current.key ? profondeur : p
    sens.current = { key: routeKey, anim: p > Math.max(avant, 1) ? 'push' : p < avant && avant > 1 ? 'pop' : 'fondu' }
    profondeur = p
  }
  useEffect(() => window.scrollTo(0, 0), [routeKey])
  if (!data) return null
  let view
  switch (section) {
    case undefined:
      view = <Accueil data={data} />
      break
    case 'animaux':
      view = !a ? <ListeAnimaux data={data} cat0={q.get('cat')} /> : a === 'new' ? <FormAnimal data={data} mere={q.get('mere') ?? undefined} /> : b === 'edit' ? <FormAnimal data={data} id={a} /> : <FicheAnimal data={data} id={a} />
      break
    case 'repro':
      view = !a ? <ListeRepro data={data} /> : a === 'bilan' ? <BilanRepro data={data} annee={q.get('annee') ?? undefined} /> : a === 'new' ? <FormRepro data={data} vache={q.get('vache') ?? undefined} /> : <FormRepro data={data} id={a} />
      break
    case 'chaleurs':
      view = !a ? <ListeRepro data={data} vue="chaleurs" /> : a === 'new' ? <FormChaleur data={data} vache={q.get('vache') ?? undefined} /> : <FormChaleur data={data} id={a} />
      break
    case 'velages':
      view = !a ? <ListeRepro data={data} vue="velages" /> : a === 'new' ? <FormVelage data={data} mere={q.get('mere') ?? undefined} /> : <FormVelage data={data} id={a} />
      break
    case 'sante':
      view = !a ? (
        <ListeSoins data={data} />
      ) : a === 'new' ? (
        <FormSoin data={data} animal={q.get('animal') ?? undefined} produit={q.get('produit') ?? undefined} delai={q.get('delai') ?? undefined} />
      ) : (
        <FormSoin data={data} id={a} />
      )
      break
    case 'medicaments':
      view = a ? <FicheMedicament id={a} /> : <ListeMedicaments data={data} q0={q.get('q') ?? ''} />
      break
    case 'mouvements':
      view = !a ? <ListeMouvements data={data} /> : a === 'new' ? <FormMouvement data={data} animal={q.get('animal') ?? undefined} /> : <FormMouvement data={data} id={a} />
      break
    case 'registre': {
      const an = periodes(isoToday())[0]
      view = <Registre data={data} du={q.get('du') || an.du} au={q.get('au') || an.au} />
      break
    }
    case 'reglages':
      view = a === 'registre' ? <ReglagesRegistre data={data} /> : <Reglages data={data} onLogout={onLogout} />
      break
    default:
      view = <main><p class="empty">Page introuvable. <a href="#/">Accueil</a></p></main>
  }
  const active = section === 'velages' || section === 'chaleurs' ? 'repro' : section === 'medicaments' ? 'sante' : section === 'registre' ? 'reglages' : (section ?? '')
  // Saisie en cours : la barre laisse la place au bouton « Enregistrer ».
  const saisie = section === 'registre' || a === 'new' || b === 'edit' || (!!a && a !== 'bilan' && ['repro', 'chaleurs', 'velages', 'sante', 'mouvements'].includes(section)) || ((section === 'reglages' || section === 'medicaments') && !!a)
  return (
    <>
      {/* key = route complète : réinitialise l'état des formulaires à chaque changement de page */}
      <div key={routeKey} class={'vue ' + sens.current.anim}>{view}</div>
      <TabBar active={active} cachee={saisie} />
      <Toaster />
    </>
  )
}

const AJOUTS: { k: Kind; to: string; nom: string }[] = [
  { k: 'velage', to: '/velages/new', nom: 'Vêlage' },
  { k: 'chaleur', to: '/chaleurs/new', nom: 'Chaleurs' },
  { k: 'repro', to: '/repro/new', nom: 'Saillie' },
  { k: 'soin', to: '/sante/new', nom: 'Soin' },
  { k: 'vente', to: '/mouvements/new', nom: 'Vente' },
  { k: 'animal', to: '/animaux/new', nom: 'Animal' },
]

/** Onglets, en liens (rangée normale) ou en simple décor (copies vues à travers la lentille). */
const Onglets = ({ active, copie }: { active: string; copie?: boolean }) => (
  <>
    {TABS.map(({ to, Icon, text, key }) =>
      copie ? (
        <span key={key} class="tab"><Icon size={24} strokeWidth={2.4} /><span>{text}</span></span>
      ) : (
        <a key={key} href={'#' + to} draggable={false} class={'tab' + (active === key ? ' on' : '')} aria-current={active === key ? 'page' : undefined}>
          <Icon size={24} strokeWidth={2.1} />
          <span>{text}</span>
        </a>
      ),
    )}
  </>
)

/** Barre d'onglets en verre. On peut toucher un onglet, ou faire glisser la goutte dessus (voir lentille.ts). */
function TabBar({ active, cachee }: { active: string; cachee: boolean }) {
  const sync = useSyncStatus()
  const [menu, setMenu] = useState(false)
  const barre = useLens<HTMLDivElement>()
  const plus = useLens<HTMLButtonElement>(20, 60)
  const rangee = useRef<HTMLDivElement>(null)
  const base = useRef<HTMLDivElement>(null)
  const lentille = useRef<HTMLDivElement>(null)
  const moteur = useRef<ReturnType<typeof creeLentille> | null>(null)
  const i = TABS.findIndex((t) => t.key === active)
  useLayoutEffect(() => {
    const l = lentille.current!
    const m = creeLentille(
      { capsule: barre.ref.current!, rangee: rangee.current!, base: base.current!, lentille: l, copies: [...l.querySelectorAll<HTMLElement>('.copie')], fond: l.querySelector('.fond')!, lisere: l.querySelector('.lisere')! },
      TABS.length,
      (n) => go(TABS[n].to),
    )
    moteur.current = m
    return () => m.detruit()
  }, [])
  useLayoutEffect(() => moteur.current?.va(i), [i])
  return (
    <nav class={'tabs' + (cachee ? ' cachee' : '')} aria-label="Navigation">
      {barre.filtre}
      {plus.filtre}
      <div ref={barre.ref} class="capsule glass">
        <a class="brand" href="#/"><img src="icon-192.png" alt="" /><b>GeneTrack</b></a>
        <div ref={rangee} class="rangee">
          <div ref={base} class="onglets"><Onglets active={active} /></div>
          <div ref={lentille} class="lentille" aria-hidden="true">
            <div class="goutte">
              <i class="fond" />
              {Array.from({ length: BANDES }, (_, k) => (
                <div key={k} class="bande"><div class="copie"><Onglets active={active} copie /></div></div>
              ))}
              <i class="lisere" />
            </div>
          </div>
        </div>
        <a class={'tab cote' + (active === 'reglages' ? ' on' : '')} href="#/reglages">
          <Settings size={24} strokeWidth={2.1} />
          <span>Réglages</span>
          {sync.state === 'error' && <i class="dot" />}
        </a>
      </div>
      <button ref={plus.ref} type="button" class="plus glass" aria-label="Ajouter" onClick={() => setMenu(true)}>
        <Plus size={28} strokeWidth={2.2} />
        <span>Ajouter</span>
      </button>
      {menu && (
        <Sheet class="menu glass" onClose={() => setMenu(false)}>
          {AJOUTS.map(({ k, to, nom }) => (
            <a key={k} href={'#' + to} onClick={() => setMenu(false)}>
              <Glyph k={k} size={52} />
              {nom}
            </a>
          ))}
        </Sheet>
      )}
    </nav>
  )
}
