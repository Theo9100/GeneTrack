import { useEffect, useMemo, useState } from 'preact/hooks'
import { FileText } from 'lucide-preact'
import type { Data } from '../types'
import { Glyph } from '../icons'
import { Badge, Empty, Group, Page, Round, Row, SearchInput, jour } from '../ui'
import {
  chargerMedicaments, chercher, delaiViandeJours, dosesParKg, formatDose, type BaseMedicaments, type Medicament,
} from '../medicaments'

function useBase() {
  const [base, setBase] = useState<BaseMedicaments>()
  const [err, setErr] = useState('')
  useEffect(() => {
    chargerMedicaments().then(setBase, (e) => setErr(e instanceof Error ? e.message : String(e)))
  }, [])
  return { base, err }
}


const Avertissement = ({ base }: { base?: BaseMedicaments }) => (
  <p class="pied">L’ordonnance du vétérinaire prime. Notices officielles ANMV{base?.date && ` du ${jour(base.date.slice(0, 10))}`}</p>
)

export function ListeMedicaments({ data, q0 }: { data: Data; q0: string }) {
  const { base, err } = useBase()
  const [q, setQ] = useState(q0)
  const res = useMemo(() => (base ? chercher(base.items, q) : []), [base, q])
  // Produits déjà notés dans vos soins, retrouvés dans la base.
  const vos = useMemo(() => {
    if (!base) return []
    const noms = [...new Set(data.soins.map((s) => s.produit.trim()).filter(Boolean))]
    return noms.map((n) => chercher(base.items, n, 1)[0]).filter((m, i, a): m is Medicament => !!m && a.indexOf(m) === i).slice(0, 8)
  }, [base, data.soins])

  const ligne = (m: Medicament) => {
    const j = delaiViandeJours(m)
    return <Row key={m.id} class="long" href={`/medicaments/${m.id}`} lead={<Glyph k="medicament" />} title={casse(m.nom)} sub={m.substances.slice(0, 2).join(', ')} trail={j !== null && <span class="reste">{j} j</span>} />
  }

  return (
    <Page title="Médicaments" back="/sante">
      <SearchInput value={q} onInput={setQ} placeholder="Produit ou substance" />
      {err && <p class="note bad">{err}</p>}
      {q.trim() ? (
        base && <Group>{res.length ? <ul class="list">{res.map(ligne)}</ul> : <Empty>Aucun résultat</Empty>}</Group>
      ) : (
        vos.length > 0 && <Group title="Déjà utilisés"><ul class="list">{vos.map(ligne)}</ul></Group>
      )}
      <Avertissement base={base} />
    </Page>
  )
}

/** Les noms officiels sont en capitales : « IVOMEC SOLUTION INJECTABLE » → « Ivomec solution injectable ». */
const casse = (nom: string) => {
  if (nom !== nom.toUpperCase()) return nom
  // les sigles (sans voyelle : BVD, BRSV…) restent en capitales
  const t = nom.replace(/\p{L}+/gu, (w) => (w.length > 2 && !/[AEIOUYÀÂÉÈÊÎÔÛ]/.test(w) ? w : w.toLowerCase()))
  return t[0].toUpperCase() + t.slice(1)
}

/** Met en évidence les mentions des bovins dans un texte de RCP. */
function Texte({ t }: { t: string }) {
  const parts = t.split(/(\b(?:bovins?|vaches?|veaux|veau|génisses?|taurillons?)\b)/gi)
  return <p class="rcp">{parts.map((p, i) => (i % 2 ? <mark key={i}>{p}</mark> : p))}</p>
}

function CalculDose({ m }: { m: Medicament }) {
  const [poids, setPoids] = useState('')
  const doses = useMemo(() => dosesParKg(m.posologie), [m])
  const p = Number(poids.replace(',', '.'))
  if (!doses.length) return null
  return (
    <Group title="Dose">
      <label class="field">
        <span class="lab">Poids</span>
        <input type="number" inputMode="decimal" placeholder="650" value={poids} onInput={(e) => setPoids(e.currentTarget.value)} />
        <span class="unit">kg</span>
      </label>
      <ul class="list">
        {doses.map((d, i) => (
          <Row
            key={i}
            class={'long' + (d.bovin ? '' : ' autre-espece')}
            title={<b class="dose">{p > 0 ? `${formatDose(d.quantite * p)}${d.max ? ` à ${formatDose(d.max * p)}` : ''} ${d.unite}` : `${formatDose(d.quantite)}${d.max ? ` à ${formatDose(d.max)}` : ''} ${d.unite}/kg`}</b>}
            sub={`« ${d.texte} »`}
            trail={d.espece && <Badge tone={d.bovin ? '' : 'grey'}>{d.espece}</Badge>}
          />
        ))}
      </ul>
      <p class="pied dedans">Calcul indicatif : vérifiez les doses maximales dans la notice.</p>
    </Group>
  )
}

export function FicheMedicament({ id }: { id: string }) {
  const { base, err } = useBase()
  const m = base?.items.find((x) => x.id === id)
  if (err) return <Page title="Médicament" back="/medicaments"><p class="note bad">{err}</p></Page>
  if (!base) return null
  if (!m) return <Page title="Introuvable" back="/medicaments"><Empty>Ce médicament n’est plus dans la base.</Empty></Page>
  const delai = delaiViandeJours(m)
  const nom = casse(m.nom)
  // texte complet repris plus bas, dans « Temps d'attente »
  const lait = m.attente.find((t) => /lait/i.test(t.denree))?.valeur.replace(/^ne pas utiliser.*/is, 'Interdit')
  return (
    <Page title={nom} back="/medicaments" sub={m.substances.join(', ')} head={<h1 class="nom-long">{nom}</h1>} actions={m.lien ? <a class="round glass" href={m.lien} target="_blank" rel="noopener" aria-label="Notice officielle complète" title="Notice officielle complète"><FileText size={20} /></a> : undefined}>
      <div class="tuiles">
        <div><b>{delai === null ? '—' : `${delai} j`}</b>attente viande</div>
        <div class={lait && lait.length > 14 ? 'texte' : ''}><b>{lait ?? '—'}</b>attente lait</div>
      </div>
      <CalculDose m={m} />
      <Group title="Posologie">{m.posologie ? <Texte t={m.posologie} /> : <Empty>Voir la notice officielle</Empty>}</Group>
      {m.attenteTexte && <Group title="Temps d’attente"><Texte t={m.attenteTexte} /></Group>}
      {m.indications && <Group title="Indications"><Texte t={m.indications} /></Group>}
      {m.contreIndications && <Group title="Contre-indications"><Texte t={m.contreIndications} /></Group>}
      <Avertissement base={base} />
      <div class="savebar"><a class="save" href={`#/sante/new?produit=${encodeURIComponent(m.nom)}${delai !== null ? `&delai=${delai}` : ''}`}>Utiliser pour un soin</a></div>
    </Page>
  )
}
