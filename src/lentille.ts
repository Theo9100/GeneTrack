/**
 * Moteur de la lentille « Liquid Glass » de la barre d'onglets (sans dépendance).
 * La lentille est découpée en bandes verticales ; chacune montre une copie des onglets avec sa propre
 * échelle : agrandie au centre, comprimée au bord, comme à travers une goutte. Marche donc dans Safari,
 * qui ne sait pas appliquer de filtre SVG à un backdrop-filter. Tout le mouvement vient de ressorts.
 */
export const COTE = 20 // bandes par bord
export const BANDES = COTE * 2 + 1
const BORD = 22, RECOUVRE = 1 // px : verre courbe de chaque côté ; recouvrement contre les liserés
const PLUS_L = 24, PLUS_H = 14 // px gagnés par la lentille soulevée
const ZOOM = 0.2, ECRASE = 0.16 // grossissement au centre, écrasement vertical au bord
const borne = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

type Pieces = { capsule: HTMLElement; rangee: HTMLElement; base: HTMLElement; lentille: HTMLElement; copies: HTMLElement[]; fond: HTMLElement; lisere: HTMLElement }

export function creeLentille({ capsule, rangee, base, lentille, copies, fond, lisere }: Pieces, n: number, choisir: (i: number) => void) {
  let L = 0, H = 0, cell = 0 // taille de la rangée
  let actif = -1, survol = -1, raf = 0, avant = 0, gauche = 0, debut = 0
  let x = 0, vx = 0, cx = 0 // position, vitesse, cible
  let s = 0, vs = 0, cs = 0 // soulèvement 0 → 1
  let etire = 0, tenu = false, pose = false, plate = false
  const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches
  const mobile = () => matchMedia('(max-width: 959px)').matches
  const centre = (i: number) => (i + 0.5) * cell

  function dessine() {
    if (!L) return
    const visible = actif >= 0 || tenu || pose
    lentille.classList.toggle('vide', !visible)
    const px = devicePixelRatio || 1, net = (v: number) => Math.round(v * px) / px
    const h = borne(s, 0, 1), bord = Math.min(BORD, cell * 0.3)
    const w = net(Math.max(bord * 2 + 8, (cell + PLUS_L * s) * (1 + etire)))
    const t = net(Math.max(24, (H + PLUS_H * s) * (1 - 0.3 * etire)))
    const a = w / 2, x0 = net(x - a), y0 = net((H - t) / 2)
    lentille.style.width = w + 'px'
    lentille.style.height = t + 'px'
    lentille.style.transform = `translate3d(${x0}px,${y0}px,0)`
    lentille.style.setProperty('--h', h.toFixed(3)) // non héritée (@property) : sinon toutes les copies seraient recalculées
    fond.style.opacity = (1 - h * 0.82).toFixed(3)
    lisere.style.opacity = h.toFixed(3)
    lisere.style.setProperty('--reflet', borne(50 - vx / 40, 10, 90).toFixed(1) + '%') // le reflet traîne derrière le mouvement
    capsule.style.transform = `scale(${(1 + 0.022 * h).toFixed(4)})`

    // La rangée normale est percée sous la lentille : on ne voit jamais les onglets en double
    const r = Math.min(t, w) / 2 - 0.5, g = x0 + 0.5, d = x0 + w - 0.5, haut = y0 + 0.5, bas = y0 + t - 0.5
    base.style.clipPath = visible
      ? `path("M-60 -60H${L + 60}V${H + 60}H-60Z M${g + r} ${haut}A${r} ${r} 0 0 0 ${g + r} ${bas}H${d - r}A${r} ${r} 0 0 0 ${d - r} ${haut}Z")`
      : 'none'

    // Loi optique : pente 1/zoom au centre, comprimée au bord, et continue avec l'extérieur
    const m = 1 + ZOOM * h, my = 1 + ZOOM * 0.9 * h, yBord = 1 - ECRASE * h, plat = a - bord
    const p0 = 1 / m, p1 = p0 + 3 * ((a - plat / m) / bord - p0)
    const G = (u: number) => {
      if (u <= plat) return u / m
      const k = (u - plat) / bord
      return plat / m + bord * (p0 * k + ((p1 - p0) * k * k * k) / 3)
    }
    const source = (u: number) => (u < 0 ? -G(-u) : G(u))
    const bande = (i: number, de: number, a2: number, decale: number) => {
      const s0 = source(de), kx = (a2 - de) / (source(a2) - s0)
      const k = borne((Math.abs((de + a2) / 2) - plat) / bord, 0, 1), ky = my + (yBord - my) * k * k
      copies[i].style.transform = `translate(${(decale - (x0 + a + s0) * kx).toFixed(2)}px,${(t / 2 - (H / 2) * ky).toFixed(2)}px) scale(${kx.toFixed(4)},${ky.toFixed(4)})`
      return copies[i].parentElement!.style
    }
    // Au repos, rien n'est déformé : une seule bande suffit, et le texte reste parfaitement net
    const aPlat = h < 0.001
    if (aPlat !== plate) copies.forEach((c, i) => i !== COTE && (c.parentElement!.style.display = aPlat ? 'none' : ''))
    plate = aPlat
    if (aPlat) return void Object.assign(bande(COTE, -a, a, 0), { left: '0', right: '0' })
    const e = bord / COTE
    for (let j = 0; j < COTE; j++) {
      Object.assign(bande(j, -a + j * e, -a + (j + 1) * e, 0), { left: j * e + 'px', width: e + RECOUVRE + 'px' })
      Object.assign(bande(COTE + 1 + j, a - (j + 1) * e, a - j * e, RECOUVRE), { right: j * e + 'px', width: e + RECOUVRE + 'px' })
    }
    Object.assign(bande(COTE, -plat, plat, 0), { left: bord + 'px', right: bord + 'px' })
  }

  function avance(dt: number) {
    vx += ((tenu ? 620 : 250) * (cx - x) - (tenu ? 42 : 21) * vx) * dt
    x += vx * dt
    // Après le relâcher, la goutte reste soulevée le temps du trajet, puis se pose
    if (pose && performance.now() - debut > 170 && Math.abs(cx - x) < cell * 0.3) (pose = false), (cs = 0)
    vs += (360 * (cs - s) - 25 * vs) * dt
    s += vs * dt
    const but = borne(Math.abs(vx) / 2600, 0, 0.32) * (0.45 + 0.55 * borne(s, 0, 1))
    etire += (but - etire) * Math.min(1, dt * 16)
  }
  function image(now: number) {
    const dt = Math.min(0.034, (now - avant) / 1000 || 0.016), pas = Math.max(1, Math.ceil(dt * 240))
    avant = now
    for (let k = 0; k < pas; k++) avance(dt / pas)
    raf = 0
    if (!tenu && !pose && Math.abs(cx - x) < 0.05 && Math.abs(vx) < 1 && Math.abs(cs - s) < 0.002 && Math.abs(vs) < 0.02 && etire < 0.002) fige()
    else dessine(), (raf = requestAnimationFrame(image))
  }
  const anime = () => { if (!raf) (avant = performance.now()), (raf = requestAnimationFrame(image)) }
  function fige() {
    cancelAnimationFrame(raf)
    raf = vx = vs = etire = 0
    x = cx
    s = cs
    dessine()
  }

  const index = (e: PointerEvent) => borne(Math.floor((e.clientX - gauche) / cell), 0, n - 1)
  function vise(e: PointerEvent) {
    const p = e.clientX - gauche, a = cell / 2, b = L - cell / 2
    cx = p < a ? a - Math.min(10, (a - p) * 0.25) : p > b ? b + Math.min(10, (p - b) * 0.25) : p // élastique aux extrémités
    if (index(e) !== survol) {
      if (survol >= 0) navigator.vibrate?.(6)
      survol = index(e)
    }
  }
  const bas = (e: PointerEvent) => {
    if (e.button || !e.isPrimary || !mobile() || !L) return
    gauche = rangee.getBoundingClientRect().left
    tenu = true
    capsule.setPointerCapture(e.pointerId) // avant tout : sinon un relâcher hors de la barre serait perdu
    if (calme()) return
    pose = false
    debut = performance.now()
    survol = -1
    vise(e)
    if (actif < 0) x = cx // pas d'onglet actif (Réglages) : la goutte naît sous le doigt
    cs = 1
    anime()
  }
  const bouge = (e: PointerEvent) => { if (tenu && !calme()) vise(e), anime() }
  const leve = (e: PointerEvent) => {
    if (!tenu) return
    tenu = false
    const i = e.type === 'pointercancel' ? actif : index(e)
    if (i >= 0) cx = centre(i)
    if (calme()) fige()
    else (pose = true), anime()
    if (i >= 0 && i !== actif) choisir((actif = i))
    else if (i >= 0 && e.type !== 'pointercancel') choisir(i)
  }
  // Le geste a déjà choisi l'onglet : seul le clic du clavier (detail 0) suit encore le lien
  const clic = (e: MouseEvent) => { if (mobile() && e.detail && !e.ctrlKey && !e.metaKey) e.preventDefault() }

  capsule.addEventListener('pointerdown', bas)
  capsule.addEventListener('pointermove', bouge)
  capsule.addEventListener('pointerup', leve)
  capsule.addEventListener('pointercancel', leve)
  capsule.addEventListener('click', clic)
  const ro = new ResizeObserver(() => {
    L = rangee.clientWidth
    H = rangee.clientHeight
    cell = L / n
    lentille.style.setProperty('--l', L + 'px')
    lentille.style.setProperty('--ht', H + 'px')
    if (mobile() && !tenu) (pose = false), (cs = 0), (cx = centre(Math.max(actif, 0))), fige()
    else if (!mobile()) (capsule.style.transform = ''), (base.style.clipPath = 'none')
  })
  ro.observe(rangee)

  return {
    /** Onglet actif changé ailleurs (lien, retour) : la pastille glisse ; -1 la fait disparaître. */
    va(i: number) {
      if (i === actif) return
      const cachee = actif < 0
      actif = i
      if (tenu || !L || !mobile()) return
      if (i >= 0) cx = centre(i) // même pendant la pose : un retour immédiat change la destination
      else (pose = false), (cs = 0)
      if (cachee || i < 0 || calme()) fige()
      else anime()
    },
    detruit() {
      ro.disconnect()
      cancelAnimationFrame(raf)
      capsule.removeEventListener('pointerdown', bas)
      capsule.removeEventListener('pointermove', bouge)
      capsule.removeEventListener('pointerup', leve)
      capsule.removeEventListener('pointercancel', leve)
      capsule.removeEventListener('click', clic)
    },
  }
}
