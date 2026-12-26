import { useState } from 'preact/hooks'
import { ChartColumn, Check, TriangleAlert } from 'lucide-preact'
import { blankAnimal, db, save } from '../db'
import type { Animal, Chaleur, Data, Repro, Velage } from '../types'
import { Glyph } from '../icons'
import { Badge, Empty, Form, Group, Page, Reste, Ring, Round, Row, Segment, Supprimer, Tag, go, jour, nameOf, remove, type FieldDef, type Values } from '../ui'
import { planRepro, planSimple, planVelage } from '../remove'
import { agenda, commonAncestors, diffDays, dueDate, isoToday, label, normNumero } from '../logic'

type Vue = 'gestations' | 'chaleurs' | 'velages'
const ROUTE: Record<Vue, string> = { gestations: '/repro', chaleurs: '/chaleurs', velages: '/velages' }

export function ListeRepro({ data, vue = 'gestations' }: { data: Data; vue?: Vue }) {
  return (
    <Page title="Reproduction" actions={<Round href="/repro/bilan" label="Bilan"><ChartColumn size={21} /></Round>}>
      <Segment
        label="Rubrique"
        value={vue}
        options={[{ value: 'gestations', label: 'Gestations' }, { value: 'chaleurs', label: 'Chaleurs' }, { value: 'velages', label: 'Vêlages' }]}
        onChange={(v) => go(ROUTE[v])}
      />
      {vue === 'gestations' ? <Gestations data={data} /> : vue === 'chaleurs' ? <Chaleurs data={data} /> : <Velages data={data} />}
    </Page>
  )
}

function Gestations({ data }: { data: Data }) {
  const byId = new Map(data.animals.map((a) => [a.id, a]))
  const today = isoToday()
  const enCours = data.repros
    .filter((r) => !r.velageId && r.diagResultat !== 'vide' && byId.get(r.vacheId)?.statut === 'present')
    .sort((a, b) => dueDate(a, data.gest).localeCompare(dueDate(b, data.gest)))
  const autres = data.repros.filter((r) => !enCours.includes(r)).sort((a, b) => b.date.localeCompare(a.date))
  const diag = (r: Repro, res: 'pleine' | 'vide') => save<Repro>('repros', { ...r, diagResultat: res, diagDate: today })
  const taureau = (r: Repro) => (r.taureauId ? nameOf(byId.get(r.taureauId)) : r.taureauTexte)
  return (
    <>
      <Group>
        {enCours.length ? (
          <ul class="list">
            {enCours.map((r) => {
              const due = dueDate(r, data.gest)
              const v = byId.get(r.vacheId)
              return (
                <Row
                  key={r.id}
                  href={`/repro/${r.id}`}
                  lead={<Ring reste={diffDays(today, due)} total={data.gest} sur={r.diagResultat === 'pleine'} />}
                  title={<>{nameOf(v)} <Tag a={v} size="sm" /></>}
                  sub={[jour(due), taureau(r)].filter(Boolean).join(' · ')}
                  after={
                    !r.diagResultat && (
                      <span class="duo">
                        <button type="button" onClick={() => diag(r, 'pleine')}>Pleine</button>
                        <button type="button" onClick={() => diag(r, 'vide')}>Vide</button>
                      </span>
                    )
                  }
                  onDelete={() => remove(planRepro(data, r))}
                />
              )
            })}
          </ul>
        ) : (
          <Empty>Aucune gestation</Empty>
        )}
      </Group>
      {autres.length > 0 && (
        <Group title="Terminées">
          <ul class="list">
            {autres.map((r) => {
              const v = byId.get(r.vacheId)
              return (
                <Row key={r.id} href={`/repro/${r.id}`} lead={<Tag a={v} />} title={nameOf(v)} sub={[r.type === 'IA' ? 'IA' : 'Saillie', taureau(r), jour(r.date)].filter(Boolean).join(' · ')}
                  trail={r.velageId ? <Badge>Vêlé</Badge> : r.diagResultat === 'vide' ? <Badge tone="warn">Vide</Badge> : <Badge tone="grey">Clos</Badge>}
                  onDelete={() => remove(planRepro(data, r))} />
              )
            })}
          </ul>
        </Group>
      )}
    </>
  )
}

