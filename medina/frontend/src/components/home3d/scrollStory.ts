/**
 * Chorégraphie de la scène 3D pilotée par le défilement.
 *
 * Chaque section de l'accueil porte un attribut `data-scene="<nom>"`. À chaque
 * nom correspond une « image clé » (position, rotation, échelle de l'objet,
 * distance de la caméra…). La position de défilement est convertie en une
 * interpolation entre les deux images clés qui l'encadrent : l'état est donc
 * une fonction pure du défilement. Remonter la page rejoue exactement le
 * chemin inverse, sans saut. Le lissage (amortissement) est appliqué image par
 * image dans la boucle de rendu.
 *
 * L'état est un objet mutable partagé (pas d'état React) : aucun re-rendu React
 * n'est déclenché pendant le défilement.
 */

export interface ImageCle {
  /** Position horizontale en fraction de la demi-largeur visible (-1 = bord gauche, 1 = bord droit). */
  x: number;
  /** Position verticale en fraction de la demi-hauteur visible (-1 = bas, 1 = haut). */
  y: number;
  echelle: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  /** Distance caméra → origine. */
  camZ: number;
  /** Écartement des carreaux de zellige en orbite (1 = normal). */
  ecart: number;
  /** Opacité du calque 3D (sur mobile, la scène passe derrière le texte). */
  opacite: number;
}

type Partielle = Partial<ImageCle>;

const BASE: ImageCle = { x: 0, y: 0, echelle: 1, rotX: 0, rotY: 0, rotZ: 0, camZ: 8, ecart: 1, opacite: 1 };
const TOUR = Math.PI * 2;

/**
 * Images clés par section (bureau) et ajustements mobiles (< 1024 px).
 * Quand une section contient une zone vide `[data-vase-zone]` visible, x, y et
 * l'échelle sont recalculés à partir de la position réelle de cette zone :
 * l'objet vient s'y loger quelle que soit la taille de l'écran. Les valeurs
 * ci-dessous servent alors de repli (zones masquées sur mobile, par exemple).
 */
export const IMAGES_CLES: Record<string, { bureau: Partielle; mobile?: Partielle }> = {
  hero: {
    bureau: { x: 0.5, y: -0.05, echelle: 0.8, rotX: 0.06, rotY: 0, camZ: 8 },
    mobile: { x: 0, y: 0.45, echelle: 0.5, camZ: 8.5 }
  },
  categories: {
    bureau: { x: -0.56, y: 0, echelle: 0.75, rotX: -0.08, rotY: TOUR * 0.38, rotZ: 0.07, camZ: 8.4, ecart: 1.25 },
    mobile: { x: 0, y: 0.1, echelle: 0.5, opacite: 0.2 }
  },
  vedettes: {
    bureau: { x: 0.7, y: 0.5, echelle: 0.4, rotX: 0.2, rotY: TOUR * 0.75, rotZ: -0.12, camZ: 9, ecart: 0.7 },
    mobile: { x: 0.3, y: 0.3, echelle: 0.4, opacite: 0.12 }
  },
  retrait: {
    bureau: { x: 1.45, y: 0.15, echelle: 0.42, rotX: 0.1, rotY: TOUR, rotZ: -0.2, camZ: 9, ecart: 0.5 },
    mobile: { x: 1.6, opacite: 0 }
  },
  savoirfaire: {
    bureau: { x: 0, y: -0.1, echelle: 0.9, rotX: 0.14, rotY: TOUR * 1.3, rotZ: 0, camZ: 7.4, ecart: 2.1 },
    mobile: { x: 0, y: 0, echelle: 0.6, opacite: 0.22 }
  },
  boutiques: {
    bureau: { x: 0.56, y: 0, echelle: 0.75, rotX: -0.05, rotY: TOUR * 1.62, rotZ: -0.06, camZ: 8.3, ecart: 1.2 },
    mobile: { x: 0, y: 0.1, echelle: 0.5, opacite: 0.18 }
  },
  retrait2: {
    bureau: { x: 1.5, y: 0.1, echelle: 0.45, rotX: 0.1, rotY: TOUR * 1.9, rotZ: -0.2, camZ: 9, ecart: 0.5 },
    mobile: { x: 1.6, opacite: 0 }
  },
  final: {
    bureau: { x: 0.52, y: 0, echelle: 0.7, rotX: 0.08, rotY: TOUR * 2, rotZ: 0, camZ: 7.8, ecart: 1.5 },
    mobile: { x: 0, y: 0.3, echelle: 0.5, opacite: 0.25 }
  }
};

