import { useMemo, useState } from 'preact/hooks'
import { Baby, Check, Flame, Heart, Hourglass, Pencil, Share, SlidersHorizontal, Syringe, Truck, X } from 'lucide-preact'
import { ETAT_REPRO_LABEL, FILTRES_DEFAUT, TRI_LABEL, anneesNaissance, filtrer, filtresActifs, lignes, meres, peres, type Filtres } from '../filtres'
import { blankAnimal, save } from '../db'
import type { Animal, Data, Statut } from '../types'
import { Glyph, type Kind } from '../icons'
import {
  AnimalField, Badge, Empty, Form, Group, Page, Reste, Ring, Round, Row, SearchInput, Segment, Sex, Sheet, Supprimer, Tag, download, go, jour, nameOf, remove,
  type FieldDef,
} from '../ui'
import { linkedCount, linkedSummary, planAnimal, planMouvement, planRepro, planSimple, planSoinPourAnimal, planVelage, type Plan } from '../remove'
import { FamilyTree } from '../tree'
import {
  CATEGORIE_LABEL, calvedSet, categorie, diffDays, dueDate, formatAge, formatDate, isoToday, label, normNumero, prochaineChaleur, toCSV, withdrawalEnd,
  type Categorie,
} from '../logic'
import { MVT_LABEL } from './mouvements'

export const STATUT_LABEL: Record<Statut, string> = { present: 'Présent', vendu: 'Vendu', mort: 'Mort', reforme: 'Réformé' }
const statutTone = (s: Statut) => (s === 'mort' ? 'bad' : 'grey')
const VUES: [Filtres['categorie'], string][] = [['', 'Tous'], ['vache', 'Vaches'], ['genisse', 'Génisses'], ['veau', 'Veaux'], ['taureau', 'Taureaux']]

const CLE_FILTRES = 'gt-filtres'
function lireFiltres(): Filtres {
  try {
    return { ...FILTRES_DEFAUT, ...JSON.parse(localStorage.getItem(CLE_FILTRES) || '{}') }
  } catch {
    return FILTRES_DEFAUT
  }
}