function Chaleurs({ data }: { data: Data }) {
  const byId = new Map(data.animals.map((a) => [a.id, a]))
  const today = isoToday()
  const prevues = agenda(data, today).filter((a) => a.kind === 'chaleur')
  const vues = [...data.chaleurs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30)
  return (
    <>
      <Group title={prevues.length ? 'À surveiller' : undefined}>
        {prevues.length ? (
          <ul class="list">
            {prevues.map((a) => {
              const v = byId.get(a.animalIds[0])
              return (
                <Row key={a.uid} href={a.lien} lead={<Tag a={v} />} title={nameOf(v)} sub={[jour(a.date), a.titre.startsWith('Retour') && 'retour possible'].filter(Boolean).join(' · ')}
                  trail={<Reste today={today} date={a.date} retard={false} />}
                  after={<a class="mini" href={`#/chaleurs/new?vache=${a.animalIds[0]}`} aria-label={`Noter les chaleurs de ${nameOf(v)}`} title="Noter ses chaleurs"><Check size={20} /></a>} />
              )
            })}
          </ul>
        ) : (
          <Empty>Rien à surveiller</Empty>
        )}
      </Group>
      {vues.length > 0 && (
        <Group title="Observées">
          <ul class="list">
            {vues.map((c) => {
              const v = byId.get(c.vacheId)
              return <Row key={c.id} href={`/chaleurs/${c.id}`} lead={<Tag a={v} />} title={nameOf(v)} sub={c.notes} trail={<time>{jour(c.date)}</time>} onDelete={() => remove(planSimple('chaleurs', c, 'Chaleurs'))} />
            })}
          </ul>
        </Group>
      )}
    </>
  )
}

function Velages({ data }: { data: Data }) {
  const byId = new Map(data.animals.map((a) => [a.id, a]))
  const rows = [...data.velages].sort((a, b) => b.date.localeCompare(a.date))
  const annees = [...new Set(rows.map((v) => v.date.slice(0, 4)))]
  if (!rows.length) return <Group><Empty>Aucun vêlage</Empty></Group>
  return (
    <>
      {annees.map((y) => {
        const l = rows.filter((v) => v.date.startsWith(y))
        return (
          <Group key={y} title={y} count={l.length}>
            <ul class="list">
              {l.map((v) => {
                const m = byId.get(v.mereId)
                const veau = v.morNe ? 'Mort-né' : v.veauId ? `${v.sexe === 'F' ? '♀' : '♂'} ${nameOf(byId.get(v.veauId))}` : v.sexe === 'F' ? '♀' : '♂'
                return (
                  <Row key={v.id} href={`/velages/${v.id}`} lead={<Tag a={m} />} title={nameOf(m)} sub={[veau, v.poids && `${v.poids} kg`].filter(Boolean).join(' · ')}
                    trail={<>{v.facilite >= 3 && <Badge tone="warn">Difficile</Badge>}<time>{jour(v.date).replace(` ${y}`, '')}</time></>}
                    onDelete={() => remove(planVelage(data, v))} />
                )
              })}
            </ul>
          </Group>
        )
      })}
    </>
  )
}