/** Hauteur de la jarre en unités de scène (échelle 1) et largeur avec les anses. */
export const HAUTEUR_OBJET = 3;
export const LARGEUR_OBJET = 2.3;
export const FOV = 35;

export function imageCle(nom: string, mobile: boolean): ImageCle {
  const def = IMAGES_CLES[nom] ?? IMAGES_CLES.hero;
  return { ...BASE, ...def.bureau, ...(mobile ? def.mobile : {}) };
}

/** Lissage « smoothstep » : départ et arrivée en douceur entre deux sections. */
const adoucir = (t: number) => t * t * (3 - 2 * t);

export function interpoler(a: ImageCle, b: ImageCle, t: number): ImageCle {
  const k = adoucir(Math.min(1, Math.max(0, t)));
  const r = {} as ImageCle;
  (Object.keys(BASE) as Array<keyof ImageCle>).forEach((cle) => {
    r[cle] = a[cle] + (b[cle] - a[cle]) * k;
  });
  return r;
}

/** État partagé entre le DOM (défilement, pointeur) et la boucle de rendu. */
export const etatScene = {
  cible: imageCle("hero", false),
  /** Pointeur normalisé (-1..1), pour le suivi de souris. */
  pointeur: { x: 0, y: 0 },
  /** Rotation manuelle (glisser) et son inertie. */
  glisser: { actif: false, angle: 0, vitesse: 0, dernierX: 0, inclinaison: 0 },
  mouvementReduit: false
};

interface Ancre {
  nom: string;
  position: number;
  /** Surcharge calculée depuis la zone `[data-vase-zone]` de la section. */
  zone?: Pick<ImageCle, "x" | "y" | "echelle">;
}

/**
 * Branche le défilement : calcule la position de chaque section et met à jour
 * `etatScene.cible`. `calque` est le conteneur collant du canvas.
 * Retourne une fonction de nettoyage.
 */
export function brancherDefilement(calque: HTMLElement, onOpacite: (o: number) => void): () => void {
  let ancres: Ancre[] = [];
  let mobile = window.innerWidth < 1024;
  let rafId = 0;
  const tanDemiFov = Math.tan(((FOV / 2) * Math.PI) / 180);

  const mesurer = () => {
    mobile = window.innerWidth < 1024;
    const vh = window.innerHeight;
    const maxDefilement = Math.max(0, document.documentElement.scrollHeight - vh);
    const piste = calque.parentElement!.getBoundingClientRect();
    const hautHistoire = piste.top + window.scrollY;
    const basHistoire = piste.bottom + window.scrollY;
    const largeurCanvas = calque.offsetWidth;
    const hauteurCanvas = calque.offsetHeight;
    const gaucheCanvas = calque.getBoundingClientRect().left;

    const elements = Array.from(document.querySelectorAll<HTMLElement>("[data-scene]"));
    ancres = elements.map((el, i) => {
      const r = el.getBoundingClientRect();
      const haut = r.top + window.scrollY;
      // Ancre atteinte quand le centre de la section passe au centre de l'écran
      // (première ancre : haut de page ; dernière : bas de page).
      let position = haut + r.height / 2 - vh / 2;
      if (i === 0) position = Math.min(position, 0);
      if (i === elements.length - 1) position = Math.min(Math.max(position, 0), maxDefilement);
      position = Math.min(position, maxDefilement);

      const ancre: Ancre = { nom: el.dataset.scene!, position };
      const zoneEl = el.querySelector<HTMLElement>("[data-vase-zone]");
      const zr = zoneEl?.getBoundingClientRect();
      if (zoneEl && zr && zr.width > 0 && zr.height > 0) {
        const camZ = imageCle(ancre.nom, mobile).camZ;
        // Position de la zone dans le canvas au moment où l'ancre est atteinte.
        // Calque collant : sous l'en-tête en haut de page, bloqué en bas de la piste en fin de page.
        const hautCanvas = hautHistoire - position > 0 ? hautHistoire - position : Math.min(0, basHistoire - position - hauteurCanvas);
        const cx = zr.left + zr.width / 2 - gaucheCanvas;
        const cy = zr.top + window.scrollY + zr.height / 2 - position - hautCanvas;
        const unitesParPixel = (2 * camZ * tanDemiFov) / hauteurCanvas;
        const echelle = Math.min(
          (zr.height * 0.82 * unitesParPixel) / HAUTEUR_OBJET,
          (zr.width * 0.9 * unitesParPixel) / LARGEUR_OBJET
        );
        ancre.zone = { x: (cx / largeurCanvas) * 2 - 1, y: 1 - (cy / hauteurCanvas) * 2, echelle };
      }
      return ancre;
    });
    calculer();
  };

  const cle = (a: Ancre) => ({ ...imageCle(a.nom, mobile), ...(a.zone ?? {}) });

  const calculer = () => {
    rafId = 0;
    if (!ancres.length) return;
    const y = window.scrollY;
    let resultat: ImageCle;
    if (y <= ancres[0].position) resultat = cle(ancres[0]);
    else if (y >= ancres[ancres.length - 1].position) resultat = cle(ancres[ancres.length - 1]);
    else {
      let i = 0;
      while (i < ancres.length - 1 && y > ancres[i + 1].position) i++;
      const a = ancres[i];
      const b = ancres[i + 1];
      const t = (y - a.position) / Math.max(1, b.position - a.position);
      resultat = interpoler(cle(a), cle(b), t);
    }
    etatScene.cible = resultat;
    onOpacite(resultat.opacite);
  };

  const surDefilement = () => {
    if (!rafId) rafId = requestAnimationFrame(calculer);
  };

  mesurer();
  window.addEventListener("scroll", surDefilement, { passive: true });
  window.addEventListener("resize", mesurer);
  // Les hauteurs changent quand les données et les images arrivent.
  const observateur = new ResizeObserver(() => mesurer());
  observateur.observe(document.body);

  return () => {
    window.removeEventListener("scroll", surDefilement);
    window.removeEventListener("resize", mesurer);
    observateur.disconnect();
    if (rafId) cancelAnimationFrame(rafId);
  };
}

