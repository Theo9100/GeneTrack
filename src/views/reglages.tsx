import { useEffect, useRef, useState } from 'preact/hooks'
import { CalendarDays, ClipboardList, Cloud, Download, LogOut, Minus, Plus, Sheet as Tableur, Trash2, Upload } from 'lucide-preact'
import type { ComponentChildren } from 'preact'
import { getSetting, setSetting } from '../db'
import { exportData, importData, parseBackup, type BackupFile } from '../backup'
import type { Data } from '../types'
import { EXPLOITATION_VIDE, periodes, type Exploitation } from '../registre'
import { Form, Group, Page, Sheet, download, go, jour, remove, toast } from '../ui'
import { planTout } from '../remove'
import { cloudEnabled } from '../config'
import { SYNC_LABEL, cloudLogout, useSyncStatus } from '../cloud'
import { agenda, buildIcs, isoToday, label, toCSV } from '../logic'

function Ligne({ icon, ton, children, val, onClick, href }: { icon: ComponentChildren; ton: string; children: ComponentChildren; val?: ComponentChildren; onClick?: () => void; href?: string }) {
  const inner = (
    <>
      <span class="glyph" style={{ width: '30px', height: '30px', background: ton }}>{icon}</span>
      <span class="lab">{children}</span>
      {val && <span class="val">{val}</span>}
    </>
  )
  return href ? <a class="field" href={'#' + href}>{inner}</a> : onClick ? <button type="button" class="field" onClick={onClick}>{inner}</button> : <div class="field">{inner}</div>
}

