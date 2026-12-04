// =====================================================================
//  La carte du résultat : les 42 spots de Neptune à leur position réelle.
//  - cercle = INDICE du spot (taille et couleur), PAS une zone de pollution ;
//  - plus pâle = basé sur peu de sessions ; gris = aucune session (pas d'indice) ;
//  - mêmes valeurs que la liste (affichage.js), survol lié dans les deux sens ;
//  - après vérification : anneau orange = anomalie, pointillé = cas rejoué.
//  Dessinée en SVG, sans bibliothèque ni connexion : elle marche hors ligne.
// =====================================================================
import { INDICE_MAX, cliquerSpot, resultatAffiche } from './affichage.js';
import { nombre, pluriel } from '../detective/format.js';

// ---------- Projection (équirectangulaire, corrigée à la latitude moyenne) ----------
const CADRE = { lngMin: -10.4, lngMax: 0.4, latMin: 36.6, latMax: 52.4 };
const K = 40; // pixels par degré de latitude
const COS = Math.cos((44.5 * Math.PI) / 180);
const L = (CADRE.lngMax - CADRE.lngMin) * COS * K;
const H = (CADRE.latMax - CADRE.latMin) * K;
const projeter = ([lng, lat]) => [(lng - CADRE.lngMin) * COS * K, (CADRE.latMax - lat) * K];

// Côte basque : trop de spots en quelques kilomètres, on la montre agrandie dans le golfe de Gascogne
const ZOOM = { lngMin: -2.3, lngMax: -1.36, latMin: 43.24, latMax: 43.74 };
const ZOOM_COS = Math.cos((43.5 * Math.PI) / 180);
const ENCART = { x: 46, y: 226, l: 164 };
ENCART.h = (ENCART.l * (ZOOM.latMax - ZOOM.latMin)) / ((ZOOM.lngMax - ZOOM.lngMin) * ZOOM_COS);
const projeterZoom = ([lng, lat]) => [
  ENCART.x + ((lng - ZOOM.lngMin) / (ZOOM.lngMax - ZOOM.lngMin)) * ENCART.l,
  ENCART.y + ((ZOOM.latMax - lat) / (ZOOM.latMax - ZOOM.latMin)) * ENCART.h,
];
const dansZoom = (s) => s.lng >= ZOOM.lngMin && s.lng <= ZOOM.lngMax && s.lat >= ZOOM.latMin && s.lat <= ZOOM.latMax;

