import { LIBELLES_TYPE, pluriel } from './format.js';
import CarteAnomalie from './CarteAnomalie.jsx';
import LimitesControle from './LimitesControle.jsx';

// Étape 2 : les anomalies détectées (doublons d'abord, puis par impact) et la décision.
export default function OngletAnomalies({ anomalies, enAttente, detective }) {
  const nomValide = detective.utilisateur.trim().length > 0;

  return (
    <>
      {anomalies.length === 0 ? (
        <div className="vide-etat">
          <span className="vide-icone" aria-hidden="true">
            ✓
          </span>
          <p className="vide-titre">Aucune anomalie détectée ({pluriel(detective.controle.nb_regles, 'règle')})</p>
          <p className="legende">Aucune règle de contrôle n’a trouvé de problème. Ce n’est pas une garantie : voir les limites ci-dessous.</p>
        </div>
      ) : (
        <>
          <div className="champ-nom">
            <label htmlFor="nom-utilisateur">Votre nom</label>
            <input
              id="nom-utilisateur"
              type="text"
              maxLength={60}
              autoComplete="name"
              value={detective.utilisateur}
              onChange={(e) => detective.setUtilisateur(e.target.value)}
              placeholder="Il sera enregistré avec chaque décision"
            />
          </div>

          <div className="intro-anomalies">
            <p>
              Les anomalies <strong>certaines</strong> d’abord (doublons en tête, puis par impact sur le résultat). Les{' '}
              <strong>soupçons</strong> ne proposent jamais de correction : seulement « laisser à vérifier ».
            </p>
            <button className="lien" onClick={() => detective.setOnglet('comparaison')}>
              Voir l’effet de toutes les corrections →
            </button>
          </div>
          <div className="liste-anomalies">
            {anomalies.map((a, i) => (
              <CarteAnomalie
                key={a.cle}
                anomalie={a}
                controle={detective.controle}
                prioritaire={i === 0}
                nomValide={nomValide}
                onDecider={detective.decider}
              />
            ))}
          </div>
        </>
      )}

      {enAttente.length > 0 && (
        <section className="en-attente" aria-labelledby="titre-attente">
          <h3 id="titre-attente" className="titre-bloc">
            Laissées à vérifier
          </h3>
          <ul>
            {enAttente.map((a) => (
              <li key={a.cle}>
                <span className="statut statut-info">{LIBELLES_TYPE[a.type]}</span>
                <span>{a.titre}</span>
                {a.decision && (
                  <q>
                    {a.decision.motif} — {a.decision.utilisateur}
                  </q>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <LimitesControle limites={detective.controle.limites} />
    </>
  );
}
