import { useId } from 'preact/hooks'

/** Lever et coucher du soleil approximatifs (heure locale, sud-ouest de la France), par mois. */
const LEVER = [8.5, 8, 7.2, 7.3, 6.6, 6.3, 6.5, 7, 7.6, 8.2, 7.9, 8.4]
const COUCHER = [17.7, 18.4, 19, 20.6, 21.2, 21.7, 21.6, 21, 20, 19.1, 17.5, 17.3]

export type Moment = 'aube' | 'jour' | 'soir' | 'nuit'
export function moment(d = new Date()): Moment {
  const h = d.getHours() + d.getMinutes() / 60
  const [l, c] = [LEVER[d.getMonth()], COUCHER[d.getMonth()]]
  if (h < l - 0.8 || h > c + 0.8) return 'nuit'
  if (h < l + 1) return 'aube'
  if (h > c - 1.2) return 'soir'
  return 'jour'
}

interface Palette { ciel: [string, string, string]; astre: string; halo: string; ax: number; ay: number; monts: [string, string]; neige: string; loin: string; milieu: string; pres: string; ombre: string; vache: string; vacheOmbre: string }
export const PALETTES: Record<Moment, Palette> = {
  aube: { ciel: ['#3b5f9e', '#c78aa0', '#ffd0a0'], astre: '#fff1d6', halo: '#ffd9a8', ax: 520, ay: 150, monts: ['#8f86b0', '#7a7aa6'], neige: '#f7dcd6', loin: '#6f8f86', milieu: '#4f8a5c', pres: '#2f6f42', ombre: '#245a36', vache: '#f0c48a', vacheOmbre: '#c48d57' },
  jour: { ciel: ['#1f6fc0', '#4e9fe0', '#bfe3f7'], astre: '#fffbe8', halo: '#fff3c4', ax: 520, ay: 70, monts: ['#8fb0cf', '#7399bd'], neige: '#ffffff', loin: '#7fb27a', milieu: '#54a05a', pres: '#2f8447', ombre: '#256d3a', vache: '#efc58c', vacheOmbre: '#c9955c' },
  soir: { ciel: ['#2c3f7d', '#b4577c', '#ffab6b'], astre: '#ffe2b0', halo: '#ffb070', ax: 285, ay: 165, monts: ['#7a6396', '#66578c'], neige: '#ffd0b5', loin: '#5f7a6a', milieu: '#3f7350', pres: '#265b39', ombre: '#1c482d', vache: '#eab278', vacheOmbre: '#b27a4b' },
  nuit: { ciel: ['#070d22', '#13244a', '#2b4a78'], astre: '#f3f1e4', halo: '#a9bfe8', ax: 520, ay: 78, monts: ['#22375c', '#1b2d4e'], neige: '#5d7aa6', loin: '#1a3a3c', milieu: '#143229', pres: '#0d241b', ombre: '#091a13', vache: '#8c7a62', vacheOmbre: '#5f5344' },
}

/** Silhouette de vache (60 × 40), tête à droite ; `broute` baisse la tête. */
function Vache({ x, y, s, p, flip, broute }: { x: number; y: number; s: number; p: Palette; flip?: boolean; broute?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <ellipse cx="28" cy="38.5" rx="26" ry="2.6" fill={p.ombre} opacity=".55" />
      <path d="M13 23h4.2l-.4 15h-3.2zM38 24h4l-.6 14h-3z" fill={p.vacheOmbre} />
      <path d="M7 14c-3 3-2.600 9-2 13" fill="none" stroke={p.vacheOmbre} stroke-width="1.500" stroke-linecap="round" />
      {broute ? (
        <path d="M46 13c5 3 8 9 10 14 1.200 3 .8 6-1 7.500-1.500 1-3.500.4-4.300-1.200L46 24z" fill={p.vache} />
      ) : (
        <path d="M44 12c4-1 6.500-4.500 9.500-6 1.600-.7 3 .2 3.800 1.500l3.500 5.200c.8 1.500 0 3.300-1.700 3.500l-5 .4c-2 4-4.600 6.900-8.100 8.400z" fill={p.vache} />
      )}
      {!broute && <path d="M53 6.500l-4-1.800c.6 2.200 1.800 3.400 3.600 3.600z" fill={p.vacheOmbre} />}
      <path d="M7 13c4-3.500 12-3.300 18-2.600 7 .8 13-1.400 19-.4 4 .8 5 6 4 10.500-.8 4-4 6.500-8 6.500H15c-5 0-8.500-2.500-9.300-7C5.300 17 5.400 14.500 7 13z" fill={p.vache} />
      <path d="M6 21c6 3.500 32 4.200 41.600 0-1 3.700-4 6-7.600 6H15c-4.600 0-8-2-9-6z" fill={p.vacheOmbre} opacity=".55" />
      <path d="M8 24h4l-.3 14.500H8.600zM42 25h4l-.8 13.500h-3z" fill={p.vache} />
    </g>
  )
}

