import { useState } from 'preact/hooks'
import type { Data } from '../types'
import { Empty, Group, Page, Row, Tag, go, nameOf } from '../ui'
import { aSurveiller, anneesBilan, bilan, type Bilan } from '../bilan'
import { isoToday } from '../logic'

const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
const MOIS_LONG = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
const nf = (v: number, d = 0) => v.toLocaleString('fr-FR', { maximumFractionDigits: d, minimumFractionDigits: d })
const pct = (n: number, total: number) => (total ? `${nf((100 * n) / total)} %` : '—')

function Kpi({ value, label, sub }: { value: string; label: string; sub?: string }) {
  return (
    <div class="kpi">
      <b>{value}</b>
      <span>{label}</span>
      {sub && <small>{sub}</small>}
    </div>
  )
}

/** Vêlages par mois : colonnes, une seule série (pas de légende, le titre la nomme). */
function VelagesParMois({ b }: { b: Bilan }) {
  const [survol, setSurvol] = useState<number | null>(null)
  const max = Math.max(...b.parMois)
  const pic = b.parMois.indexOf(max)
  const H = 120
  const ticks = max <= 4 ? Array.from({ length: max + 1 }, (_, i) => i) : [0, Math.ceil(max / 2), max]
  return (
    <div class="chart" role="img" aria-label={`Vêlages par mois en ${b.annee}`}>
      <div class="chart-plot" style={{ height: `${H}px` }}>
        <div class="chart-grid" aria-hidden="true">
          {ticks.map((t) => (
            <div key={t} class="chart-tick" style={{ bottom: `${(t / max) * H}px` }}>
              <span>{t}</span>
            </div>
          ))}
        </div>
        <div class="chart-cols">
          {b.parMois.map((n, i) => (
            <div
              key={i}
              class={'chart-slot' + (survol === i ? ' on' : '')}
              onMouseEnter={() => setSurvol(i)}
              onMouseLeave={() => setSurvol(null)}
              onClick={() => setSurvol(survol === i ? null : i)}
              title={`${MOIS_LONG[i]} : ${n} vêlage${n > 1 ? 's' : ''}`}
            >
              {n > 0 && <div class="chart-bar" style={{ height: `${(n / max) * H}px` }} />}
              {i === pic && n > 0 && max > 4 && survol === null && <span class="chart-cap" style={{ bottom: `${(n / max) * H + 4}px` }}>{n}</span>}
              {survol === i && (
                <span class="chart-tip" style={{ bottom: `${(n / max) * H + 6}px` }}>
                  <b>{n}</b> vêlage{n > 1 ? 's' : ''}
                  <br />
                  {MOIS_LONG[i]}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
      <div class="chart-x">
        {MOIS.map((m) => (
          <span key={m}>{m.slice(0, 1).toUpperCase()}</span>
        ))}
      </div>
      <details class="chart-table">
        <summary>Voir le tableau</summary>
        <table>
          <tbody>
            {b.parMois.map((n, i) => (
              <tr key={i}>
                <td>{MOIS_LONG[i]}</td>
                <td>{n}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  )
}

export function BilanRepro({ data, annee: annee0 }: { data: Data; annee?: string }) {
  const today = isoToday()
  const annees = anneesBilan(data, today)
  const annee = annee0 && annees.includes(annee0) ? annee0 : annees[0]
  const b = bilan(data, annee)
  const surv = aSurveiller(data, today)

  const s = (n: number) => (n > 1 ? 's' : '')
  return (
    <Page title="Bilan" back="/repro">
      <div class="pills">
        {annees.map((y) => (
          <button key={y} type="button" aria-pressed={y === annee} onClick={() => go(`/repro/bilan?annee=${y}`)}>{y}</button>
        ))}
      </div>

      {b.velages ? (
        <>
          <Group>
            <div class="kpis">
              <Kpi value={nf(b.velages)} label={`vêlage${s(b.velages)}`} sub={`${b.femelles} ♀ · ${b.males} ♂`} />
              <Kpi value={b.poidsMoyen === null ? '—' : `${nf(b.poidsMoyen, 1)} kg`} label="à la naissance" />
              <Kpi value={pct(b.difficiles, b.velages)} label="difficiles" sub={b.cesariennes ? `${b.cesariennes} césarienne${s(b.cesariennes)}` : undefined} />
              <Kpi value={pct(b.mortNes, b.velages)} label="mort-nés" sub={b.mortNes ? `${b.mortNes} sur ${b.velages}` : undefined} />
            </div>
          </Group>
          <Group title="Par mois"><VelagesParMois b={b} /></Group>
        </>
      ) : (
        <Group><Empty>Aucun vêlage en {annee}</Empty></Group>
      )}

      <Group title="Fertilité">
        <div class="kpis">
          <Kpi value={b.ivvMoyen === null ? '—' : `${nf(b.ivvMoyen)} j`} label="entre deux vêlages" sub="Objectif 365–380 j" />
          <Kpi value={b.tauxGestation === null ? '—' : `${nf(b.tauxGestation)} %`} label="de réussite" sub={b.diagnostiquees ? `${b.pleines} sur ${b.diagnostiquees} saillie${s(b.diagnostiquees)}` : undefined} />
          <Kpi value={b.agePremierVelage === null ? '—' : `${nf(b.agePremierVelage)} mois`} label="au 1er vêlage" />
        </div>
      </Group>

      {surv.length > 0 && (
        <Group title="À surveiller" count={surv.length}>
          <ul class="list">
            {surv.map(({ a, raisons }) => (
              <Row key={a.id} class="long" href={`/animaux/${a.id}`} lead={<Tag a={a} />} title={nameOf(a)} sub={raisons.join(' · ')} />
            ))}
          </ul>
        </Group>
      )}
    </Page>
  )
}
