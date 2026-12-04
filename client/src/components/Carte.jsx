// =====================================================================
//  La carte du résultat : les 42 spots de Neptune sur une vraie carte (Leaflet).
//  - fond OpenStreetMap (adouci en CSS ; assombri en mode sombre) ;
//  - cercle = INDICE du spot (taille et couleur), PAS une zone de pollution,
//    avec le rang de la liste à l'intérieur et une étiquette « nom · indice » ;
//  - plus pâle = basé sur peu de sessions ; gris = aucune session (pas d'indice) ;
//  - mêmes valeurs que la liste (affichage.js), survol lié dans les deux sens ;
//  - après vérification : anneau orange = anomalie, pointillé = cas rejoué.
//  Sans connexion, le fond ne s'affiche pas mais les cercles restent justes.
// =====================================================================
import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { INDICE_MAX, cliquerSpot, resultatAffiche } from './affichage.js';
import { nombre, pluriel } from '../detective/format.js';

// ---------- Fond de carte : tuiles OpenStreetMap (sans clé ; la mention des contributeurs est obligatoire) ----------
const FOND = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">les contributeurs d’OpenStreetMap</a>';
// Marges du cadrage : de la place pour les cercles et les étiquettes près des bords
const MARGES = { paddingTopLeft: [40, 44], paddingBottomRight: [40, 36] };
const COTE_BASQUE = L.latLngBounds([43.27, -2.25], [43.74, -1.35]);

// ---------- Encodage d'un spot ----------
const rayon = (indice) => 9 + 3.5 * Math.min(indice, INDICE_MAX); // 0 → 9 px, 3 → 19,5 px
// Couleur : jaune orangé (faible) → rouge (forte)
const teinte = (indice) => Math.round(42 - (42 * Math.min(indice, INDICE_MAX)) / INDICE_MAX);
// Fiabilité : plus pâle quand l'indice repose sur peu de sessions
const opacite = (nb) => 0.45 + (0.45 * Math.min(nb, 5)) / 5;
// Étiquette permanente : nom court du spot (sans la ville) et indice, comme dans la liste
const nomCourt = (spot) => spot.replace(/\s*\(.*\)$/, '');
const largeurTexte = (t) => t.length * 6.4;
const echapper = (t) =>
  String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const HTML_SPOT = `<span class="spot-lien"></span>
<span class="spot-corps">
  <span class="spot-anneau"></span>
  <span class="spot-cercle"><span class="spot-rang"></span></span>
  <span class="spot-etiquette"></span>
</span>`;