export function Reglages({ data, onLogout }: { data: Data; onLogout: () => void }) {
  const [last, setLast] = useState<number | null>(null)
  const [fichier, setFichier] = useState<BackupFile | null>(null)
  const [tableurs, setTableurs] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const sync = useSyncStatus()
  const today = isoToday()
  const lire = () => getSetting<number | null>('lastBackup', null).then(setLast)
  useEffect(() => void lire(), [])

  async function sauvegarder() {
    const f = await exportData()
    download(`genetrack-${today}.json`, JSON.stringify(f, null, 1), 'application/json')
    lire()
    toast('Sauvegarde téléchargée')
  }
  async function reinitialiser() {
    const n = data.animals.length
    const saisies = data.repros.length + data.velages.length + data.soins.length + data.mouvements.length + data.chaleurs.length
    if (!n && !saisies) return toast('Le troupeau est déjà vide')
    const rep = prompt(`Effacer ${n} ${n > 1 ? 'animaux' : 'animal'} et ${saisies} saisie${saisies > 1 ? 's' : ''}${cloudEnabled ? ' sur TOUS vos appareils' : ''} ?\n\nTapez SUPPRIMER pour confirmer.`)
    if (rep?.trim().toUpperCase() !== 'SUPPRIMER') return
    await sauvegarder()
    await remove(planTout(data))
  }
  async function choisir(file: File | undefined) {
    if (!file) return
    try {
      setFichier(parseBackup(await file.text()))
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e))
    }
  }
  async function importer(mode: 'merge' | 'replace') {
    const f = fichier!
    if (mode === 'replace' && !confirm('Remplacer toutes les données actuelles ?')) return
    setFichier(null)
    try {
      const r = await importData(f, mode)
      toast(`Importé : ${r.ajoutes} ajout${r.ajoutes > 1 ? 's' : ''}, ${r.misAJour} mise${r.misAJour > 1 ? 's' : ''} à jour`)
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e))
    }
  }
  const byId = new Map(data.animals.map((a) => [a.id, a]))
  const csv = (nom: string, rows: any[], cols: string[]) => download(`genetrack-${nom}-${today}.csv`, toCSV(rows, cols), 'text/csv;charset=utf-8')
  const ics = () => {
    const ev = agenda(data, today, { velage: 400, autre: 400 })
    if (!ev.length) return toast('Aucun événement à exporter')
    download(`genetrack-agenda-${today}.ics`, buildIcs(ev), 'text/calendar;charset=utf-8')
    toast(`${ev.length} événement${ev.length > 1 ? 's' : ''} exporté${ev.length > 1 ? 's' : ''}`)
  }
  const gest = (d: number) => setSetting('gestationJours', Math.min(320, Math.max(250, data.gest + d)))

  return (
    <Page title="Réglages" back="/">
      {cloudEnabled && (
        <Group>
          <Ligne icon={<Cloud size={18} />} ton="var(--bleu)" val={<span class={'sync ' + sync.state}>{SYNC_LABEL[sync.state]}</span>}>{sync.email || 'Synchronisation'}</Ligne>
          {sync.state === 'error' && sync.error && <p class="erreur-txt">{sync.error}</p>}
        </Group>
      )}
      <Group>
        <Ligne icon={<ClipboardList size={18} />} ton="var(--vert)" href="/reglages/registre">Registre des traitements</Ligne>
        <Ligne icon={<CalendarDays size={18} />} ton="var(--rouge)" onClick={ics}>Exporter le calendrier</Ligne>
        <Ligne icon={<Tableur size={18} />} ton="var(--vert)" onClick={() => setTableurs(true)}>Exporter en tableur</Ligne>
      </Group>
      <Group>
        <Ligne icon={<Download size={18} />} ton="var(--indigo)" onClick={sauvegarder} val={last ? jour(isoToday(new Date(last))) : 'Jamais'}>Sauvegarder</Ligne>
        <Ligne icon={<Upload size={18} />} ton="var(--indigo)" onClick={() => input.current!.click()}>Restaurer</Ligne>
        <input ref={input} type="file" hidden accept=".json,application/json" onChange={(e) => { choisir(e.currentTarget.files?.[0]); e.currentTarget.value = '' }} />
      </Group>
      <Group>
        <div class="field">
          <span class="lab">Gestation</span>
          <span class="val">{data.gest} jours</span>
          <span class="stepper">
            <button type="button" onClick={() => gest(-1)} disabled={data.gest <= 250} aria-label="Un jour de moins"><Minus size={18} /></button>
            <button type="button" onClick={() => gest(1)} disabled={data.gest >= 320} aria-label="Un jour de plus"><Plus size={18} /></button>
          </span>
        </div>
      </Group>
      <Group>
        {cloudEnabled && (
          <button type="button" class="action-row" onClick={async () => {
            if (!confirm('Se déconnecter ? Vos données restent sur cet appareil.')) return
            await cloudLogout()
            onLogout()
          }}><LogOut size={19} />Se déconnecter</button>
        )}
        <button type="button" class="action-row rouge" onClick={reinitialiser}><Trash2 size={19} />Effacer tout le troupeau</button>
      </Group>

      {tableurs && (
        <Sheet title="Tableurs" onClose={() => setTableurs(false)}>
          <div class="card">
            <button type="button" class="action-row" onClick={() => csv('animaux', data.animals.map((a) => ({ ...a, mere: label(byId.get(a.mereId)), pere: a.pereId ? label(byId.get(a.pereId)) : a.pereTexte })), ['numero', 'travail', 'nom', 'sexe', 'naissance', 'mere', 'pere', 'statut', 'dateSortie', 'notes'])}>Animaux</button>
            <button type="button" class="action-row" onClick={() => csv('reproduction', data.repros.map((r) => ({ ...r, vache: label(byId.get(r.vacheId)), taureau: r.taureauId ? label(byId.get(r.taureauId)) : r.taureauTexte })), ['vache', 'type', 'date', 'taureau', 'diagResultat', 'diagDate', 'notes'])}>Reproduction</button>
            <button type="button" class="action-row" onClick={() => csv('velages', data.velages.map((v) => ({ ...v, mere: label(byId.get(v.mereId)), veau: label(byId.get(v.veauId)) })), ['date', 'mere', 'veau', 'sexe', 'morNe', 'facilite', 'vigueur', 'poids', 'incidents', 'notes'])}>Vêlages</button>
            <button type="button" class="action-row" onClick={() => csv('soins', data.soins.map((s) => ({ ...s, animaux: s.animalIds.map((i) => label(byId.get(i))) })), ['date', 'type', 'produit', 'dose', 'delaiJours', 'rappelDate', 'animaux', 'notes'])}>Soins</button>
            <button type="button" class="action-row" onClick={() => csv('chaleurs', data.chaleurs.map((c) => ({ ...c, vache: label(byId.get(c.vacheId)) })), ['date', 'vache', 'notes'])}>Chaleurs</button>
            <button type="button" class="action-row" onClick={() => csv('mouvements', data.mouvements.map((m) => ({ ...m, animal: label(byId.get(m.animalId)) })), ['date', 'type', 'animal', 'acheteur', 'poids', 'prix', 'notes'])}>Mouvements</button>
          </div>
        </Sheet>
      )}
      {fichier && (
        <Sheet title={`${fichier.animals.length} ${fichier.animals.length > 1 ? 'animaux' : 'animal'} · ${jour(fichier.exportedAt.slice(0, 10))}`} onClose={() => setFichier(null)}>
          <div class="card">
            <button type="button" class="action-row deux" onClick={() => importer('merge')}><b>Fusionner</b><small>Garde la version la plus récente de chaque fiche</small></button>
            <button type="button" class="action-row deux rouge" onClick={() => importer('replace')}><b>Tout remplacer</b><small>Efface les données actuelles</small></button>
          </div>
        </Sheet>
      )}
    </Page>
  )
}