// ---------- Fond de carte simplifié (côtes approximatives, longitude puis latitude) ----------
const TERRES = [
  // France, Espagne, Portugal
  [[0.4,49.5],[0.1,49.47],[-0.2,49.3],[-0.9,49.38],[-1.1,49.36],[-1.26,49.68],[-1.62,49.65],[-1.94,49.72],[-1.85,49.4],[-1.6,49.0],[-1.57,48.75],[-1.4,48.65],[-1.9,48.65],[-2.3,48.62],[-2.7,48.52],[-3.0,48.8],[-3.5,48.83],[-4.0,48.7],[-4.6,48.6],[-4.77,48.4],[-4.6,48.3],[-4.55,48.2],[-4.3,48.1],[-4.73,48.04],[-4.37,47.8],[-4.0,47.85],[-3.4,47.7],[-3.1,47.5],[-2.8,47.52],[-2.5,47.3],[-2.2,47.25],[-2.15,47.1],[-2.0,46.9],[-1.8,46.5],[-1.4,46.25],[-1.15,46.15],[-1.1,45.95],[-1.2,45.7],[-1.07,45.57],[-1.15,45.4],[-1.2,45.0],[-1.25,44.65],[-1.25,44.4],[-1.3,44.1],[-1.38,43.8],[-1.45,43.6],[-1.55,43.48],[-1.66,43.39],[-1.79,43.38],[-2.0,43.32],[-2.2,43.3],[-2.7,43.42],[-3.0,43.38],[-3.4,43.43],[-3.8,43.47],[-4.4,43.4],[-5.0,43.47],[-5.66,43.55],[-5.85,43.66],[-6.3,43.57],[-7.04,43.55],[-7.68,43.79],[-8.0,43.7],[-8.25,43.48],[-8.4,43.37],[-8.9,43.25],[-9.2,43.1],[-9.27,42.88],[-9.05,42.6],[-8.9,42.4],[-8.8,42.2],[-8.88,41.9],[-8.84,41.7],[-8.75,41.4],[-8.68,41.15],[-8.75,40.64],[-8.87,40.15],[-9.0,39.75],[-9.07,39.6],[-9.38,39.36],[-9.35,39.1],[-9.42,38.96],[-9.5,38.78],[-9.42,38.7],[-9.3,38.68],[-9.1,38.65],[-9.21,38.42],[-8.9,38.48],[-8.87,38.1],[-8.8,37.9],[-8.87,37.5],[-8.9,37.2],[-8.99,37.02],[-8.6,37.1],[-8.0,37.0],[-7.4,37.18],[-6.9,37.15],[-6.4,36.8],[-6.3,36.6],[-2.0,36.6],[-1.6,37.0],[-0.9,37.6],[-0.7,38.2],[0.2,38.75],[-0.3,39.4],[0.4,40.3]],
  // Sud de la Grande-Bretagne
  [[-4.08,52.4],[-4.4,52.2],[-4.7,52.1],[-5.3,51.9],[-5.1,51.75],[-5.0,51.6],[-4.5,51.7],[-4.3,51.57],[-4.0,51.57],[-3.6,51.45],[-3.17,51.45],[-2.7,51.55],[-3.0,51.22],[-3.48,51.2],[-4.0,51.2],[-4.24,51.13],[-4.2,51.08],[-4.53,51.02],[-4.6,50.9],[-4.94,50.55],[-5.08,50.42],[-5.48,50.21],[-5.71,50.07],[-5.2,49.96],[-5.0,50.15],[-4.6,50.33],[-4.14,50.36],[-3.64,50.22],[-3.5,50.45],[-3.4,50.62],[-2.9,50.72],[-2.45,50.6],[-1.9,50.7],[-1.3,50.78],[-0.8,50.75],[0.0,50.78],[0.4,50.83],[0.4,52.4]],
  // Sud de l'Irlande
  [[-9.9,52.4],[-10.2,52.1],[-10.4,51.95],[-10.0,51.75],[-9.8,51.45],[-9.4,51.5],[-8.5,51.65],[-8.0,51.85],[-7.0,52.1],[-6.36,52.18],[-6.2,52.4]],
];
const TERRE_ZOOM = [[-1.425,43.74],[-1.43,43.706],[-1.437,43.68],[-1.44,43.66],[-1.455,43.62],[-1.48,43.58],[-1.505,43.545],[-1.52,43.532],[-1.522,43.524],[-1.535,43.505],[-1.55,43.49],[-1.557,43.484],[-1.564,43.474],[-1.568,43.465],[-1.574,43.457],[-1.592,43.44],[-1.605,43.424],[-1.621,43.41],[-1.655,43.39],[-1.675,43.385],[-1.69,43.395],[-1.73,43.385],[-1.765,43.375],[-1.79,43.39],[-1.83,43.37],[-1.88,43.335],[-1.92,43.332],[-1.95,43.325],[-1.972,43.322],[-1.99,43.317],[-2.03,43.322],[-2.08,43.305],[-2.13,43.292],[-2.166,43.285],[-2.2,43.301],[-2.23,43.299],[-2.3,43.295],[-2.3,43.24],[-1.36,43.24],[-1.36,43.74]];

const chemin = (points, proj) => `M${points.map((p) => proj(p).map((v) => v.toFixed(1)).join(',')).join('L')}Z`;
// Chaque terre commence et finit sur un bord de la carte : « Z » la referme le long de ce bord
const TERRES_D = TERRES.map((t) => chemin(t, projeter));
const TERRE_ZOOM_D = chemin(TERRE_ZOOM, projeterZoom);

