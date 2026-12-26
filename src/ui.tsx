import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import { liveQuery } from 'dexie'
import { loadAll } from './db'
import { Check, ChevronLeft, ChevronRight, ChevronsUpDown, Search, Trash2, X } from 'lucide-preact'
import { applyPlan, type Plan } from './remove'
import type { Animal, Data } from './types'
import { diffDays, isoToday, label, shortId } from './logic'

// ---------- Routage par hash ----------
export const go = (path: string) => {
  location.hash = path
}
export function useRoute() {
  const read = () => location.hash.slice(1) || '/'
  const [h, setH] = useState(read)
  useEffect(() => {
    const f = () => setH(read())
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  const [path, qs = ''] = h.split('?')
  return { parts: path.split('/').filter(Boolean), q: new URLSearchParams(qs) }
}

// ---------- Données en direct ----------
export function useData(): Data | undefined {
  const [d, setD] = useState<Data>()
  useEffect(() => {
    const s = liveQuery(loadAll).subscribe({ next: setD, error: (e) => console.error(e) })
    return () => s.unsubscribe()
  }, [])
  return d
}

// ---------- Mise en page ----------
/** Page iOS : boutons flottants en verre en haut, grand titre qui se replie au défilement. */
export function Page({ title, sub, back, actions, head, hero, children }: {
  title: string
  sub?: ComponentChildren
  back?: string
  actions?: ComponentChildren
  head?: ComponentChildren
  hero?: ComponentChildren
  children: ComponentChildren
}) {
  const [replie, setReplie] = useState(false)
  const seuil = hero ? 250 : 46
  useEffect(() => {
    const f = () => setReplie(scrollY > seuil)
    addEventListener('scroll', f, { passive: true })
    return () => removeEventListener('scroll', f)
  }, [seuil])
  return (
    <main class={hero ? 'avec-hero' : back ? '' : 'onglet'}>
      <div class={'bar' + (replie ? ' on' : '')}>
        {back ? (
          <a class="round glass back" href={'#' + back} aria-label="Retour">
            <ChevronLeft size={24} />
          </a>
        ) : (
          <span />
        )}
        <strong aria-hidden="true">{title}</strong>
        <div class="actions">{actions}</div>
      </div>
      {hero ?? (
        <header class="large">
          {head ?? <h1>{title}</h1>}
          {sub && <div class="sub">{sub}</div>}
        </header>
      )}
      {children}
    </main>
  )
}

/** Bouton rond en verre (barre du haut). */
export function Round({ href, onClick, label, children, badge, tone = '' }: { href?: string; onClick?: () => void; label: string; children: ComponentChildren; badge?: boolean; tone?: string }) {
  const c = `round glass ${tone}`
  const inner = <>{children}{badge && <i class="dot" />}</>
  return href ? (
    <a class={c} href={'#' + href} aria-label={label} title={label}>{inner}</a>
  ) : (
    <button type="button" class={c} onClick={onClick} aria-label={label} title={label}>{inner}</button>
  )
}

/** Groupe de lignes, titre au-dessus (liste groupée iOS). */
export const Group = ({ title, count, right, children, plain }: { title?: string; count?: number; right?: ComponentChildren; children: ComponentChildren; plain?: boolean }) => (
  <section class="group">
    {title && (
      <h2>
        {title}
        {!!count && <span class="count">{count}</span>}
        {right && <span class="right">{right}</span>}
      </h2>
    )}
    <div class={plain ? '' : 'card'}>{children}</div>
  </section>
)
export const Empty = ({ children }: { children: ComponentChildren }) => <p class="empty">{children}</p>
export const Badge = ({ children, tone = '' }: { children: ComponentChildren; tone?: string }) => <span class={'badge ' + tone}>{children}</span>

/** Ligne de liste. Avec `onDelete` : balayer vers la gauche (ou survoler à la souris) pour supprimer. */
export function Row({ href, onClick, lead, title, sub, trail, after, onDelete, deleteLabel = 'Supprimer', class: cls = '' }: {
  href?: string
  onClick?: () => void
  lead?: ComponentChildren
  title: ComponentChildren
  sub?: ComponentChildren
  trail?: ComponentChildren
  after?: ComponentChildren
  onDelete?: () => void
  deleteLabel?: string
  class?: string
}) {
  const txt = (
    <>
      <span class="t">{title}</span>
      {sub && <span class="s">{sub}</span>}
    </>
  )
  return (
    <li class={(onDelete ? 'swipe ' : '') + cls}>
      <div class="row-main">
        {lead}
        <div class="row-body">
          {href ? <a class="item" href={'#' + href}>{txt}</a> : onClick ? <button type="button" class="item" onClick={onClick}>{txt}</button> : <span class="item">{txt}</span>}
          {trail && <span class="trail">{trail}</span>}
          {after && <span class="after">{after}</span>}
          {(href || onClick) && !after && <ChevronRight size={17} class="chev" />}
        </div>
      </div>
      {onDelete && (
        <button type="button" class="row-del" onClick={onDelete} aria-label={deleteLabel} title={deleteLabel}>
          <Trash2 size={19} />
        </button>
      )}
    </li>
  )
}

/** Choix exclusif, façon contrôle segmenté iOS. */
export function Segment<T extends string>({ value, options, onChange, label: aria }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  const i = Math.max(0, options.findIndex((o) => o.value === value))
  return (
    <div class="segment" role="radiogroup" aria-label={aria} style={{ '--n': String(options.length), '--i': String(i) }}>
      <i />
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Feuille qui monte du bas de l'écran. */
export function Sheet({ title, onClose, children, action, class: cls = '' }: { title?: string; onClose: () => void; children: ComponentChildren; action?: ComponentChildren; class?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    document.documentElement.classList.add('modal')
    return () => {
      document.documentElement.classList.remove('modal')
      d.close()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      class={'sheet ' + cls}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div class="sheet-in">
        {title && (
          <div class="sheet-bar">
            <button type="button" class="round" onClick={onClose} aria-label="Fermer"><X size={20} /></button>
            <strong>{title}</strong>
            {action ?? <span />}
          </div>
        )}
        {children}
      </div>
    </dialog>
  )
}

/** N° de travail affiché comme une boucle d'oreille. */
export const Tag = ({ a, size = '' }: { a: Animal | undefined; size?: '' | 'sm' | 'lg' }) => (
  <span class={'tag ' + size}>{a ? shortId(a) : '?'}</span>
)
export const Sex = ({ s }: { s: 'F' | 'M' }) => <span class={'sex ' + s} title={s === 'F' ? 'Femelle' : 'Mâle'} />

/** Avancement de la gestation : l'anneau se remplit, les jours restants au centre. */
export function Ring({ reste, total, sur = true, size = 46 }: { reste: number; total: number; sur?: boolean; size?: number }) {
  const r = 20
  const c = 2 * Math.PI * r
  const f = Math.min(1, Math.max(0.02, 1 - reste / total))
  const ton = reste < 0 ? 'late' : reste <= 14 ? 'soon' : ''
  return (
    <span class={`ring ${ton}${sur ? '' : ' doute'}`} style={{ width: `${size}px`, height: `${size}px` }} title={reste >= 0 ? `Vêlage dans ${reste} jours` : `Terme dépassé de ${-reste} jours`}>
      <svg viewBox="0 0 46 46" aria-hidden="true">
        <circle cx="23" cy="23" r={r} />
        <circle cx="23" cy="23" r={r} stroke-dasharray={`${f * c} ${c}`} transform="rotate(-90 23 23)" />
      </svg>
      <b>{reste < 0 ? `+${-reste}` : reste}</b>
    </span>
  )
}

const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
/** « 12 mars », avec l'année seulement si la date est éloignée. */
export function jour(iso: string): string {
  if (!iso) return ''
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${MOIS[m - 1]}${Math.abs(diffDays(isoToday(), iso)) > 270 ? ' ' + y : ''}`
}
/** Compte à rebours court : « Auj. », « 12 j », « +3 j » (en retard). */
export function Reste({ today, date, retard = true }: { today: string; date: string; retard?: boolean }) {
  const j = diffDays(today, date)
  const ton = j < 0 && retard ? 'late' : j <= 3 ? 'soon' : ''
  return <span class={'reste ' + ton}>{j === 0 ? 'Auj.' : j > 0 ? `${j} j` : `+${-j} j`}</span>
}

/** Nom à afficher à côté de la boucle. */
export const nameOf = (a: Animal | undefined) => (a ? a.nom || (a.travail && a.numero ? '…' + a.numero.slice(-4) : a.numero) || 'Sans nom' : 'Inconnu')

export function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function SearchInput({ value, onInput, placeholder }: { value: string; onInput: (v: string) => void; placeholder: string }) {
  return (
    <div class="search">
      <Search size={18} />
      <input type="search" enterkeyhint="search" aria-label={placeholder} placeholder={placeholder} value={value} onInput={(e) => onInput(e.currentTarget.value)} />
    </div>
  )
}

// ---------- Suppression avec annulation ----------
type ToastState = { msg: string; undo?: () => Promise<void>; id: number } | null
let toastState: ToastState = null
const toastSubs = new Set<() => void>()
export function toast(msg: string, undo?: () => Promise<void>) {
  toastState = { msg, undo, id: Date.now() + Math.random() }
  toastSubs.forEach((f) => f())
}

/** Bandeau en bas d'écran : message + bouton « Annuler » pendant 8 secondes. */
export function Toaster() {
  const [t, setT] = useState<ToastState>(toastState)
  useEffect(() => {
    const f = () => setT(toastState)
    toastSubs.add(f)
    return () => void toastSubs.delete(f)
  }, [])
  useEffect(() => {
    if (!t) return
    const h = setTimeout(() => {
      if (toastState?.id === t.id) {
        toastState = null
        setT(null)
      }
    }, t.undo ? 8000 : 3000)
    return () => clearTimeout(h)
  }, [t?.id])
  if (!t) return null
  return (
    <div class="toast glass" role="status" key={t.id}>
      <span>{t.msg}</span>
      {t.undo && (
        <button
          type="button"
          onClick={async () => {
            const undo = t.undo!
            toastState = null
            setT(null)
            await undo()
            toast('Rétabli')
          }}
        >
          Annuler
        </button>
      )}
    </div>
  )
}

/** Applique un plan de suppression et propose l'annulation. */
export async function remove(plan: Plan, then?: () => void) {
  const undo = await applyPlan(plan)
  toast(plan.label, undo)
  then?.()
}

// ---------- Choix d'un ou plusieurs animaux ----------
const parNumero = (a: Animal, b: Animal) => label(a).localeCompare(label(b), 'fr', { numeric: true })

function AnimalSheet({ animals, selected, multi, blank, titre, onChange, onClose }: {
  animals: Animal[]
  selected: string[]
  multi?: boolean
  blank?: string
  titre: string
  onChange: (ids: string[]) => void
  onClose: () => void
}) {
  const [q, setQ] = useState('')
  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return [...animals].filter((a) => !s || (a.numero + ' ' + a.travail + ' ' + a.nom).toLowerCase().includes(s)).sort(parNumero)
  }, [animals, q])
  const choisir = (id: string) => {
    if (!multi) {
      onChange(id ? [id] : [])
      return onClose()
    }
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id])
  }
  const tout = list.length > 0 && list.every((a) => selected.includes(a.id))
  return (
    <Sheet
      title={multi && selected.length ? `${selected.length} choisi${selected.length > 1 ? 's' : ''}` : titre}
      onClose={onClose}
      action={multi && <button type="button" class="round ok" onClick={onClose} aria-label="Valider"><Check size={21} /></button>}
    >
      <SearchInput value={q} onInput={setQ} placeholder="N° ou nom" />
      <ul class="list choix">
        {multi && list.length > 1 && (
          <li>
            <button type="button" class="opt" onClick={() => onChange(tout ? selected.filter((i) => !list.some((a) => a.id === i)) : [...new Set([...selected, ...list.map((a) => a.id)])])}>
              <span class="t tint">{tout ? 'Tout désélectionner' : 'Tout sélectionner'}</span>
            </button>
          </li>
        )}
        {blank !== undefined && !q && (
          <li>
            <button type="button" class="opt" aria-pressed={!selected.length} onClick={() => choisir('')}>
              <span class="t">{blank}</span>
              {!selected.length && <Check size={20} />}
            </button>
          </li>
        )}
        {list.map((a) => {
          const on = selected.includes(a.id)
          return (
            <li key={a.id}>
              <button type="button" class="opt" aria-pressed={on} onClick={() => choisir(a.id)}>
                <Tag a={a} />
                <span class="t">{nameOf(a)}</span>
                {multi ? <i class={'coche' + (on ? ' on' : '')}>{on && <Check size={15} />}</i> : on && <Check size={20} />}
              </button>
            </li>
          )
        })}
        {!list.length && <Empty>Aucun animal</Empty>}
      </ul>
    </Sheet>
  )
}

/** Ligne de formulaire ouvrant le choix d'un animal. `auto` : s'ouvre d'elle-même si rien n'est choisi. */
export function AnimalField({ titre, animals, selected, onChange, multi, blank, auto }: {
  titre: string
  animals: Animal[]
  selected: string[]
  onChange: (ids: string[]) => void
  multi?: boolean
  blank?: string
  auto?: boolean
}) {
  const [ouvert, setOuvert] = useState(!!auto && !selected.length && animals.length > 0)
  const choix = selected.map((i) => animals.find((a) => a.id === i))
  return (
    <>
      <button type="button" class="field pick" onClick={() => setOuvert(true)}>
        <span class="lab">{titre}</span>
        <span class="val">
          {choix.length > 3 ? (
            `${choix.length} animaux`
          ) : choix.length ? (
            <>
              {choix.map((a, i) => <Tag key={i} a={a} size="sm" />)}
              {choix.length === 1 && nameOf(choix[0])}
            </>
          ) : (
            <span class="ph">{blank ?? 'Choisir'}</span>
          )}
        </span>
        <ChevronRight size={17} class="chev" />
      </button>
      {ouvert && <AnimalSheet {...{ animals, selected, multi, blank, titre, onChange }} onClose={() => setOuvert(false)} />}
    </>
  )
}

// ---------- Formulaires ----------
export interface FieldDef {
  name: string
  label: string
  type?: 'text' | 'email' | 'date' | 'number' | 'select' | 'segment' | 'animal' | 'textarea' | 'checkbox' | 'password'
  options?: { value: string; label: string }[]
  animals?: Animal[]
  blank?: string
  required?: boolean
  unit?: string
  placeholder?: string
  show?: (v: Values) => boolean
  /** Commence un nouveau groupe. */
  sep?: boolean
}
export type Values = Record<string, string | boolean>

function Field({ f, val, set }: { f: FieldDef; val: string | boolean; set: (v: string | boolean) => void }) {
  if (f.type === 'animal')
    return <AnimalField titre={f.label} animals={f.animals ?? []} selected={val ? [String(val)] : []} blank={f.blank} auto={f.required} onChange={(ids) => set(ids[0] ?? '')} />
  if (f.type === 'segment')
    return (
      <div class={'field seg' + (f.options!.length > 2 ? ' large-seg' : '')}>
        <span class="lab">{f.label}</span>
        <Segment label={f.label} value={String(val)} options={f.options!} onChange={set} />
      </div>
    )
  if (f.type === 'textarea')
    return (
      <label class="field zone">
        <textarea rows={2} aria-label={f.label} placeholder={f.label} value={val as string} onInput={(e) => set(e.currentTarget.value)} />
      </label>
    )
  return (
    <label class="field">
      <span class="lab">{f.label}</span>
      {f.type === 'select' ? (
        <>
          <select value={val as string} onChange={(e) => set(e.currentTarget.value)}>
            {f.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <ChevronsUpDown size={15} class="chev" />
        </>
      ) : f.type === 'checkbox' ? (
        <input type="checkbox" class="switch" checked={!!val} onChange={(e) => set(e.currentTarget.checked)} />
      ) : (
        <>
          <input
            type={(f.type ?? 'text') as any}
            inputMode={f.type === 'number' ? 'decimal' : undefined}
            step={f.type === 'number' ? 'any' : undefined}
            value={val as string}
            required={f.required}
            placeholder={f.placeholder}
            autoComplete={f.type === 'password' ? 'current-password' : f.type === 'email' ? 'email' : 'off'}
            onInput={(e) => set(e.currentTarget.value)}
          />
          {f.unit && <span class="unit">{f.unit}</span>}
        </>
      )}
    </label>
  )
}

export function Form({ fields, initial, submitLabel = 'Enregistrer', onSubmit, onChange, before, children }: {
  fields: FieldDef[]
  initial: Values
  submitLabel?: string
  onSubmit: (v: Values) => void | Promise<void>
  onChange?: (v: Values) => void
  /** Lignes placées en tête du premier groupe. */
  before?: ComponentChildren
  children?: ComponentChildren
}) {
  const [v, setV] = useState<Values>(initial)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (name: string, val: string | boolean) => {
    const nv = { ...v, [name]: val }
    setV(nv)
    setErr('')
    onChange?.(nv)
  }
  useEffect(() => onChange?.(v), [])
  const groupes: FieldDef[][] = [[]]
  for (const f of fields.filter((f) => !f.show || f.show(v))) {
    if (f.sep && (before || groupes[groupes.length - 1].length)) groupes.push([])
    groupes[groupes.length - 1].push(f)
  }
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        setErr('')
        setBusy(true)
        try {
          await onSubmit(v)
        } catch (x) {
          setErr(x instanceof Error ? x.message : String(x))
        } finally {
          setBusy(false)
        }
      }}
    >
      {groupes.map((g, i) => (g.length > 0 || (i === 0 && before)) && (
        <div class="card" key={i}>
          {i === 0 && before}
          {g.map((f) => <Field key={f.name} f={f} val={v[f.name]} set={(x) => set(f.name, x)} />)}
        </div>
      ))}
      {children}
      <div class="savebar">
        {err && <p class="error glass" role="alert" key={err}>{err}</p>}
        <button class="save" disabled={busy}>{submitLabel}</button>
      </div>
    </form>
  )
}

/** Bouton de suppression en bas d'un formulaire. */
export const Supprimer = ({ onClick, children = 'Supprimer' }: { onClick: () => void; children?: ComponentChildren }) => (
  <div class="card"><button type="button" class="danger-row" onClick={onClick}>{children}</button></div>
)