export function ReglagesRegistre({ data }: { data: Data }) {
  const ps = periodes(isoToday())
  const [ex, setEx] = useState<Exploitation | null>(null)
  const [i, setI] = useState(0)
  const [libre, setLibre] = useState<{ du: string; au: string } | null>(null)
  useEffect(() => {
    getSetting<Exploitation>('exploitation', EXPLOITATION_VIDE).then((e) => setEx({ ...EXPLOITATION_VIDE, ...e }))
  }, [])
  const { du, au } = libre ?? ps[i]
  const n = data.soins.filter((s) => s.date >= du && s.date <= au).length
  if (!ex) return null
  return (
    <Page title="Registre" back="/reglages">
      <div class="pills">
        {ps.map((p, k) => (
          <button key={p.label} type="button" aria-pressed={!libre && k === i} onClick={() => { setLibre(null); setI(k) }}>{p.label}</button>
        ))}
      </div>
      <Form
        before={
          <>
            <label class="field"><span class="lab">Du</span><input type="date" value={du} onInput={(e) => setLibre({ du: e.currentTarget.value, au })} /></label>
            <label class="field"><span class="lab">Au</span><input type="date" value={au} onInput={(e) => setLibre({ du, au: e.currentTarget.value })} /></label>
          </>
        }
        fields={[
          { name: 'nom', label: 'Exploitation', sep: true },
          { name: 'cheptel', label: 'N° de cheptel', placeholder: 'FR 40 123 456' },
          { name: 'detenteur', label: 'Détenteur' },
          { name: 'adresse', label: 'Adresse' },
        ]}
        initial={{ ...ex }}
        submitLabel={`Créer le registre · ${n} soin${n > 1 ? 's' : ''}`}
        onSubmit={async (v) => {
          if (!du || !au || du > au) throw new Error('Vérifiez les dates.')
          await setSetting('exploitation', { nom: String(v.nom).trim(), cheptel: String(v.cheptel).trim(), detenteur: String(v.detenteur).trim(), adresse: String(v.adresse).trim() })
          go(`/registre?du=${du}&au=${au}`)
        }}
      />
    </Page>
  )
}
