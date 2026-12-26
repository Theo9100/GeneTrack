import { useState } from 'preact/hooks'
import { save } from '../db'
import type { Animal, Data, Mouvement, Statut, TypeMouvement } from '../types'
import { Glyph } from '../icons'
import { AnimalField, Empty, Form, Group, Page, Row, Supprimer, Tag, go, jour, nameOf, remove, type FieldDef, type Values } from '../ui'
import { planMouvement } from '../remove'
import { isoToday, label } from '../logic'

export const MVT_LABEL: Record<TypeMouvement, string> = { vente: 'Vente', entree: 'Entrée', reforme: 'Réforme', mort: 'Mort' }
const STATUT_APRES: Partial<Record<TypeMouvement, Statut>> = { vente: 'vendu', mort: 'mort', reforme: 'reforme' }
const euros = (n: number) => `${n.toLocaleString('fr-FR')} €`

export function ListeMouvements({ data }: { data: Data }) {
  const byId = new Map(data.animals.map((a) => [a.id, a]))
  const rows = [...data.mouvements].sort((a, b) => b.date.localeCompare(a.date))
  const an = isoToday().slice(0, 4)
  const ventes = rows.filter((m) => m.type === 'vente' && m.date.startsWith(an))
  const ca = ventes.reduce((s, m) => s + (m.prix ?? 0), 0)
  return (
    <Page title="Ventes">
      {ventes.length > 0 && (
        <div class="tuiles">
          <div><b>{ventes.length}</b>vendu{ventes.length > 1 ? 's' : ''} en {an}</div>
          {ca > 0 && <div><b>{euros(ca)}</b>{euros(Math.round(ca / ventes.filter((m) => m.prix).length))} en moyenne</div>}
        </div>
      )}
      <Group>
        {rows.length ? (
          <ul class="list">
            {rows.map((m) => {
              const a = byId.get(m.animalId)
              return (
                <Row key={m.id} href={`/mouvements/${m.id}`} lead={<Glyph k={m.type === 'vente' ? 'vente' : m.type === 'entree' ? 'entree' : 'sortie'} />}
                  title={<>{nameOf(a)} <Tag a={a} size="sm" /></>}
                  sub={[m.type !== 'vente' && MVT_LABEL[m.type], m.acheteur, m.poids && `${m.poids} kg`, jour(m.date)].filter(Boolean).join(' · ')}
                  trail={m.prix ? <b class="prix">{euros(m.prix)}</b> : null}
                  onDelete={() => remove(planMouvement(data, m))} />
              )
            })}
          </ul>
        ) : (
          <Empty>Aucun mouvement</Empty>
        )}
      </Group>
    </Page>
  )
}

const num = (s: unknown) => (String(s).trim() === '' ? null : Number(String(s).replace(',', '.')))

export function FormMouvement({ data, id, animal }: { data: Data; id?: string; animal?: string }) {
  const cur = id ? data.mouvements.find((m) => m.id === id) : undefined
  const [sel, setSel] = useState<string[]>(animal ? [animal] : [])
  if (id && !cur) return <Page title="Introuvable" back="/mouvements"><Empty>Mouvement introuvable.</Empty></Page>
  const fields: FieldDef[] = [
    ...(cur ? [] : [{ name: 'type', label: 'Type', type: 'segment', options: (Object.keys(MVT_LABEL) as TypeMouvement[]).map((value) => ({ value, label: MVT_LABEL[value] })) } as FieldDef]),
    { name: 'date', label: 'Date', type: 'date', required: true },
    { name: 'acheteur', label: cur?.type === 'entree' ? 'Origine' : 'Négociant', show: (v) => v.type !== 'mort', sep: true },
    { name: 'poids', label: 'Poids', type: 'number', unit: 'kg', show: (v) => v.type === 'vente' || v.type === 'reforme' },
    { name: 'prix', label: sel.length > 1 ? 'Prix par animal' : 'Prix', type: 'number', unit: '€', show: (v) => v.type !== 'mort' },
    { name: 'notes', label: 'Notes', type: 'textarea', sep: true },
  ]
  const initial: Values = cur
    ? { type: cur.type, date: cur.date, acheteur: cur.acheteur, poids: cur.poids === null ? '' : String(cur.poids), prix: cur.prix === null ? '' : String(cur.prix), notes: cur.notes }
    : { type: 'vente', date: isoToday(), acheteur: '', poids: '', prix: '', notes: '' }

  async function applyStatus(a: Animal, type: TypeMouvement, date: string) {
    const st = STATUT_APRES[type]
    if (st) await save<Animal>('animals', { ...a, statut: st, dateSortie: date })
  }

  async function onSubmit(v: Values) {
    const type = v.type as TypeMouvement
    const date = String(v.date)
    const poids = num(v.poids)
    const prix = num(v.prix)
    if ((poids !== null && !(poids > 0)) || (prix !== null && prix < 0)) throw new Error('Poids ou prix invalide.')
    const common = { type, date, acheteur: String(v.acheteur ?? '').trim(), poids: type === 'mort' ? null : poids, prix: type === 'mort' ? null : prix, notes: String(v.notes) }
    if (cur) {
      await save<Mouvement>('mouvements', { ...cur, ...common, type: cur.type })
      const a = data.animals.find((x) => x.id === cur.animalId)
      if (a && STATUT_APRES[cur.type] && a.statut === STATUT_APRES[cur.type]) await save<Animal>('animals', { ...a, dateSortie: date })
      return go('/mouvements')
    }
    if (!sel.length) throw new Error('Choisissez au moins un animal.')
    for (const aid of sel) {
      await save<Mouvement>('mouvements', { ...common, animalId: aid })
      const a = data.animals.find((x) => x.id === aid)
      if (a) await applyStatus(a, type, date)
    }
    go('/mouvements')
  }

  return (
    <Page title={cur ? MVT_LABEL[cur.type] : 'Mouvement'} sub={cur && label(data.animals.find((a) => a.id === cur.animalId))} back="/mouvements">
        <Form
          fields={fields}
          initial={initial}
          onSubmit={onSubmit}
          before={cur ? undefined : <AnimalField titre="Animaux" animals={data.animals.filter((a) => a.statut === 'present')} selected={sel} onChange={setSel} multi auto />}
        >
          {cur && <Supprimer onClick={() => remove(planMouvement(data, cur), () => go('/mouvements'))} />}
        </Form>
    </Page>
  )
}