export function FormRepro({ data, id, vache }: { data: Data; id?: string; vache?: string }) {
  const cur = id ? data.repros.find((r) => r.id === id) : undefined
  const [warn, setWarn] = useState<string[]>([])
  if (id && !cur) return <Page title="Introuvable" back="/repro"><Empty>Enregistrement introuvable.</Empty></Page>
  const femelles = data.animals.filter((a) => a.sexe === 'F' && a.statut === 'present')
  const males = data.animals.filter((a) => a.sexe === 'M')
  const fields: FieldDef[] = [
    { name: 'vacheId', label: 'Vache', type: 'animal', required: true, animals: femelles },
    { name: 'type', label: 'Type', type: 'segment', options: [{ value: 'saillie', label: 'Saillie' }, { value: 'IA', label: 'IA' }] },
    { name: 'date', label: 'Date', type: 'date', required: true },
    { name: 'taureauId', label: 'Taureau', type: 'animal', animals: males, blank: 'Extérieur', sep: true },
    { name: 'taureauTexte', label: 'Nom', placeholder: 'Taureau ou semence', show: (v) => !v.taureauId },
    { name: 'diagResultat', label: 'Diagnostic', type: 'segment', options: [{ value: '', label: 'À faire' }, { value: 'pleine', label: 'Pleine' }, { value: 'vide', label: 'Vide' }], sep: true },
    { name: 'diagDate', label: 'Date du diagnostic', type: 'date', show: (v) => !!v.diagResultat },
    { name: 'notes', label: 'Notes', type: 'textarea', sep: true },
  ]
  const initial: Values = cur
    ? { vacheId: cur.vacheId, type: cur.type, date: cur.date, taureauId: cur.taureauId, taureauTexte: cur.taureauTexte, diagResultat: cur.diagResultat, diagDate: cur.diagDate, notes: cur.notes }
    : { vacheId: vache ?? '', type: 'saillie', date: isoToday(), taureauId: '', taureauTexte: '', diagResultat: '', diagDate: '', notes: '' }

  const onChange = (v: Values) => {
    const c = commonAncestors(data.animals, String(v.vacheId), String(v.taureauId))
    const names = c.map((i) => label(data.animals.find((a) => a.id === i)))
    setWarn((w) => (w.join() === names.join() ? w : names))
  }

  return (
    <Page title={cur?.type === 'IA' ? 'IA' : 'Saillie'} back="/repro">
        <Form
          fields={fields}
          initial={initial}
          onChange={onChange}
          onSubmit={async (v) => {
            if (!v.vacheId) throw new Error('Choisissez la vache.')
            const diagDate = v.diagResultat ? String(v.diagDate || isoToday()) : ''
            await save<Repro>('repros', { velageId: '', ...(cur ?? {}), ...v, taureauTexte: v.taureauId ? '' : String(v.taureauTexte).trim(), diagDate } as Repro)
            go('/repro')
          }}
        >
          {warn.length > 0 && (
            <p class="note bad"><TriangleAlert size={20} /><span><b>Consanguinité</b> — ancêtre commun : {warn.join(', ')}</span></p>
          )}
          {cur && <Supprimer onClick={() => remove(planRepro(data, cur), () => go('/repro'))} />}
        </Form>
    </Page>
  )
}

const FACILITE = [
  { value: '1', label: 'Seule' },
  { value: '2', label: 'Aidée' },
  { value: '3', label: 'Difficile' },
  { value: '4', label: 'Césarienne' },
]
const VIGUEUR = [
  { value: '1', label: 'Faible' },
  { value: '2', label: 'Moyen' },
  { value: '3', label: 'Bon' },
  { value: '4', label: 'Très bon' },
]

