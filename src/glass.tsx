import { useEffect, useRef, useState } from 'preact/hooks'

/**
 * « Liquid Glass » : flou + saturation + reflets de bord partout (CSS, classe .glass).
 * Les navigateurs Chromium acceptent en plus un filtre SVG dans backdrop-filter : on leur calcule
 * une vraie réfraction (le fond se courbe sur les bords, comme à travers une lentille).
 * Safari ne sait pas le faire dans une page web : il garde le verre dépoli avec reflets.
 */
export const REFRACTION =
  typeof navigator !== 'undefined' &&
  !!(navigator as unknown as { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands.some((b) => b.brand === 'Chromium')

/** Carte de déplacement d'un rectangle arrondi : rouge = décalage horizontal, vert = vertical. */
function carte(w: number, h: number, r: number, bord: number): string {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  if (!g) return ''
  const img = g.createImageData(w, h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - w / 2, py = y + 0.5 - h / 2
      const qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r)
      const mx = Math.max(qx, 0), my = Math.max(qy, 0)
      const l = Math.hypot(mx, my)
      const dist = r - (l + Math.min(Math.max(qx, qy), 0)) // distance au bord, vers l'intérieur
      const nx = l ? (mx / l) * Math.sign(px) : qx > qy ? Math.sign(px) : 0
      const ny = l ? (my / l) * Math.sign(py) : qx > qy ? 0 : Math.sign(py)
      const t = Math.max(0, 1 - Math.max(dist, 0) / bord)
      const f = 1 - Math.sqrt(1 - t * t) // profil bombé
      const i = (y * w + x) * 4
      img.data[i] = 128 - nx * f * 127
      img.data[i + 1] = 128 - ny * f * 127
      img.data[i + 2] = 128
      img.data[i + 3] = 255
    }
  g.putImageData(img, 0, 0)
  return c.toDataURL()
}

let n = 0
/** Pose la réfraction sur un élément .glass (sans effet hors Chromium). Renvoie la ref et le filtre à rendre. */
export function useLens<T extends HTMLElement>(bord = 22, force = 70) {
  const ref = useRef<T>(null)
  const [id] = useState(() => 'lens' + n++)
  const [map, setMap] = useState<{ url: string; w: number; h: number } | null>(null)
  useEffect(() => {
    const el = ref.current
    if (!REFRACTION || !el) return
    const mesure = () => {
      const w = el.offsetWidth, h = el.offsetHeight
      if (!w || !h || w * h > 400_000) return
      const r = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2)
      setMap((m) => (m && m.w === w && m.h === h ? m : { url: carte(w, h, r, Math.min(bord, h / 2)), w, h }))
    }
    const ro = new ResizeObserver(mesure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    if (map) ref.current?.style.setProperty('--lens', `url(#${id})`)
  }, [map])
  const filtre = map && (
    <svg class="lens-def" aria-hidden="true">
      <filter id={id} x="0" y="0" width={map.w} height={map.h} filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
        <feGaussianBlur in="SourceGraphic" stdDeviation="2.500" result="b" />
        <feImage href={map.url} x="0" y="0" width={map.w} height={map.h} result="m" preserveAspectRatio="none" />
        <feDisplacementMap in="b" in2="m" scale={force} xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  )
  return { ref, filtre }
}