export function ListeAnimaux({ data, cat0 }: { data: Data; cat0?: string | null }) {
  const [q, setQ] = useState('')
  const [f, setF] = useState<Filtres>(() => ({ ...lireFiltres(), ...(cat0 ? { categorie: cat0 as Categorie, statut: 'present' as const } : {}) }))
  const [ouvert, setOuvert] = useState(false)
  const today = isoToday()
  const set = <K extends keyof Filtres>(k: K, v: Filtres[K]) => {
    const nf = { ...f, [k]: v }
    setF(nf)
    try {
      localStorage.setItem(CLE_FILTRES, JSON.stringify(nf))
    } catch {
      /* stockage indisponible : filtres non mémorisés */
    }
  }
  const reset = () => {
    setF(FILTRES_DEFAUT)
    try {
      localStorage.removeItem(CLE_FILTRES)
    } catch {
      /* rien */
    }
  }
  const toutes = useMemo(() => lignes(data, today), [data])
  const rows = useMemo(() => filtrer(toutes, f, q), [toutes, f, q])
  const actifs = [
    ...(f.statut !== 'present' ? [{ key: 'statut' as const, label: f.statut ? STATUT_LABEL[f.statut] : 'Sortis inclus' }] : []),
    ...(f.sexe ? [{ key: 'sexe' as const, label: f.sexe === 'F' ? 'Femelles' : 'Mâles' }] : []),
    ...filtresActifs(f, data.animals),
  ]
  const byId = new Map(data.animals.map((a) => [a.id, a]))
  const nb = (c: Filtres['categorie']) => filtrer(toutes, { ...f, categorie: c }, q).length
  const exporter = () =>
    download(
      `genetrack-animaux-${today}.csv`,
      toCSV(
        rows.map(({ a, c, etat, velage }) => ({
          ...a, categorie: CATEGORIE_LABEL[c], reproduction: etat ? ETAT_REPRO_LABEL[etat] : '', velagePrevu: velage,
          mere: a.mereId ? label(byId.get(a.mereId)) : '', pere: a.pereId ? label(byId.get(a.pereId)) : a.pereTexte,
        })),
        ['numero', 'travail', 'nom', 'sexe', 'naissance', 'categorie', 'mere', 'pere', 'statut', 'reproduction', 'velagePrevu', 'notes'],
      ),
      'text/csv;charset=utf-8',
    )
  const choix = <K extends keyof Filtres>(k: K, nom: string, options: [string, string][]) => (
    <label class="field">
      <span class="lab">{nom}</span>
      <select value={String(f[k])} onChange={(e) => set(k, e.currentTarget.value as Filtres[K])}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  )

  return (
    <Page title="Animaux" actions={<Round onClick={() => setOuvert(true)} label="Filtrer et trier" badge={actifs.length > 0}><SlidersHorizontal size={20} /></Round>}>
      <SearchInput value={q} onInput={setQ} placeholder="N° ou nom" />
      <div class="pills" role="group" aria-label="Catégorie">
        {VUES.map(([c, nom]) => (
          <button key={c} type="button" aria-pressed={f.categorie === c} onClick={() => set('categorie', c)}>
            {nom} <b>{nb(c)}</b>
          </button>
        ))}
      </div>
      {actifs.length > 0 && (
        <div class="pills actifs">
          {actifs.map((x) => (
            <button type="button" key={x.key} onClick={() => set(x.key, FILTRES_DEFAUT[x.key])} title="Retirer ce filtre">
              {x.label} <X size={14} />
            </button>
          ))}
        </div>
      )}
      <Group>
        {rows.length ? (
          <ul class="list">
            {rows.map(({ a, c, etat, velage, attente }) => (
              <Row
                key={a.id}
                href={`/animaux/${a.id}`}
                lead={<Tag a={a} />}
                title={nameOf(a)}
                sub={<><Sex s={a.sexe} />{[CATEGORIE_LABEL[c], formatAge(a.naissance, today)].filter(Boolean).join(' · ')}</>}
                trail={
                  <>
                    {attente && <span class="etat k-attente" title={`Délai d'attente jusqu'au ${formatDate(attente)}`}><Hourglass size={17} /></span>}
                    {a.statut !== 'present' ? <Badge tone={statutTone(a.statut)}>{STATUT_LABEL[a.statut]}</Badge> : velage && <Ring reste={diffDays(today, velage)} total={data.gest} sur={etat === 'pleine'} size={36} />}
                  </>
                }
              />
            ))}
          </ul>
        ) : (
          <Empty>{data.animals.length ? <button type="button" class="lien" onClick={() => { reset(); setQ('') }}>Aucun résultat — tout afficher</button> : 'Aucun animal'}</Empty>
        )}
      </Group>
      {ouvert && (
        <Sheet title={`${rows.length} ${rows.length > 1 ? 'animaux' : 'animal'}`} onClose={() => setOuvert(false)} action={<button type="button" class="round ok" onClick={() => setOuvert(false)} aria-label="Valider"><Check size={21} /></button>}>
          <div class="card">
            {choix('tri', 'Trier par', Object.entries(TRI_LABEL))}
          </div>
          <div class="card">
            {choix('statut', 'Statut', [['present', 'Présents'], ['', 'Tous'], ['vendu', 'Vendus'], ['reforme', 'Réformés'], ['mort', 'Morts']])}
            <div class="field seg large-seg">
              <span class="lab">Sexe</span>
              <Segment label="Sexe" value={f.sexe} options={[{ value: '', label: 'Tous' }, { value: 'F', label: 'Femelles' }, { value: 'M', label: 'Mâles' }]} onChange={(v) => set('sexe', v)} />
            </div>
            {choix('repro', 'Reproduction', [['', 'Toutes'], ...Object.entries(ETAT_REPRO_LABEL)])}
            <label class="field"><span class="lab">Délai d’attente</span><input type="checkbox" class="switch" checked={f.attente} onChange={(e) => set('attente', e.currentTarget.checked)} /></label>
          </div>
          <div class="card">
            {choix('annee', 'Année de naissance', [['', 'Toutes'], ...anneesNaissance(data.animals).map((y): [string, string] => [y, y])])}
            <label class="field"><span class="lab">Né après le</span><input type="date" value={f.neDu} onInput={(e) => set('neDu', e.currentTarget.value)} /></label>
            <label class="field"><span class="lab">Né avant le</span><input type="date" value={f.neAu} onInput={(e) => set('neAu', e.currentTarget.value)} /></label>
          </div>
          <div class="card">
            <AnimalField titre="Mère" blank="Toutes" animals={meres(data.animals).map((m) => byId.get(m.value)!)} selected={f.mereId ? [f.mereId] : []} onChange={([id]) => set('mereId', id ?? '')} />
            {choix('pere', 'Père', [['', 'Tous'], ...peres(data.animals).map((x): [string, string] => [x.value, x.label])])}
          </div>
          <div class="card">
            <button type="button" class="action-row" onClick={exporter} disabled={!rows.length}><Share size={19} />Exporter cette liste</button>
            <button type="button" class="action-row" onClick={reset}><X size={19} />Effacer les filtres</button>
          </div>
        </Sheet>
      )}
    </Page>
  )
}

