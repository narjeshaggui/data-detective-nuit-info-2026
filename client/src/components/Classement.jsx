import BoutonConfiance from '../detective/BoutonConfiance.jsx';
import BadgeCorrige from '../detective/BadgeCorrige.jsx';
import BoutonApercu from '../detective/BoutonApercu.jsx';
import { useFlip } from '../detective/useFlip.js';
import { nombre, pluriel } from '../detective/format.js';

// Score maximal d'une session (niveau « forte ») : la barre est pleine à 3
const INDICE_MAX = 3;

const compterParGroupe = (liste) => {
  const m = new Map();
  for (const a of liste) m.set(a.groupe, (m.get(a.groupe) ?? 0) + 1);
  return m;
};

// Le RÉSULTAT affiché par l'application : l'indice de pollution des spots de Neptune.
// Les éléments du module Data Detective y sont branchés : le bouton de confiance,
// le badge « corrigé », l'aperçu corrigé et les pastilles (seulement après vérification).
export default function Classement({ classement, detective }) {
  const verifie = detective.ouvert && !detective.cache;
  const anomaliesParSpot = verifie ? compterParGroupe(detective.controle.anomalies) : new Map();
  const attenteParSpot = verifie ? compterParGroupe(detective.controle.en_attente) : new Map();
  const corrections = new Map(detective.corrections.map((c) => [c.groupe, c]));

  const depuisControle = (l) => ({ spot: l.groupe, indice: l.valeur, nb_sessions: l.nb, rang: l.rang });
  // Cas rejoués (démo) : le classement montré est calculé AVEC eux, par la même requête.
  // Ils ne sont pas enregistrés : le classement réel de la base ne change pas.
  const base = detective.rejoue ? detective.controle.avant.map(depuisControle) : classement;
  const nbRejoues = detective.scenario.length;

  // Aperçu corrigé : le classement calculé par la même requête, sessions en anomalie certaine écartées
  const actuelParSpot = new Map(base.map((l) => [l.spot, l]));
  const nbCorrections = verifie ? detective.controle.anomalies.filter((a) => a.gravite !== 'suspecte').length : 0;
  const lignes = detective.apercu
    ? detective.controle.apres.map((l) => ({ ...depuisControle(l), actuel: actuelParSpot.get(l.groupe) }))
    : base;
  const refLigne = useFlip(lignes.map((l) => l.spot).join('|'));

  function cliquerSpot(spot) {
    if (detective.etat === 'en_cours') return;
    if (!detective.ouvert) return detective.verifier(spot); // vérifier CE résultat
    if (detective.cache) return;
    detective.setGroupe(detective.groupe === spot ? null : spot); // concentrer l'enquête
  }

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
          <strong>Aperçu :</strong> le classement si{' '}
          {nbCorrections > 1 ? `les ${nbCorrections} corrections proposées étaient acceptées` : 'la correction proposée était acceptée'}.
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
                className={`ligne-mer${active ? ' active' : ''}${statut ? '' : ' sans-statut'}${change ? ' ligne-changee' : ''}`}
                onClick={() => cliquerSpot(l.spot)}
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