/** Prairie au pied des Pyrénées : le ciel suit l'heure du jour. Décor seul, masqué aux lecteurs d'écran. */
export function Meadow({ m = moment() }: { m?: Moment }) {
  const p = PALETTES[m]
  const id = useId().replace(/\W/g, '')
  return (
    <svg class="meadow" viewBox="0 0 800 360" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id={id + 'c'} x2="0" y2="1">
          <stop offset="0" stop-color={p.ciel[0]} /><stop offset=".5" stop-color={p.ciel[1]} /><stop offset=".82" stop-color={p.ciel[2]} />
        </linearGradient>
        <radialGradient id={id + 'h'}><stop offset="0" stop-color={p.halo} stop-opacity=".85" /><stop offset="1" stop-color={p.halo} stop-opacity="0" /></radialGradient>
        <linearGradient id={id + 'l'} x2="0" y2="1"><stop offset="0" stop-color={p.loin} /><stop offset="1" stop-color={p.milieu} /></linearGradient>
        <linearGradient id={id + 'p'} x2="0" y2="1"><stop offset="0" stop-color={p.milieu} /><stop offset=".55" stop-color={p.pres} /></linearGradient>
        <linearGradient id={id + 'q'} x2="0" y2="1"><stop offset="0" stop-color={p.pres} /><stop offset="1" stop-color={p.ombre} /></linearGradient>
      </defs>
      <rect width="800" height="360" fill={`url(#${id}c)`} />
      {m === 'nuit' && (
        <g fill="#fff">
          {[[228, 40], [262, 96], [300, 24], [338, 70], [381, 38], [420, 104], [452, 30], [566, 44], [590, 120], [474, 128], [250, 140], [120, 60], [170, 110], [660, 80], [720, 40], [60, 100]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i % 3 ? 0.9 : 1.5} opacity={i % 2 ? 0.6 : 0.95} />
          ))}
        </g>
      )}
      <circle cx={p.ax} cy={p.ay} r="92" fill={`url(#${id}h)`} />
      <circle cx={p.ax} cy={p.ay} r="21" fill={p.astre} />
      <g transform="translate(0 -44)">
      <path d="M0 214l46-26 34 14 52-44 40 30 38-20 44 34 40-46 34 24 30-34 46 42 34-16 40 30 48-42 42 34 36-18 50 36 46-24 38 22 34-18 28 14v120H0z" fill={p.monts[0]} />
      <path d="M132 158l-20 17 14 1 8 9 9-8 12 5zM288 156l-18 21 13-3 7 9 9-10 9 3zM352 146l-16 19 13-1 8 10 8-7 14 5zM566 174l-20 17 14 0 8 8 8-8 12 5z" fill={p.neige} opacity=".9" />
      <path d="M0 236l70-22 60 16 70-26 66 22 60-20 74 24 62-22 66 22 70-18 72 22 60-16 70 16v90H0z" fill={p.monts[1]} />
      <path d="M0 252c90-30 180-26 270-8s190 16 290-10 170-14 240 4v130H0z" fill={`url(#${id}l)`} />
      <g fill={p.pres} opacity=".85">
        {[[196, 243, 9], [208, 240, 12], [222, 244, 8], [560, 238, 10], [574, 235, 13], [590, 238, 9], [604, 237, 7], [90, 240, 10], [104, 237, 13], [690, 234, 11]].map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} />
        ))}
      </g>
      <path d="M0 284c120-34 230-22 330-6s250 20 470-26v120H0z" fill={`url(#${id}p)`} />
      <Vache x={452} y={236} s={0.62} p={p} flip broute />
      <Vache x={262} y={240} s={0.95} p={p} />
      <Vache x={340} y={243} s={0.7} p={p} broute />
      <Vache x={556} y={238} s={1.2} p={p} flip />
      <path d="M0 326c160-34 300-20 420-8s260 8 380-18v140H0z" fill={`url(#${id}q)`} />
      </g>
    </svg>
  )
}