export function FormAnimal({ data, id, mere }: { data: Data; id?: string; mere?: string }) {
  const cur = id ? data.animals.find((a) => a.id === id) : undefined
  if (id && !cur) return <Page title="Introuvable" back="/animaux"><Empty>Cet animal n’existe plus.</Empty></Page>
  const base = cur ?? { ...blankAnimal(), mereId: mere ?? '' }
  const femelles = data.animals.filter((a) => a.sexe === 'F' && a.id !== id)
  const males = data.animals.filter((a) => a.sexe === 'M' && a.id !== id)
  const fields: FieldDef[] = [
    { name: 'travail', label: 'N° de travail', placeholder: 'ex. 4521' },
    { name: 'numero', label: 'N° national', placeholder: 'FR…' },
    { name: 'nom', label: 'Nom', placeholder: 'Facultatif' },
    { name: 'sexe', label: 'Sexe', type: 'segment', options: [{ value: 'F', label: 'Femelle' }, { value: 'M', label: 'Mâle' }], sep: true },
    { name: 'naissance', label: 'Naissance', type: 'date' },
    { name: 'mereId', label: 'Mère', type: 'animal', animals: femelles, blank: 'Inconnue', sep: true },
    { name: 'pereId', label: 'Père', type: 'animal', animals: males, blank: 'Extérieur' },
    { name: 'pereTexte', label: 'Nom du père', placeholder: 'Taureau ou semence', show: (v) => !v.pereId },
    { name: 'statut', label: 'Statut', type: 'select', options: Object.entries(STATUT_LABEL).map(([value, label]) => ({ value, label })), sep: true },
    { name: 'dateSortie', label: 'Sortie', type: 'date', show: (v) => v.statut !== 'present' },
    { name: 'notes', label: 'Notes', type: 'textarea' },
  ]
  const initial = Object.fromEntries(Object.entries(base).filter(([k]) => !['id', 'updatedAt'].includes(k))) as any
  return (
    <Page title={cur ? label(cur) : 'Nouvel animal'} back={cur ? `/animaux/${cur.id}` : '/animaux'}>
        <Form
          fields={fields}
          initial={initial}
          onSubmit={async (v) => {
            const numero = normNumero(String(v.numero))
            const travail = String(v.travail).trim()
            if (!numero && !travail) throw new Error('Il faut au moins un numéro.')
            if (numero && data.animals.some((a) => a.numero === numero && a.id !== id)) throw new Error('Ce n° national existe déjà.')
            if (travail && data.animals.some((a) => a.travail === travail && a.id !== id && a.statut === 'present')) throw new Error('Ce n° de travail est déjà pris.')
            if (v.statut !== 'present' && !v.dateSortie) v.dateSortie = isoToday()
            const row = { ...(cur ?? {}), ...v, numero, travail, nom: String(v.nom).trim(), pereTexte: v.pereId ? '' : String(v.pereTexte).trim(), dateSortie: v.statut === 'present' ? '' : v.dateSortie } as Animal
            const saved = await save<Animal>('animals', row)
            go(`/animaux/${saved.id}`)
          }}
        >
          {cur && <Supprimer onClick={() => supprimerAnimal(data, cur)}>Supprimer l’animal</Supprimer>}
        </Form>
    </Page>
  )
}

