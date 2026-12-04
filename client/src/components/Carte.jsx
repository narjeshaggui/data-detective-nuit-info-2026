// =====================================================================
//  La carte du résultat : les 42 spots de Neptune sur une vraie carte (Leaflet).
//  - fond OpenStreetMap (adouci en CSS ; assombri en mode sombre) ;
//  - cercle = INDICE du spot (taille et couleur), PAS une zone de pollution,
//    avec le rang de la liste à l'intérieur et une étiquette « nom · indice » ;
//  - plus pâle = basé sur peu de sessions ; gris = aucune session (pas d'indice) ;
//  - mêmes valeurs que la liste (affichage.js), survol lié dans les deux sens ;
//  - après vérification : anneau orange = anomalie, pointillé = cas rejoué.
//  Sans connexion, un fond de secours (côtes simplifiées) remplace les tuiles ; les cercles restent justes.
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
// Fond de secours SANS connexion : côtes simplifiées (latitude, longitude), affichées seulement si les tuiles
// OpenStreetMap ne se chargent pas. La carte n'est jamais vide pendant une démo hors ligne.
const TERRES_SECOURS = [
  [[53.6,8],[51.4,4],[51.1,2.5],[50.2,1.6],[49.5,0.4],[49.47,0.1],[49.3,-0.2],[49.38,-0.9],[49.36,-1.1],[49.68,-1.26],[49.65,-1.62],[49.72,-1.94],[49.4,-1.85],[49,-1.6],[48.75,-1.57],[48.65,-1.4],[48.65,-1.9],[48.62,-2.3],[48.52,-2.7],[48.8,-3],[48.83,-3.5],[48.7,-4],[48.6,-4.6],[48.4,-4.77],[48.3,-4.6],[48.2,-4.55],[48.1,-4.3],[48.04,-4.73],[47.8,-4.37],[47.85,-4],[47.7,-3.4],[47.5,-3.1],[47.52,-2.8],[47.3,-2.5],[47.25,-2.2],[47.1,-2.15],[46.9,-2],[46.5,-1.8],[46.25,-1.4],[46.15,-1.15],[45.95,-1.1],[45.7,-1.2],[45.57,-1.07],[45.4,-1.15],[45,-1.2],[44.65,-1.25],[44.4,-1.25],[44.1,-1.3],[43.8,-1.38],[43.6,-1.45],[43.48,-1.55],[43.39,-1.66],[43.38,-1.79],[43.32,-2],[43.3,-2.2],[43.42,-2.7],[43.38,-3],[43.43,-3.4],[43.47,-3.8],[43.4,-4.4],[43.47,-5],[43.55,-5.66],[43.66,-5.85],[43.57,-6.3],[43.55,-7.04],[43.79,-7.68],[43.7,-8],[43.48,-8.25],[43.37,-8.4],[43.25,-8.9],[43.1,-9.2],[42.88,-9.27],[42.6,-9.05],[42.4,-8.9],[42.2,-8.8],[41.9,-8.88],[41.7,-8.84],[41.4,-8.75],[41.15,-8.68],[40.64,-8.75],[40.15,-8.87],[39.75,-9],[39.6,-9.07],[39.36,-9.38],[39.1,-9.35],[38.96,-9.42],[38.78,-9.5],[38.7,-9.42],[38.68,-9.3],[38.65,-9.1],[38.42,-9.21],[38.48,-8.9],[38.1,-8.87],[37.9,-8.8],[37.5,-8.87],[37.2,-8.9],[37.02,-8.99],[37.1,-8.6],[37,-8],[37.18,-7.4],[37.15,-6.9],[36.8,-6.4],[36.6,-6.3],[36.6,-2],[37,-1.6],[37.6,-0.9],[38.2,-0.7],[38.75,0.2],[39.4,-0.3],[40.3,0.4],[41,0.9],[41.9,3.2],[43.3,3],[43.4,4.8],[43.1,6],[43.8,7.5],[44.3,8]], // France, Espagne, Portugal
  [[53.6,-3],[53.25,-4.1],[52.4,-4.08],[52.2,-4.4],[52.1,-4.7],[51.9,-5.3],[51.75,-5.1],[51.6,-5],[51.7,-4.5],[51.57,-4.3],[51.57,-4],[51.45,-3.6],[51.45,-3.17],[51.55,-2.7],[51.22,-3],[51.2,-3.48],[51.2,-4],[51.13,-4.24],[51.08,-4.2],[51.02,-4.53],[50.9,-4.6],[50.55,-4.94],[50.42,-5.08],[50.21,-5.48],[50.07,-5.71],[49.96,-5.2],[50.15,-5],[50.33,-4.6],[50.36,-4.14],[50.22,-3.64],[50.45,-3.5],[50.62,-3.4],[50.72,-2.9],[50.6,-2.45],[50.7,-1.9],[50.78,-1.3],[50.75,-0.8],[50.78,0],[50.83,0.4],[51,1],[51.4,1.4],[52.5,1.75],[53.6,0.3]], // Sud de la Grande-Bretagne
  [[52.4,-9.9],[52.1,-10.2],[51.95,-10.4],[51.75,-10],[51.45,-9.8],[51.5,-9.4],[51.65,-8.5],[51.85,-8],[52.1,-7],[52.18,-6.36],[52.4,-6.2],[53.6,-6],[53.6,-10.2]], // Sud de l'Irlande
];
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
    const secours = L.layerGroup(
      TERRES_SECOURS.map((t) => L.polygon(t, { className: 'carte-terre-secours', interactive: false })),
    );
    L.tileLayer(FOND, { attribution: ATTRIBUTION, maxZoom: 19 })
      .on('tileerror', () => {
        setHorsLigne(true);
        if (!map.hasLayer(secours)) secours.addTo(map);
      })
      .on('tileload', () => {
        setHorsLigne(false);
        secours.remove();
      })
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
              Pas de connexion : fond de carte simplifié. Les cercles et leurs valeurs restent justes.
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