export function FormVelage({ data, id, mere }: { data: Data; id?: string; mere?: string }) {
  const cur = id ? data.velages.find((v) => v.id === id) : undefined
  if (id && !cur) return <Page title="Introuvable" back="/velages"><Empty>Vêlage introuvable.</Empty></Page>
  const femelles = data.animals.filter((a) => a.sexe === 'F' && (a.statut === 'present' || a.id === cur?.mereId))
  const fields: FieldDef[] = [
    { name: 'mereId', label: 'Mère', type: 'animal', required: true, animals: femelles },
    { name: 'date', label: 'Date', type: 'date', required: true },
    { name: 'facilite', label: 'Vêlage', type: 'segment', options: FACILITE, sep: true },
    { name: 'morNe', label: 'Mort-né', type: 'checkbox', sep: true },
    { name: 'sexe', label: 'Sexe', type: 'segment', options: [{ value: 'F', label: 'Femelle' }, { value: 'M', label: 'Mâle' }] },
    ...(cur ? [] : [
      { name: 'travail', label: 'N° de travail', placeholder: 'ex. 4521', show: (v: Values) => !v.morNe },
      { name: 'numero', label: 'N° national', placeholder: 'FR…', show: (v: Values) => !v.morNe },
      { name: 'nom', label: 'Nom', placeholder: 'Facultatif', show: (v: Values) => !v.morNe },
    ] as FieldDef[]),
    { name: 'poids', label: 'Poids', type: 'number', unit: 'kg', show: (v) => !v.morNe },
    { name: 'vigueur', label: 'Vigueur', type: 'segment', options: VIGUEUR, show: (v) => !v.morNe },
    { name: 'incidents', label: 'Incidents', placeholder: 'Aucun', sep: true },
    { name: 'notes', label: 'Notes', type: 'textarea' },
  ]
  const initial: Values = cur
    ? { mereId: cur.mereId, date: cur.date, morNe: cur.morNe, sexe: cur.sexe, facilite: String(cur.facilite), vigueur: String(cur.vigueur), poids: cur.poids === null ? '' : String(cur.poids), incidents: cur.incidents, notes: cur.notes }
    : { mereId: mere ?? '', date: isoToday(), morNe: false, sexe: 'F', numero: '', travail: '', nom: '', facilite: '1', vigueur: '3', poids: '', incidents: '', notes: '' }

  async function onSubmit(v: Values) {
    if (!v.mereId) throw new Error('Choisissez la mère.')
    const date = String(v.date)
    const poids = String(v.poids).trim() === '' || v.morNe ? null : Number(String(v.poids).replace(',', '.'))
    if (poids !== null && !(poids > 0 && poids < 120)) throw new Error('Poids de naissance invalide.')
    if (cur) {
      await save<Velage>('velages', { ...cur, mereId: String(v.mereId), date, morNe: !!v.morNe, sexe: v.sexe as 'F' | 'M', facilite: Number(v.facilite), vigueur: Number(v.vigueur), poids, incidents: String(v.incidents), notes: String(v.notes) })
      return go('/velages')
    }
    // rapprochement avec la saillie / IA correspondante
    const repro = data.repros
      .filter((r) => r.vacheId === v.mereId && !r.velageId && r.diagResultat !== 'vide' && r.date <= date && diffDays(r.date, date) <= 320)
      .sort((a, b) => b.date.localeCompare(a.date))[0]
    let veauId = ''
    if (!v.morNe) {
      const numero = normNumero(String(v.numero))
      const travail = String(v.travail).trim()
      if (!numero && !travail) throw new Error('Donnez un numéro au veau.')
      if (numero && data.animals.some((a) => a.numero === numero)) throw new Error('Ce n° national existe déjà.')
      const veau = await save<Animal>('animals', {
        ...blankAnimal(), numero, travail, nom: String(v.nom).trim(), sexe: v.sexe as 'F' | 'M', naissance: date,
        mereId: String(v.mereId), pereId: repro?.taureauId ?? '', pereTexte: repro?.taureauTexte ?? '',
      })
      veauId = veau.id
    }
    const vel = await save<Velage>('velages', {
      mereId: String(v.mereId), date, veauId, sexe: v.sexe as 'F' | 'M', facilite: Number(v.facilite), vigueur: Number(v.vigueur),
      incidents: String(v.incidents), poids, morNe: !!v.morNe, reproId: repro?.id ?? '', notes: String(v.notes),
    })
    if (repro) await save<Repro>('repros', { ...repro, velageId: vel.id })
    go(veauId ? `/animaux/${veauId}` : '/velages')
  }

  return (
    <Page title="Vêlage" back="/velages">
        <Form fields={fields} initial={initial} onSubmit={onSubmit}>
          {cur && <Supprimer onClick={() => remove(planVelage(data, cur), () => go('/velages'))} />}
        </Form>
    </Page>
  )
}

export function FormChaleur({ data, id, vache }: { data: Data; id?: string; vache?: string }) {
  const cur = id ? data.chaleurs.find((c) => c.id === id) : undefined
  if (id && !cur) return <Page title="Introuvable" back="/repro"><Empty>Observation introuvable.</Empty></Page>
  const femelles = data.animals.filter((a) => a.sexe === 'F' && (a.statut === 'present' || a.id === cur?.vacheId))
  const fields: FieldDef[] = [
    { name: 'vacheId', label: 'Vache', type: 'animal', required: true, animals: femelles },
    { name: 'date', label: 'Date', type: 'date', required: true },
    { name: 'notes', label: 'Observations', type: 'textarea' },
  ]
  const initial: Values = cur ? { vacheId: cur.vacheId, date: cur.date, notes: cur.notes } : { vacheId: vache ?? '', date: isoToday(), notes: '' }
  return (
    <Page title="Chaleurs" back="/chaleurs">
        <Form
          fields={fields}
          initial={initial}
          onSubmit={async (v) => {
            if (!v.vacheId) throw new Error('Choisissez la vache.')
            await save<Chaleur>('chaleurs', { ...(cur ?? {}), vacheId: String(v.vacheId), date: String(v.date), notes: String(v.notes).trim() } as Chaleur)
            go('/chaleurs')
          }}
        >
          {cur && <Supprimer onClick={() => remove(planSimple('chaleurs', cur, 'Chaleurs'), () => go('/chaleurs'))} />}
        </Form>
    </Page>
  )
}