async function supprimerAnimal(data: Data, a: Animal) {
  const p = planAnimal(data, a)
  const detail = linkedCount(p) ? `\n\nAvec : ${linkedSummary(p)}.` : ''
  if (!confirm(`Supprimer ${label(a)} ?${detail}`)) return
  await remove(p, () => go('/animaux'))
}

interface Evenement { id: string; k: Kind; date: string; titre: string; sub: string; href: string; plan: Plan; badge?: [string, string] }

/** Toute la vie de l'animal, dans l'ordre : une seule liste au lieu d'un bloc par sujet. */
function evenements(data: Data, id: string, today: string): Evenement[] {
  const map = new Map(data.animals.map((x) => [x.id, x]))
  const out: Evenement[] = []
  for (const c of data.chaleurs) if (c.vacheId === id) out.push({ id: c.id, k: 'chaleur', date: c.date, titre: 'Chaleurs', sub: c.notes, href: `/chaleurs/${c.id}`, plan: planSimple('chaleurs', c, 'Chaleurs') })
  for (const r of data.repros)
    if (r.vacheId === id || r.taureauId === id) {
      const autre = r.vacheId === id ? (r.taureauId ? label(map.get(r.taureauId)) : r.taureauTexte) : label(map.get(r.vacheId))
      const badge: [string, string] | undefined = r.velageId ? ['Vêlé', 'grey'] : r.diagResultat === 'pleine' ? ['Pleine', ''] : r.diagResultat === 'vide' ? ['Vide', 'warn'] : undefined
      out.push({ id: r.id, k: 'repro', date: r.date, titre: r.type === 'IA' ? 'IA' : 'Saillie', sub: autre, href: `/repro/${r.id}`, plan: planRepro(data, r), badge })
    }
  for (const v of data.velages)
    if (v.mereId === id || v.veauId === id)
      out.push({
        id: v.id, k: 'velage', date: v.date, titre: v.veauId === id ? 'Naissance' : 'Vêlage',
        sub: [v.morNe ? 'Mort-né' : v.veauId !== id && v.veauId ? label(map.get(v.veauId)) : '', v.poids ? `${v.poids} kg` : ''].filter(Boolean).join(' · '),
        href: `/velages/${v.id}`, plan: planVelage(data, v), badge: v.facilite >= 3 ? ['Difficile', 'warn'] : undefined,
      })
  for (const s of data.soins)
    if (s.animalIds.includes(id)) {
      const fin = withdrawalEnd(s.date, s.delaiJours)
      out.push({
        id: s.id, k: s.type === 'vaccin' || s.type === 'vermifuge' ? s.type : 'soin', date: s.date, titre: s.produit || 'Soin', sub: s.dose, href: `/sante/${s.id}`,
        plan: planSoinPourAnimal(s, id), badge: fin >= today && fin ? [`Attente ${diffDays(today, fin)} j`, 'warn'] : undefined,
      })
    }
  for (const m of data.mouvements)
    if (m.animalId === id)
      out.push({
        id: m.id, k: m.type === 'vente' ? 'vente' : m.type === 'entree' ? 'entree' : 'sortie', date: m.date, titre: MVT_LABEL[m.type],
        sub: [m.acheteur, m.poids && `${m.poids} kg`, m.prix && `${m.prix.toLocaleString('fr-FR')} €`].filter(Boolean).join(' · '), href: `/mouvements/${m.id}`, plan: planMouvement(data, m),
      })
  return out.sort((x, y) => y.date.localeCompare(x.date))
}

