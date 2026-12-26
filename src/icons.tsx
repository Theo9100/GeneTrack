import { Baby, Bell, Bug, CircleMinus, Flame, Heart, Hourglass, LogIn, Pill, ShieldPlus, Stethoscope, Syringe, Truck } from 'lucide-preact'

/** Tête de bovin, dans le style des icônes Lucide. */
export const Cow = ({ size = 22, strokeWidth = 2 }: { size?: number; strokeWidth?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={strokeWidth} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M7 8.8C4.6 8.6 2.8 7.2 2.5 5c2.3 0 4 .7 4.8 2.2M17 8.8c2.4-.2 4.2-1.6 4.5-3.8-2.3 0-4 .7-4.8 2.2" />
    <path d="M7.2 7.6C7.8 5.8 9.8 5 12 5s4.2.8 4.8 2.6v5.6l1 2.6c.8 2.6-2 4.7-5.8 4.7s-6.6-2.1-5.8-4.7l1-2.6z" />
    <path d="M10.2 16.8v.1M13.8 16.8v.1M9.8 10.6v.1M14.2 10.6v.1" stroke-width={strokeWidth + 0.4} />
  </svg>
)

/** Un type d'événement = une icône + une couleur, partout dans l'app. */
export const KIND = {
  animal: { Icon: Cow, nom: 'Animal' },
  velage: { Icon: Baby, nom: 'Vêlage' },
  chaleur: { Icon: Flame, nom: 'Chaleurs' },
  repro: { Icon: Heart, nom: 'Saillie' },
  diag: { Icon: Stethoscope, nom: 'Diagnostic' },
  rappel: { Icon: Bell, nom: 'Rappel' },
  attente: { Icon: Hourglass, nom: 'Attente' },
  soin: { Icon: Syringe, nom: 'Soin' },
  vaccin: { Icon: ShieldPlus, nom: 'Vaccin' },
  vermifuge: { Icon: Bug, nom: 'Vermifuge' },
  medicament: { Icon: Pill, nom: 'Médicament' },
  vente: { Icon: Truck, nom: 'Vente' },
  entree: { Icon: LogIn, nom: 'Entrée' },
  sortie: { Icon: CircleMinus, nom: 'Sortie' },
} as const
export type Kind = keyof typeof KIND

export function Glyph({ k, size = 34 }: { k: Kind; size?: number }) {
  const { Icon, nom } = KIND[k]
  return (
    <span class={'glyph k-' + k} style={{ width: `${size}px`, height: `${size}px` }} title={nom}>
      <Icon size={Math.round(size * 0.58)} />
    </span>
  )
}