/**
 * Interactions : suivi de souris (toute la page, sans bloquer quoi que ce soit)
 * et rotation par glisser dans les zones `[data-vase-zone]` (souris ou doigt).
 * Les zones ont `touch-action: pan-y` : le défilement vertical tactile reste
 * natif, seul un geste horizontal fait tourner l'objet.
 */
export function brancherPointeur(): () => void {
  const g = etatScene.glisser;

  const deplacement = (e: PointerEvent) => {
    if (e.pointerType === "mouse") {
      etatScene.pointeur.x = (e.clientX / window.innerWidth) * 2 - 1;
      etatScene.pointeur.y = (e.clientY / window.innerHeight) * 2 - 1;
    }
    if (g.actif) {
      const dx = e.clientX - g.dernierX;
      g.dernierX = e.clientX;
      const delta = dx * 0.012;
      g.angle += delta;
      // Vitesse lissée pour l'inertie au relâchement.
      g.vitesse = g.vitesse * 0.6 + (delta / (1 / 60)) * 0.4;
    }
  };

  const appui = (e: PointerEvent) => {
    const cible = e.target as Element | null;
    if (!cible?.closest?.("[data-vase-zone]")) return;
    if (cible.closest("a, button, input, select, textarea")) return;
    g.actif = true;
    g.dernierX = e.clientX;
    g.vitesse = 0;
    document.documentElement.classList.add("medina-vase-glisse");
  };

  const relachement = () => {
    if (!g.actif) return;
    g.actif = false;
    document.documentElement.classList.remove("medina-vase-glisse");
  };

  window.addEventListener("pointermove", deplacement, { passive: true });
  window.addEventListener("pointerdown", appui, { passive: true });
  window.addEventListener("pointerup", relachement, { passive: true });
  window.addEventListener("pointercancel", relachement, { passive: true });
  window.addEventListener("blur", relachement);

  return () => {
    window.removeEventListener("pointermove", deplacement);
    window.removeEventListener("pointerdown", appui);
    window.removeEventListener("pointerup", relachement);
    window.removeEventListener("pointercancel", relachement);
    window.removeEventListener("blur", relachement);
    relachement();
  };
}