const ETIQUETTES = [
  { texte: 'FRANCE', p: [0.3, 47.6], fin: true },
  { texte: 'ESPAGNE', p: [-4.6, 41.2] },
  { texte: 'PORTUGAL', p: [-8.0, 39.95] },
  { texte: 'ROYAUME-UNI', p: [0.3, 51.9], fin: true },
  { texte: 'Océan Atlantique', p: [-9.7, 49.2], mer: true },
];

// ---------- Encodage d'un spot ----------
const rayon = (indice) => 7 + 3 * Math.min(indice, INDICE_MAX); // 0 → 7, 3 → 16 : assez grand pour le rang
// Couleur : jaune orangé (faible) → rouge (forte)
const couleur = (indice) => `hsl(${Math.round(42 - (42 * Math.min(indice, INDICE_MAX)) / INDICE_MAX)} 85% 48%)`;
// Fiabilité : plus pâle quand l'indice repose sur peu de sessions
const opacite = (nb) => 0.25 + (0.4 * Math.min(nb, 5)) / 5;

// Étiquette permanente : nom court du spot (sans la ville) et indice, comme dans la liste
const nomCourt = (spot) => spot.replace(/\s*\(.*\)$/, '');
const TAILLE_ETIQUETTE = 9.5;
const largeurTexte = (t) => t.length * TAILLE_ETIQUETTE * 0.55;

