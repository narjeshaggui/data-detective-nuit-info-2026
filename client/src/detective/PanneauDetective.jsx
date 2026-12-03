import { useEffect, useRef } from 'react';
import OngletPreuve from './OngletPreuve.jsx';
import OngletAnomalies from './OngletAnomalies.jsx';
import OngletComparaison from './OngletComparaison.jsx';
import OngletHistorique from './OngletHistorique.jsx';
import BandeauMystere from './BandeauMystere.jsx';

const ONGLETS = [
  { id: 'preuve', titre: 'Preuve' },
  { id: 'anomalies', titre: 'Anomalies' },
  { id: 'comparaison', titre: 'Avant / après' },
  { id: 'historique', titre: 'Historique' },
];

// Le panneau d'enquête, ouvert après « Vérifier ce résultat ».
export default function PanneauDetective({ detective }) {
  const { controle, journal, groupe, onglet, setOnglet } = detective;
  const refs = useRef({});
  const racine = useRef(null);

  // À l'ouverture, on amène l'utilisateur vers le panneau
  useEffect(() => {
    racine.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  // Échap ferme la vérification (sauf pendant la saisie d'un texte)
  const { fermer } = detective;
  useEffect(() => {
    function touche(e) {
      if (e.key !== 'Escape') return;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      fermer();
    }
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [fermer]);

  const filtrer = (liste) => (groupe ? liste.filter((a) => a.groupe === groupe) : liste);
  const anomalies = filtrer(controle.anomalies);
  // Pendant « Trouvez l'erreur », seul l'onglet Preuve est visible et aucun compteur ne trahit l'anomalie
  const onglets = detective.cache ? ONGLETS.filter((o) => o.id === 'preuve') : ONGLETS;
  const compteurs = detective.cache ? {} : { anomalies: anomalies.length, historique: journal.decisions.length };

  function clavier(e, i) {
    const n = onglets.length;
    const cibles = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 };
    if (!(e.key in cibles)) return;
    e.preventDefault();
    const suivant = onglets[cibles[e.key]].id;
    setOnglet(suivant);
    refs.current[suivant]?.focus();
  }

  return (
    <section ref={racine} className="carte enquete" aria-labelledby="titre-enquete">
      <header className="enquete-entete">
        <div className="enquete-titre">
          <h2 id="titre-enquete">Peut-on faire confiance à ce résultat ?</h2>
          <p className="legende">Vérifier ne modifie rien : seules vos décisions changent les données.</p>
        </div>
        <button className="bouton-fermer" onClick={detective.fermer} title="Raccourci : Échap">
          <span className="bouton-fermer-croix" aria-hidden="true">
            ×
          </span>
          Fermer la vérification
        </button>
        <div className="enquete-barre">
          <span className="enquete-barre-libelle">Périmètre</span>
          {groupe ? (
            <button className="puce-filtre" onClick={() => detective.setGroupe(null)} aria-label={`Retirer le filtre ${groupe}`}>
              {groupe} <span aria-hidden="true">×</span>
            </button>
          ) : (
            <span className="puce-neutre">Tout le classement</span>
          )}
          <button className="lien lien-discret" onClick={() => detective.verifier(groupe)}>
            ↻ Relancer le contrôle
          </button>
        </div>
      </header>

      <BandeauMystere detective={detective} />

      <div role="tablist" aria-label="Étapes de la vérification" className="onglets">
        {onglets.map((o, i) => {
          const actif = onglet === o.id;
          return (
            <button
              key={o.id}
              ref={(el) => (refs.current[o.id] = el)}
              role="tab"
              id={`onglet-${o.id}`}
              aria-selected={actif}
              aria-controls={`panneau-${o.id}`}
              tabIndex={actif ? 0 : -1}
              className="onglet"
              onClick={() => setOnglet(o.id)}
              onKeyDown={(e) => clavier(e, i)}
            >
              {o.titre}
              {compteurs[o.id] > 0 && (
                <span className={`compteur compteur-${o.id}`} aria-label={`(${compteurs[o.id]})`}>
                  {compteurs[o.id]}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" id={`panneau-${onglet}`} aria-labelledby={`onglet-${onglet}`} className="panneau">
        {onglet === 'preuve' && <OngletPreuve controle={controle} groupe={groupe} detective={detective} />}
        {onglet === 'anomalies' && (
          <OngletAnomalies
            anomalies={anomalies}
            enAttente={filtrer(controle.en_attente)}
            detective={detective}
          />
        )}
        {onglet === 'comparaison' && <OngletComparaison controle={controle} groupe={groupe} />}
        {onglet === 'historique' && <OngletHistorique detective={detective} />}
      </div>
    </section>
  );
}
