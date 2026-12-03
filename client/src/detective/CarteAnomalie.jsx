import { useState } from 'react';
import { expliquer } from './pourquoi.js';
import { EXPLICATIONS, LIBELLES_GRAVITE, LIBELLES_TYPE, SUGGESTIONS, ecart, element, nombre, pluriel, ref } from './format.js';

// Une anomalie : ce qui ne va pas, l'effet de la correction, puis la décision avec motif.
export default function CarteAnomalie({ anomalie, controle, prioritaire, nomValide, onDecider }) {
  const [motif, setMotif] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState('');
  const { impact, type } = anomalie;
  const certaine = anomalie.gravite !== 'suspecte'; // un soupçon ne propose jamais de correction
  const id = anomalie.cle;
  const el = element(controle);
  const motifValide = motif.trim().length > 0;
  const peutDecider = motifValide && nomValide;

  async function decider(decision) {
    setEnvoi(true);
    setErreur('');
    try {
      await onDecider(anomalie, decision, motif);
    } catch (e) {
      setErreur(e.message);
      setEnvoi(false);
    }
  }

  const aide = !nomValide
    ? 'Indiquez votre nom en haut de la liste pour décider.'
    : motifValide
      ? 'Votre nom, votre décision et votre motif seront enregistrés dans l’historique.'
      : 'Le motif est obligatoire pour décider.';

  return (
    <article className={`anomalie anomalie-${type}`} aria-labelledby={`titre-${id}`}>
      <div className="anomalie-haut">
        <span className={`type type-${type}`}>{LIBELLES_TYPE[type]}</span>
        <span className={`gravite gravite-${certaine ? 'certaine' : 'suspecte'}`}>
          {LIBELLES_GRAVITE[certaine ? 'certaine' : 'suspecte']}
        </span>
        {anomalie.origine === 'simulation' && <span className="badge-simule">cas simulé</span>}
        {prioritaire && <span className="prioritaire">À traiter en premier</span>}
      </div>
      <h4 id={`titre-${id}`}>{anomalie.titre}</h4>
      <p className="anomalie-explication">{EXPLICATIONS[type]}</p>

      {!certaine && (
        <p className="effet effet-note effet-soupcon">
          Aucune correction proposée : un soupçon ne modifie jamais le résultat. Un humain doit confirmer avec la source.
        </p>
      )}
      {certaine && expliquer(anomalie, controle) && (
        <p className="pourquoi">
          <span className="pourquoi-titre">
            {impact.valeur_change ? 'Pourquoi le chiffre change ?' : 'Pourquoi le chiffre ne change pas ?'}
          </span>{' '}
          {expliquer(anomalie, controle)}
        </p>
      )}
      {certaine && (
      <div className="effet">
        <p className="effet-titre">
          Si on écarte la {el} {ref(anomalie.mesure_id)} · <strong>{impact.groupe}</strong>
        </p>
        <div className="effet-valeurs">
          <div>
            <span className="effet-libelle">Actuel</span>
            <span className="effet-chiffre effet-avant">{nombre(impact.avant?.valeur)}</span>
            <span className="effet-rang">
              rang {impact.avant?.rang ?? '—'} · {impact.avant ? pluriel(impact.avant.nb, el) : '—'}
            </span>
          </div>
          <span className="effet-fleche" aria-hidden="true">
            →
          </span>
          <div>
            <span className="effet-libelle">Corrigé</span>
            <span className="effet-chiffre effet-apres">{nombre(impact.apres?.valeur)}</span>
            <span className="effet-rang">
              rang {impact.apres?.rang ?? '—'} · {impact.apres ? pluriel(impact.apres.nb, el) : '—'}
            </span>
          </div>
          <span className="effet-ecart">{ecart(impact.avant?.valeur, impact.apres?.valeur)}</span>
        </div>
        {impact.ordre_change && <p className="effet-note">⚠️ L’ordre du classement change.</p>}
        {!impact.valeur_change && <p className="effet-note">Le score ne change pas, mais la donnée reste incomplète.</p>}
      </div>
      )}

      <details className="technique">
        <summary>Règle et requête du contrôle</summary>
        <p>{anomalie.regle}</p>
        <pre>{anomalie.sql}</pre>
        {certaine && (
          <p className="legende">
            Le résultat corrigé est calculé avec la requête de l’application, en écartant la {el}{' '}
            {ref(anomalie.mesure_id)}.
          </p>
        )}
      </details>

      <fieldset className="decision" disabled={envoi}>
        <legend>Votre décision</legend>
        <div className="suggestions" aria-label="Motifs proposés">
          {SUGGESTIONS[type].map((s) => (
            <button
              key={s}
              type="button"
              className={`suggestion${motif === s ? ' choisie' : ''}`}
              onClick={() => setMotif(s)}
              aria-pressed={motif === s}
            >
              {s}
            </button>
          ))}
        </div>
        <label htmlFor={`motif-${id}`}>Motif</label>
        <textarea
          id={`motif-${id}`}
          rows={2}
          maxLength={500}
          value={motif}
          onChange={(e) => setMotif(e.target.value)}
          placeholder="Choisissez un motif ci-dessus ou écrivez le vôtre"
          aria-describedby={`aide-${id}`}
        />
        <p id={`aide-${id}`} className="aide">
          {aide}
        </p>
        <div className="boutons">
          {certaine && (
            <button className="bouton bouton-principal" disabled={!peutDecider} onClick={() => decider('acceptee')}>
              Accepter la correction
            </button>
          )}
          <button
            className={`bouton ${certaine ? 'bouton-secondaire' : 'bouton-principal'}`}
            disabled={!peutDecider}
            onClick={() => decider('a_verifier')}
          >
            Laisser à vérifier
          </button>
        </div>
      </fieldset>
      {erreur && (
        <p className="bandeau bandeau-erreur" role="alert">
          {erreur}
        </p>
      )}
    </article>
  );
}