// Écarte les cercles qui se chevauchent ; un trait relie chacun à sa vraie position
function ecarter(marqueurs) {
  const pos = marqueurs.map((m) => ({ ...m, x: m.vx, y: m.vy }));
  for (let tour = 0; tour < 80; tour++) {
    for (let i = 0; i < pos.length; i++) {
      for (let j = i + 1; j < pos.length; j++) {
        const a = pos[i];
        const b = pos[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        const min = a.r + b.r + 2;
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

export default function Carte({ classement, spots, detective, survol, setSurvol }) {
  const { verifie, lignes, anomaliesParSpot, spotsRejoues } = resultatAffiche(classement, detective);
  const parSpot = new Map(lignes.map((l) => [l.spot, l]));

  // Positions vraies, puis écartement des cercles (séparément dans la carte et dans l'encart)
  const avec = [];
  const sansIndice = [];
  for (const s of spots) {
    const zoom = dansZoom(s);
    const [vx, vy] = (zoom ? projeterZoom : projeter)([s.lng, s.lat]);
    const l = parSpot.get(s.spot);
    if (l) avec.push({ ...s, l, zoom, vx, vy, r: rayon(l.indice) });
    else sansIndice.push({ ...s, zoom, vx, vy });
  }
  const avecIndice = [...ecarter(avec.filter((m) => m.zoom)), ...ecarter(avec.filter((m) => !m.zoom))].map((m) => {
    // À gauche (la mer, sur cette côte atlantique), sauf si l'étiquette sortirait du cadre ou de l'encart
    const texte = `${nomCourt(m.spot)} · ${nombre(m.l.indice)}`;
    const bordGauche = m.zoom ? ENCART.x : 0;
    const aGauche = m.x - m.r - 7 - largeurTexte(texte) > bordGauche + 2;
    return { ...m, texte, aGauche };
  });

  const actif = avecIndice.find((m) => m.spot === survol) ?? sansIndice.find((m) => m.spot === survol);
  // La bulle reste dans le cadre : dessous près du haut, alignée sur le bord près des côtés
  const bulle = actif && {
    x: ((actif.x ?? actif.vx) / L) * 100,
    y: ((actif.y ?? actif.vy) / H) * 100,
  };
  if (bulle) {
    bulle.dessous = bulle.y < 22;
    bulle.bord = bulle.x < 28 ? 'gauche' : bulle.x > 72 ? 'droite' : null;
  }
  const cadreZoom = [projeter([ZOOM.lngMin, ZOOM.latMax]), projeter([ZOOM.lngMax, ZOOM.latMin])];

  return (
    <section className="carte carte-spots" aria-labelledby="titre-carte">
      <header className="carte-entete">
        <div>
          <h2 id="titre-carte">Carte des spots</h2>
          <p className="legende">Les mêmes valeurs que le classement, à la position de chaque spot.</p>
        </div>
      </header>

      <div className="carte-corps">
        {/* Largeur bornée par la hauteur de l'écran : la carte entière reste visible */}
        <div className="carte-cadre" style={{ width: `min(100%, calc(78vh * ${(L / H).toFixed(3)}), 420px)` }}>
          <svg viewBox={`0 0 ${L.toFixed(1)} ${H.toFixed(1)}`} role="img" aria-label="Carte des spots de Neptune et de leur indice de pollution">
            <rect className="carte-mer" width={L} height={H} />
            {TERRES_D.map((d, i) => (
              <path key={i} className="carte-terre" d={d} />
            ))}
            {ETIQUETTES.map((e) => {
              const [x, y] = projeter(e.p);
              return (
                <text key={e.texte} x={x} y={y} textAnchor={e.fin ? 'end' : 'start'} className={e.mer ? 'carte-etiquette carte-etiquette-mer' : 'carte-etiquette'}>
                  {e.texte}
                </text>
              );
            })}
  
            {/* Repère de la côte basque et son agrandissement */}
            <rect
              className="carte-repere"
              x={cadreZoom[0][0]}
              y={cadreZoom[0][1]}
              width={cadreZoom[1][0] - cadreZoom[0][0]}
              height={cadreZoom[1][1] - cadreZoom[0][1]}
            />
            <line className="carte-repere-trait" x1={cadreZoom[0][0]} y1={cadreZoom[0][1]} x2={ENCART.x + ENCART.l} y2={ENCART.y} />
            <line className="carte-repere-trait" x1={cadreZoom[0][0]} y1={cadreZoom[1][1]} x2={ENCART.x + ENCART.l} y2={ENCART.y + ENCART.h} />
            <svg x={ENCART.x} y={ENCART.y} width={ENCART.l} height={ENCART.h} overflow="hidden">
              <rect className="carte-mer" width={ENCART.l} height={ENCART.h} />
              <path className="carte-terre" d={TERRE_ZOOM_D} transform={`translate(${-ENCART.x} ${-ENCART.y})`} />
            </svg>
            <rect className="carte-encart" x={ENCART.x} y={ENCART.y} width={ENCART.l} height={ENCART.h} />
            <text className="carte-etiquette carte-etiquette-encart" x={ENCART.x + 4} y={ENCART.y + 11}>
              Côte basque (agrandie)
            </text>
  
            {/* Spots sans session : gris, pas d'indice */}
            {sansIndice.map((m) => (
              <circle
                key={m.spot}
                className={`spot-vide${survol === m.spot ? ' survole' : ''}`}
                cx={m.vx}
                cy={m.vy}
                r={2.4}
                onMouseEnter={() => setSurvol(m.spot)}
                onMouseLeave={() => setSurvol(null)}
              />
            ))}
  
            {/* Spots avec un indice : trait vers la vraie position si le cercle a été écarté */}
            {avecIndice.map((m) =>
              Math.hypot(m.x - m.vx, m.y - m.vy) > m.r * 0.8 ? (
                <g key={`lien-${m.spot}`} className="spot-lien">
                  <line x1={m.vx} y1={m.vy} x2={m.x} y2={m.y} />
                  <circle cx={m.vx} cy={m.vy} r={1.6} />
                </g>
              ) : null,
            )}
            {avecIndice.map((m) => {
              const nbAnomalies = anomaliesParSpot.get(m.spot) ?? 0;
              const choisi = detective.groupe === m.spot;
              const libelle = `${m.spot} : indice ${nombre(m.l.indice)}, rang ${m.l.rang}, basé sur ${pluriel(m.l.nb_sessions, 'session')}${
                nbAnomalies ? `, ${pluriel(nbAnomalies, 'anomalie')}` : ''
              }`;
              return (
                <g
                  key={m.spot}
                  className={`spot${survol === m.spot ? ' survole' : ''}${choisi ? ' choisi' : ''}`}
                  role="button"
                  tabIndex={0}
                  aria-label={libelle}
                  onMouseEnter={() => setSurvol(m.spot)}
                  onMouseLeave={() => setSurvol(null)}
                  onFocus={() => setSurvol(m.spot)}
                  onBlur={() => setSurvol(null)}
                  onClick={() => cliquerSpot(detective, m.spot)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      cliquerSpot(detective, m.spot);
                    }
                  }}
                >
                  {verifie && nbAnomalies > 0 && (
                    <circle
                      className={`spot-anneau${spotsRejoues.has(m.spot) ? ' spot-anneau-rejoue' : ''}`}
                      cx={m.x}
                      cy={m.y}
                      r={m.r + 3.5}
                    />
                  )}
                  <circle
                    className="spot-cercle"
                    cx={m.x}
                    cy={m.y}
                    r={m.r}
                    style={{ fill: couleur(m.l.indice), fillOpacity: opacite(m.l.nb_sessions), stroke: couleur(m.l.indice) }}
                  />
                  {/* Le même numéro que dans la liste */}
                  <text className="spot-rang" x={m.x} y={m.y} dy="0.35em" aria-hidden="true">
                    {m.l.rang}
                  </text>
                  <text
                    className="spot-etiquette"
                    x={m.aGauche ? m.x - m.r - 7 : m.x + m.r + 7}
                    y={m.y}
                    dy="0.35em"
                    textAnchor={m.aGauche ? 'end' : 'start'}
                    aria-hidden="true"
                  >
                    {m.texte}
                  </text>
                </g>
              );
            })}
          </svg>
  
          {actif && (
            <div
              className={`carte-bulle${bulle.dessous ? ' dessous' : ''}${bulle.bord ? ` bord-${bulle.bord}` : ''}`}
              role="status"
              style={{ left: `${bulle.x}%`, top: `${bulle.y}%` }}
            >
              <strong>{actif.spot}</strong>
              {actif.l ? (
                <>
                  <span className="carte-bulle-valeur">
                    {actif.l.actuel && actif.l.actuel.indice !== actif.l.indice && (
                      <s className="mer-ancienne">{nombre(actif.l.actuel.indice)}</s>
                    )}{' '}
                    {nombre(actif.l.indice)} <small>/ 3 · rang {actif.l.rang}</small>
                  </span>
                  <span>basé sur {pluriel(actif.l.nb_sessions, 'session')}</span>
                  {verifie && (anomaliesParSpot.get(actif.spot) ?? 0) > 0 && (
                    <span className="carte-bulle-alerte">{pluriel(anomaliesParSpot.get(actif.spot), 'anomalie')}</span>
                  )}
                </>
              ) : (
                <span>Aucune session dans Neptune : pas d’indice.</span>
              )}
            </div>
          )}
        </div>

        <div className="carte-cote">
          <ul className="carte-legende">
            <li>
              <span className="pastille pastille-indice" aria-hidden="true" /> Cercle = indice du spot (taille et couleur), pas une
              zone de pollution
            </li>
            <li>
              <span className="pastille pastille-pale" aria-hidden="true" /> Plus pâle = basé sur peu de sessions
            </li>
            <li>
              <span className="pastille pastille-vide" aria-hidden="true" /> Gris = aucune session, pas d’indice
            </li>
            {verifie && (
              <li>
                <span className="pastille pastille-anomalie" aria-hidden="true" /> Anneau orange = anomalie détectée (pointillé :
                cas rejoué)
              </li>
            )}
          </ul>
          <p className="astuce">
            Le numéro dans un cercle est le rang du spot dans la liste. Survolez un cercle pour le détail, cliquez pour
            vérifier ce spot. Fond de carte simplifié.
          </p>
        </div>
      </div>
    </section>
  );
}
