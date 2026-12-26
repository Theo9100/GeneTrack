import { useState } from 'preact/hooks'
import { Check, Search } from 'lucide-preact'
import { save } from '../db'
import type { Data, Soin, TypeSoin } from '../types'
import { Glyph, type Kind } from '../icons'
import { AnimalField, Badge, Empty, Form, Group, Page, Reste, Row, Supprimer, go, jour, nameOf, remove, type FieldDef, type Values } from '../ui'
import { planSimple } from '../remove'
import { diffDays, isoToday, withdrawalEnd } from '../logic'

const TYPES: { value: TypeSoin; label: string }[] = [
  { value: 'vaccin', label: 'Vaccin' },
  { value: 'vermifuge', label: 'Vermifuge' },
  { value: 'antibiotique', label: 'Traitement' },
  { value: 'autre', label: 'Autre' },
]
const kind = (t: TypeSoin): Kind => (t === 'vaccin' || t === 'vermifuge' ? t : 'soin')

export function ListeSoins({ data }: { data: Data }) {
  const byId = new Map(data.animals.map((a) => [a.id, a]))
  const today = isoToday()
  const rappels = data.soins.filter((s) => s.rappelDate && !s.rappelFait).sort((a, b) => a.rappelDate.localeCompare(b.rappelDate))
  const rows = [...data.soins].sort((a, b) => b.date.localeCompare(a.date))
  const qui = (s: Soin) => (s.animalIds.length === 1 ? nameOf(byId.get(s.animalIds[0])) : `${s.animalIds.length} animaux`)
  const titre = (s: Soin) => s.produit || TYPE_NOM[s.type]
  return (
    <Page title="Santé">
      <a class="search faux" href="#/medicaments"><Search size={18} />Posologie d’un médicament</a>
      {rappels.length > 0 && (
        <Group title="Rappels">
          <ul class="list">
            {rappels.map((s) => (
              <Row key={s.id} href={`/sante/${s.id}`} lead={<Glyph k="rappel" />} title={titre(s)} sub={`${qui(s)} · ${jour(s.rappelDate)}`}
                trail={<Reste today={today} date={s.rappelDate} />}
                after={<button type="button" class="mini" onClick={() => save<Soin>('soins', { ...s, rappelFait: true })} aria-label={`Rappel ${titre(s)} fait`} title="Marquer comme fait"><Check size={20} /></button>} />
            ))}
          </ul>
        </Group>
      )}
      <Group title={rows.length ? 'Soins' : undefined}>
        {rows.length ? (
          <ul class="list">
            {rows.map((s) => {
              const fin = withdrawalEnd(s.date, s.delaiJours)
              return (
                <Row key={s.id} href={`/sante/${s.id}`} lead={<Glyph k={kind(s.type)} />} title={titre(s)} sub={qui(s)}
                  trail={<>{fin >= today && fin && <Badge tone="warn">Attente {diffDays(today, fin)} j</Badge>}<time>{jour(s.date)}</time></>}
                  onDelete={() => remove(planSimple('soins', s, 'Soin'))} />
              )
            })}
          </ul>
        ) : (
          <Empty>Aucun soin</Empty>
        )}
      </Group>
    </Page>
  )
}
const TYPE_NOM: Record<TypeSoin, string> = { vaccin: 'Vaccin', vermifuge: 'Vermifuge', antibiotique: 'Traitement', autre: 'Soin' }

export function FormSoin({ data, id, animal, produit, delai: delai0 }: { data: Data; id?: string; animal?: string; produit?: string; delai?: string }) {
  const cur = id ? data.soins.find((s) => s.id === id) : undefined
  const [sel, setSel] = useState<string[]>(cur ? cur.animalIds : animal ? [animal] : [])
  const [nomProduit, setNomProduit] = useState(cur?.produit ?? produit ?? '')
  if (id && !cur) return <Page title="Introuvable" back="/sante"><Empty>Soin introuvable.</Empty></Page>
  const pool = data.animals.filter((a) => a.statut === 'present' || cur?.animalIds.includes(a.id))
  const fields: FieldDef[] = [
    { name: 'date', label: 'Date', type: 'date', required: true },
    { name: 'type', label: 'Type', type: 'segment', options: TYPES, sep: true },
    { name: 'produit', label: 'Produit', placeholder: 'Nom' },
    { name: 'dose', label: 'Dose', placeholder: 'ex. 2 ml' },
    { name: 'delaiJours', label: 'Attente viande', type: 'number', unit: 'j' },
    { name: 'rappelDate', label: 'Rappel', type: 'date', sep: true },
    { name: 'rappelFait', label: 'Rappel fait', type: 'checkbox', show: (v) => !!v.rappelDate },
    { name: 'veterinaire', label: 'Vétérinaire', placeholder: 'Facultatif', sep: true },
    { name: 'ordonnance', label: 'Ordonnance', placeholder: 'N° ou date' },
    { name: 'notes', label: 'Notes', type: 'textarea' },
  ]
  const initial: Values = cur
    ? { date: cur.date, type: cur.type, produit: cur.produit, dose: cur.dose, veterinaire: cur.veterinaire ?? '', ordonnance: cur.ordonnance ?? '', delaiJours: String(cur.delaiJours), rappelDate: cur.rappelDate, rappelFait: cur.rappelFait, notes: cur.notes }
    : { date: isoToday(), type: 'vaccin', produit: produit ?? '', dose: '', veterinaire: '', ordonnance: '', delaiJours: delai0 ?? '0', rappelDate: '', rappelFait: false, notes: '' }
  return (
    <Page title="Soin" back="/sante">
        <Form
          before={<AnimalField titre="Animaux" animals={pool} selected={sel} onChange={setSel} multi auto />}
          fields={fields}
          initial={initial}
          onChange={(v) => setNomProduit(String(v.produit))}
          onSubmit={async (v) => {
            if (!sel.length) throw new Error('Choisissez au moins un animal.')
            const delaiJours = Math.max(0, Math.round(Number(String(v.delaiJours).replace(',', '.')) || 0))
            await save<Soin>('soins', {
              ...(cur ?? {}), animalIds: sel, date: String(v.date), type: v.type as TypeSoin, produit: String(v.produit).trim(), dose: String(v.dose).trim(),
              veterinaire: String(v.veterinaire ?? '').trim(), ordonnance: String(v.ordonnance ?? '').trim(),
              delaiJours, rappelDate: String(v.rappelDate), rappelFait: v.rappelDate ? !!v.rappelFait : false, notes: String(v.notes),
            } as Soin)
            go('/sante')
          }}
        >
          <a class="lien-bloc" href={`#/medicaments${nomProduit.trim() ? '?q=' + encodeURIComponent(nomProduit.trim()) : ''}`}>
            <Glyph k="medicament" size={30} />Posologie{nomProduit.trim() && ` · ${nomProduit.trim()}`}
          </a>
          {produit && delai0 && <p class="note">Attente de {delai0} j selon la notice officielle. L’ordonnance prime.</p>}
          {cur && <Supprimer onClick={() => remove(planSimple('soins', cur, 'Soin'), () => go('/sante'))} />}
        </Form>
    </Page>
  )
}