// Écarte les cercles qui se chevauchent (en pixels, au zoom courant) ; un trait relie chacun à sa vraie position
function ecarter(points) {
  const pos = points.map((p) => ({ ...p, x: p.vx, y: p.vy }));
  for (let tour = 0; tour < 80; tour++) {
    for (let i = 0; i < pos.length; i++) {
      for (let j = i + 1; j < pos.length; j++) {
        const a = pos[i];
        const b = pos[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        const min = a.r + b.r + 3;
        if (d >= min) continue;
        if (d < 0.01) [dx, dy, d] = [0, 1, 1];
        const pousse = (min - d) / 2;
        a.x -= (dx / d) * pousse;
        a.y -= (dy / d) * pousse;
        b.x += (dx / d) * pousse;
        b.y += (dy / d) * pousse;
      }
    }
  }
  return pos;
}

// Contenu de la bulle (mêmes valeurs que la ligne de la liste)
function contenuBulle(spot, l, nbAnomalies) {
  if (!l) return `<strong>${echapper(spot)}</strong><span>Aucune session dans Neptune : pas d’indice.</span>`;
  const ancienne =
    l.actuel && l.actuel.indice !== l.indice ? `<s class="mer-ancienne">${nombre(l.actuel.indice)}</s> ` : '';
  return `<strong>${echapper(spot)}</strong>
<span class="carte-bulle-valeur">${ancienne}${nombre(l.indice)} <small>/ ${INDICE_MAX} · rang ${l.rang}</small></span>
<span>basé sur ${pluriel(l.nb_sessions, 'session')}</span>${
    nbAnomalies ? `<span class="carte-bulle-alerte">${pluriel(nbAnomalies, 'anomalie')}</span>` : ''
  }`;
}

export default function Carte({ classement, spots, detective, survol, setSurvol }) {
  const { verifie, lignes, anomaliesParSpot, spotsRejoues } = resultatAffiche(classement, detective);
  const cadre = useRef(null);
  const carte = useRef(null);
  const marqueurs = useRef(new Map()); // spot → marqueur Leaflet
  const tous = useRef(null); // l'emprise de tous les spots
  // Les gestionnaires Leaflet sont créés une fois : ils lisent toujours les valeurs à jour ici
  const actuel = useRef({});
  actuel.current = { detective, setSurvol };
  const [, setVue] = useState(0); // change à chaque zoom : recalcule l’écartement des cercles
  const [horsLigne, setHorsLigne] = useState(false);

  // 1. La carte, créée une seule fois
  useEffect(() => {
    const map = L.map(cadre.current, { zoomSnap: 0.25, scrollWheelZoom: false, zoomControl: true });
    L.tileLayer(FOND, { attribution: ATTRIBUTION, maxZoom: 19 })
      .on('tileerror', () => setHorsLigne(true))
      .on('tileload', () => setHorsLigne(false))
      .addTo(map);
    map.attributionControl.setPrefix(false);
    // La molette ne zoome qu'une fois la carte sélectionnée (sinon elle bloquerait le défilement de la page)
    map.on('focus', () => map.scrollWheelZoom.enable());
    map.on('blur', () => map.scrollWheelZoom.disable());
    map.on('zoomend', () => setVue((v) => v + 1));
    carte.current = map;
    // La carte suit la taille de son cadre (panneau ouvert ou fermé, fenêtre redimensionnée) et se recadre
    const observateur = new ResizeObserver(() => {
      map.invalidateSize();
      if (tous.current) map.fitBounds(tous.current, MARGES);
    });
    observateur.observe(cadre.current);
    const liste = marqueurs.current;
    return () => {
      observateur.disconnect();
      map.remove();
      carte.current = null;
      liste.clear();
    };
  }, []);

  // 2. Un marqueur par spot, et le cadrage sur tous les spots
  useEffect(() => {
    const map = carte.current;
    if (!map || !spots.length) return;
    for (const m of marqueurs.current.values()) m.remove();
    marqueurs.current.clear();
    // D'abord le cadrage : Leaflet ne crée les marqueurs qu'une fois la vue de la carte fixée
    tous.current = L.latLngBounds(spots.map((s) => [s.lat, s.lng]));
    map.fitBounds(tous.current, MARGES);
    for (const s of spots) {
      const m = L.marker([s.lat, s.lng], {
        icon: L.divIcon({ className: 'spot', html: HTML_SPOT, iconSize: [0, 0] }),
        keyboard: true,
        riseOnHover: true,
      });
      m.on('mouseover', () => actuel.current.setSurvol(s.spot));
      m.on('mouseout', () => actuel.current.setSurvol(null));
      m.on('click', () => cliquerSpot(actuel.current.detective, s.spot));
      m.bindTooltip('', { className: 'carte-bulle', direction: 'top', opacity: 1 });
      m.addTo(map);
      const el = m.getElement();
      el.setAttribute('role', 'button');
      el.addEventListener('focus', () => actuel.current.setSurvol(s.spot));
      el.addEventListener('blur', () => actuel.current.setSurvol(null));
      el.addEventListener('keydown', (e) => {
        if (e.key === ' ') {
          e.preventDefault();
          cliquerSpot(actuel.current.detective, s.spot);
        }
      });
      marqueurs.current.set(s.spot, m);
    }
  }, [spots]);

  // 3. À chaque rendu : valeurs, couleurs, anneaux, survol, écartement des cercles
  useEffect(() => {
    const map = carte.current;
    if (!map || !marqueurs.current.size) return;
    const parSpot = new Map(lignes.map((l) => [l.spot, l]));
    const largeur = map.getSize().x;

    const points = [];
    for (const [spot, m] of marqueurs.current) {
      const l = parSpot.get(spot);
      const p = map.latLngToContainerPoint(m.getLatLng());
      if (l) points.push({ spot, m, l, vx: p.x, vy: p.y, r: rayon(l.indice) });
      else {
        const el = m.getElement();
        el.classList.add('spot-vide');
        el.classList.remove('avec-indice', 'choisi');
        el.classList.toggle('survole', survol === spot);
        el.setAttribute('aria-label', `${spot} : aucune session, pas d’indice`);
        m.setZIndexOffset(0);
        m.setTooltipContent(contenuBulle(spot, null, 0));
        m.getTooltip().options.offset = L.point(0, -6);
      }
    }

    // Étiquettes sans chevauchement : le 1er du classement d'abord, à gauche (la mer), sinon à droite, sinon cachée
    const places = ecarter(points).sort((a, b) => a.l.rang - b.l.rang);
    const occupees = places.map((p) => ({ x1: p.x - p.r, x2: p.x + p.r, y1: p.y - p.r, y2: p.y + p.r }));
    const chevauche = (b) => occupees.some((o) => b.x1 < o.x2 && b.x2 > o.x1 && b.y1 < o.y2 && b.y2 > o.y1);
    for (const p of places) {
      const w = largeurTexte(`${nomCourt(p.spot)} · ${nombre(p.l.indice)}`);
      const gauche = { x1: p.x - p.r - 8 - w, x2: p.x - p.r - 8, y1: p.y - 10, y2: p.y + 10 };
      const droite = { x1: p.x + p.r + 8, x2: p.x + p.r + 8 + w, y1: p.y - 10, y2: p.y + 10 };
      const dedans = (b) => b.x1 > 2 && b.x2 < largeur - 2;
      p.cote = [['gauche', gauche], ['droite', droite]].find(([, b]) => dedans(b) && !chevauche(b))?.[0] ?? 'cachee';
      if (p.cote !== 'cachee') occupees.push(p.cote === 'gauche' ? gauche : droite);
    }

    for (const p of places) {
      const { spot, m, l, r } = p;
      const el = m.getElement();
      const nbAnomalies = anomaliesParSpot.get(spot) ?? 0;
      el.classList.add('avec-indice');
      el.classList.remove('spot-vide');
      el.classList.toggle('survole', survol === spot);
      el.classList.toggle('choisi', detective.groupe === spot);
      el.style.setProperty('--d', `${2 * r}px`);
      el.style.setProperty('--teinte', teinte(l.indice));
      el.style.setProperty('--opacite', opacite(l.nb_sessions));
      el.setAttribute(
        'aria-label',
        `${spot} : indice ${nombre(l.indice)}, rang ${l.rang}, basé sur ${pluriel(l.nb_sessions, 'session')}${
          verifie && nbAnomalies ? `, ${pluriel(nbAnomalies, 'anomalie')}` : ''
        }`,
      );
      m.setZIndexOffset(1000 - l.rang); // les spots avec un indice passent devant, le 1er en haut

      // Écartement : le cercle est décalé, un trait le relie à la vraie position
      const dx = p.x - p.vx;
      const dy = p.y - p.vy;
      const distance = Math.hypot(dx, dy);
      el.querySelector('.spot-corps').style.transform = `translate(${dx}px, ${dy}px)`;
      const lien = el.querySelector('.spot-lien');
      lien.style.width = `${distance}px`;
      lien.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
      lien.classList.toggle('visible', distance > r * 0.8);

      el.querySelector('.spot-rang').textContent = l.rang;
      const anneau = el.querySelector('.spot-anneau');
      anneau.classList.toggle('visible', verifie && nbAnomalies > 0);
      anneau.classList.toggle('rejoue', verifie && spotsRejoues.has(spot));

      const etiquette = el.querySelector('.spot-etiquette');
      etiquette.textContent = `${nomCourt(spot)} · ${nombre(l.indice)}`;
      etiquette.classList.toggle('a-droite', p.cote === 'droite');
      etiquette.classList.toggle('cachee', p.cote === 'cachee');

      m.setTooltipContent(contenuBulle(spot, l, verifie ? nbAnomalies : 0));
      m.getTooltip().options.offset = L.point(dx, dy - r - 4);
    }

    // La bulle du spot survolé (depuis la carte OU depuis la liste)
    for (const [spot, m] of marqueurs.current) {
      if (spot === survol) m.openTooltip();
      else if (m.isTooltipOpen()) m.closeTooltip();
    }
  });

  const cadrer = (zone) => {
    const map = carte.current;
    if (!map || !tous.current) return;
    map.flyToBounds(zone === 'basque' ? COTE_BASQUE : tous.current, { ...MARGES, duration: 0.8 });
  };

  return (
    <section className="carte carte-spots" aria-labelledby="titre-carte">
      <header className="carte-entete">
        <div>
          <h2 id="titre-carte">Carte des spots</h2>
          <p className="legende">Les mêmes valeurs que le classement, à la position de chaque spot.</p>
        </div>
        <div className="carte-raccourcis" role="group" aria-label="Cadrer la carte">
          <button type="button" onClick={() => cadrer('tout')}>
            Tous les spots
          </button>
          <button type="button" onClick={() => cadrer('basque')}>
            Côte basque
          </button>
        </div>
      </header>

      <div className="carte-corps">
        <div className="carte-cadre">
          <div ref={cadre} className="carte-leaflet" aria-label="Carte des spots de Neptune et de leur indice de pollution" />
          {horsLigne && (
            <p className="carte-hors-ligne" role="status">
              Fond de carte indisponible (pas de connexion). Les cercles et leurs valeurs restent justes.
            </p>
          )}
        </div>

        <div className="carte-cote">
          <ul className="carte-legende">
            <li>
              <span className="pastille pastille-indice" aria-hidden="true" /> Cercle = indice du spot (taille et couleur),
              pas une zone de pollution
            </li>
            <li>
              <span className="pastille pastille-pale" aria-hidden="true" /> Plus pâle = basé sur peu de sessions
            </li>
            <li>
              <span className="pastille pastille-vide" aria-hidden="true" /> Gris = aucune session, pas d’indice
            </li>
            {verifie && (
              <li>
                <span className="pastille pastille-anomalie" aria-hidden="true" /> Anneau orange = anomalie détectée
                (pointillé : cas rejoué)
              </li>
            )}
          </ul>
          <p className="astuce">
            Le numéro dans un cercle est le rang du spot dans la liste. Survolez un cercle pour le détail, cliquez pour
            vérifier ce spot. Pour zoomer à la molette, cliquez d’abord sur la carte.
          </p>
        </div>
      </div>
    </section>
  );
}
