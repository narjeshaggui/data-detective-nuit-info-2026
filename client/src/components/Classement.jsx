import BoutonConfiance from '../detective/BoutonConfiance.jsx';
import BadgeCorrige from '../detective/BadgeCorrige.jsx';
import BoutonApercu from '../detective/BoutonApercu.jsx';
import { useFlip } from '../detective/useFlip.js';
import { nombre, pluriel } from '../detective/format.js';
import { INDICE_MAX, cliquerSpot, resultatAffiche } from './affichage.js';

// Le RÉSULTAT affiché par l'application : l'indice de pollution des spots de Neptune.
// Les éléments du module Data Detective y sont branchés : le bouton de confiance,
// le badge « corrigé », l'aperçu corrigé et les pastilles (seulement après vérification).
// La carte montre les mêmes valeurs (affichage.js) ; le survol d'un spot est partagé avec elle.
export default function Classement({ classement, detective, survol, setSurvol }) {
  // Cas rejoués (démo) : classement calculé AVEC eux par la même requête, rien n'est enregistré.
  // Aperçu corrigé : classement calculé sans les sessions en anomalie certaine.
  const { verifie, lignes, anomaliesParSpot, attenteParSpot, nbCorrections } = resultatAffiche(classement, detective);
  const corrections = new Map(detective.corrections.map((c) => [c.groupe, c]));
  const nbRejoues = detective.scenario.length;
  const refLigne = useFlip(lignes.map((l) => l.spot).join('|'));

  return (
    <section className="carte classement" aria-labelledby="titre-classement" aria-busy={detective.etat === 'en_cours'}>
      <header className="carte-entete">
        <div>
          <h2 id="titre-classement">Spots les plus pollués</h2>
          <p className="legende">Indice de pollution signalé par les surfeurs, de 0 (aucune) à 3 (forte)</p>
        </div>
        <BoutonApercu detective={detective} />
      </header>

      <BoutonConfiance detective={detective} />

      {detective.rejoue && (
        <p className="bandeau bandeau-rejoue" role="status">
          <strong>Cas rejoué :</strong> ce classement inclut {nbRejoues > 1 ? `${nbRejoues} cas simulés` : 'un cas simulé'},
          calculé par la même requête. Rien n’est enregistré dans la base ; seules vos décisions le sont.
        </p>
      )}

      {detective.apercu && (
        <p className="bandeau bandeau-apercu" role="status">
          <strong>Aperçu :</strong>{' '}
          {nbCorrections === 0
            ? 'aucune correction n’est proposée (pas d’anomalie certaine, seulement des soupçons ou rien) : le classement corrigé est identique au classement affiché.'
            : `le classement si ${nbCorrections > 1 ? `les ${nbCorrections} corrections proposées étaient acceptées` : 'la correction proposée était acceptée'}.`}{' '}
          Rien n’est enregistré.
        </p>
      )}

      <ol className={`liste-classement${detective.apercu ? ' en-apercu' : ''}`}>
        {lignes.map((l) => {
          const nb = anomaliesParSpot.get(l.spot) ?? 0;
          const attente = attenteParSpot.get(l.spot) ?? 0;
          const active = detective.groupe === l.spot;
          const statut = !verifie
            ? null
            : nb
              ? { classe: 'statut-alerte', texte: pluriel(nb, 'anomalie') }
              : attente
                ? { classe: 'statut-info', texte: 'À vérifier' }
                : { classe: 'statut-ok', texte: `Aucune anomalie détectée (${pluriel(detective.controle.nb_regles, 'règle')})` };
          const change = l.actuel && l.actuel.indice !== l.indice;
          const mouvement = l.actuel ? l.actuel.rang - l.rang : 0;

          return (
            <li key={l.spot} ref={refLigne(l.spot)}>
              <button
                className={`ligne-mer${active ? ' active' : ''}${statut ? '' : ' sans-statut'}${change ? ' ligne-changee' : ''}${
                  survol === l.spot ? ' survolee' : ''
                }`}
                onClick={() => cliquerSpot(detective, l.spot)}
                onMouseEnter={() => setSurvol(l.spot)}
                onMouseLeave={() => setSurvol(null)}
                onFocus={() => setSurvol(l.spot)}
                onBlur={() => setSurvol(null)}
                aria-pressed={verifie ? active : undefined}
                aria-label={detective.ouvert ? undefined : `Vérifier l’indice de ${l.spot}`}
                disabled={detective.etat === 'en_cours'}
              >
                <span className="rang">
                  {l.rang}
                  {mouvement !== 0 && (
                    <span className={mouvement > 0 ? 'monte' : 'descend'} aria-label={mouvement > 0 ? 'monte' : 'descend'}>
                      {mouvement > 0 ? '▲' : '▼'}
                    </span>
                  )}
                </span>
                <span className="mer-infos">
                  <span className="mer-nom">
                    {l.spot}
                    <BadgeCorrige correction={corrections.get(l.spot)} />
                  </span>
                  <span className="barre" aria-hidden="true">
                    <span style={{ width: `${Math.min((l.indice / INDICE_MAX) * 100, 100)}%` }} />
                  </span>
                </span>
                <span className="mer-valeur">
                  {change && <s className="mer-ancienne">{nombre(l.actuel.indice)}</s>}
                  {nombre(l.indice)}
                  <span className="mer-mesures">basé sur {pluriel(l.nb_sessions, 'session')}</span>
                </span>
                {statut && <span className={`statut ${statut.classe}`}>{statut.texte}</span>}
              </button>
            </li>
          );
        })}
      </ol>
      <p className="astuce">
        {!detective.ouvert
          ? 'Cliquez sur un spot pour vérifier uniquement son indice.'
          : detective.cache
            ? 'Une anomalie est cachée : cherchez-la dans les données sources de l’onglet Preuve.'
            : 'Cliquez sur un spot pour concentrer la vérification sur lui.'}
      </p>
    </section>
  );
}