export function FicheAnimal({ data, id }: { data: Data; id: string }) {
  const a = data.animals.find((x) => x.id === id)
  const today = isoToday()
  const calved = useMemo(() => calvedSet(data.animals, data.velages), [data])
  const vie = useMemo(() => evenements(data, id, today), [data, id])
  if (!a) return <Page title="Introuvable" back="/animaux"><Empty>Cet animal n’existe plus.</Empty></Page>
  const c = categorie(a, today, calved)
  const F = a.sexe === 'F'
  const present = a.statut === 'present'
  const gestation = F && present ? data.repros.filter((r) => r.vacheId === id && !r.velageId && r.diagResultat !== 'vide').sort((x, y) => y.date.localeCompare(x.date))[0] : undefined
  const chaleur = F && present && c !== 'veau' ? prochaineChaleur(id, data, today) : null
  const attente = data.soins.filter((s) => s.animalIds.includes(id)).map((s) => withdrawalEnd(s.date, s.delaiJours)).filter((d) => d && d >= today).sort().pop()
  const terme = gestation && dueDate(gestation, data.gest)
  const produits = data.animals.filter((x) => x.mereId === id || x.pereId === id).length

  return (
    <Page
      title={label(a)}
      back="/animaux"
      actions={<Round href={`/animaux/${id}/edit`} label="Modifier"><Pencil size={19} /></Round>}
      head={
        <div class="identite">
          <Tag a={a} size="lg" />
          <h1>{a.nom || CATEGORIE_LABEL[c]}</h1>
          <p>
            <Sex s={a.sexe} />
            {[CATEGORIE_LABEL[c], formatAge(a.naissance, today)].filter(Boolean).join(' · ')}
            {!present && <Badge tone={statutTone(a.statut)}>{STATUT_LABEL[a.statut]}{a.dateSortie && ` ${jour(a.dateSortie)}`}</Badge>}
          </p>
        </div>
      }
    >
      {present && (
        <div class="actions-fiche">
          {F && <a href={`#/chaleurs/new?vache=${id}`} class="k-chaleur"><i><Flame size={24} /></i>Chaleurs</a>}
          {F && <a href={`#/repro/new?vache=${id}`} class="k-repro"><i><Heart size={24} /></i>Saillie</a>}
          {F && <a href={`#/velages/new?mere=${id}`} class="k-velage"><i><Baby size={24} /></i>Vêlage</a>}
          <a href={`#/sante/new?animal=${id}`} class="k-soin"><i><Syringe size={24} /></i>Soin</a>
          <a href={`#/mouvements/new?animal=${id}`} class="k-vente"><i><Truck size={24} /></i>Vente</a>
        </div>
      )}

      {(terme || chaleur || attente) && (
        <Group>
          <ul class="list">
            {terme && <Row href={`/repro/${gestation!.id}`} lead={<Glyph k="velage" />} title="Vêlage" sub={jour(terme) + (gestation!.diagResultat ? '' : ' · à confirmer')} trail={<Ring reste={diffDays(today, terme)} total={data.gest} sur={!!gestation!.diagResultat} size={40} />} />}
            {chaleur && <Row lead={<Glyph k="chaleur" />} title={chaleur.type === 'retour' ? 'Retour possible' : 'Chaleurs'} sub={jour(chaleur.date)} trail={<Reste today={today} date={chaleur.date} retard={false} />} />}
            {attente && <Row lead={<Glyph k="attente" />} title="Délai d’attente" sub={jour(attente)} trail={<Reste today={today} date={attente} />} />}
          </ul>
        </Group>
      )}

      <Group title="Famille" count={produits}>
        <FamilyTree animals={data.animals} id={id} selfRole={CATEGORIE_LABEL[c]} />
      </Group>

      {vie.length > 0 && (
        <Group title="Historique">
          <ul class="list">
            {vie.map((e) => (
              <Row key={e.id + e.k} href={e.href} lead={<Glyph k={e.k} />} title={e.titre} sub={e.sub} onDelete={() => remove(e.plan)}
                trail={<>{e.badge && <Badge tone={e.badge[1]}>{e.badge[0]}</Badge>}<time>{jour(e.date)}</time></>} />
            ))}
          </ul>
        </Group>
      )}

      <Group title="Identité">
        <dl class="infos">
          <div><dt>N° national</dt><dd>{a.numero || '—'}</dd></div>
          {a.travail && <div><dt>N° de travail</dt><dd>{a.travail}</dd></div>}
          <div><dt>Naissance</dt><dd>{a.naissance ? formatDate(a.naissance) : '—'}</dd></div>
          {a.notes && <div class="note-txt"><dd>{a.notes}</dd></div>}
        </dl>
      </Group>
    </Page>
  )
}
