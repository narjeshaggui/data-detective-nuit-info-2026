import BoutonConfiance from '../detective/BoutonConfiance.jsx';
import BadgeCorrige from '../detective/BadgeCorrige.jsx';
import BoutonApercu from '../detective/BoutonApercu.jsx';
import { useFlip } from '../detective/useFlip.js';
import { nombre, pluriel } from '../detective/format.js';

const compterParGroupe = (liste) => {
  const m = new Map();
  for (const a of liste) m.set(a.groupe, (m.get(a.groupe) ?? 0) + 1);
  return m;
};

// Le RÉSULTAT affiché par l'application : le classement des mers.
// Les éléments du module Data Detective y sont branchés : le bouton de confiance,
// le badge « corrigé », l'aperçu corrigé et les pastilles (seulement après vérification).
export default function Classement({ classement, detective }) {
  const verifie = detective.ouvert && !detective.cache;
  const anomaliesParMer = verifie ? compterParGroupe(detective.controle.anomalies) : new Map();
  const attenteParMer = verifie ? compterParGroupe(detective.controle.en_attente) : new Map();
  const corrections = new Map(detective.corrections.map((c) => [c.groupe, c]));

  // Aperçu corrigé : le classement calculé par la même requête, mesures certaines écartées
  const actuelParMer = new Map(classement.map((l) => [l.mer, l]));
  const nbCorrections = verifie ? detective.controle.anomalies.filter((a) => a.gravite !== 'suspecte').length : 0;
  const lignes = detective.apercu
    ? detective.controle.apres.map((l) => ({
        mer: l.groupe,
        niveau_moyen: l.valeur,
        nb_mesures: l.nb,
        rang: l.rang,
        actuel: actuelParMer.get(l.groupe),
      }))
    : classement;
  const refLigne = useFlip(lignes.map((l) => l.mer).join('|'));

  function cliquerMer(mer) {
    if (detective.etat === 'en_cours') return;
    if (!detective.ouvert) return detective.verifier(mer); // vérifier CE résultat
    if (detective.cache) return;
    detective.setGroupe(detective.groupe === mer ? null : mer); // concentrer l'enquête
  }

  return (
    <section className="carte classement" aria-labelledby="titre-classement" aria-busy={detective.etat === 'en_cours'}>
      <header className="carte-entete">
        <div>
          <h2 id="titre-classement">Classement des mers</h2>
          <p className="legende">Niveau moyen de pollution, sur 100</p>
        </div>
        <BoutonApercu detective={detective} />
      </header>

      <BoutonConfiance detective={detective} />

      {detective.apercu && (
        <p className="bandeau bandeau-apercu" role="status">
          <strong>Aperçu :</strong> le classement si{' '}
          {nbCorrections > 1 ? `les ${nbCorrections} corrections proposées étaient acceptées` : 'la correction proposée était acceptée'}.
          Rien n’est enregistré.
        </p>
      )}

      <ol className={`liste-classement${detective.apercu ? ' en-apercu' : ''}`}>
        {lignes.map((l) => {
          const nb = anomaliesParMer.get(l.mer) ?? 0;
          const attente = attenteParMer.get(l.mer) ?? 0;
          const active = detective.groupe === l.mer;
          const statut = !verifie
            ? null
            : nb
              ? { classe: 'statut-alerte', texte: pluriel(nb, 'anomalie') }
              : attente
                ? { classe: 'statut-info', texte: 'À vérifier' }
                : { classe: 'statut-ok', texte: `Aucune anomalie détectée (${pluriel(detective.controle.nb_regles, 'règle')})` };
          const change = l.actuel && l.actuel.niveau_moyen !== l.niveau_moyen;
          const mouvement = l.actuel ? l.actuel.rang - l.rang : 0;

          return (
            <li key={l.mer} ref={refLigne(l.mer)}>
              <button
                className={`ligne-mer${active ? ' active' : ''}${statut ? '' : ' sans-statut'}${change ? ' ligne-changee' : ''}`}
                onClick={() => cliquerMer(l.mer)}
                aria-pressed={verifie ? active : undefined}
                aria-label={detective.ouvert ? undefined : `Vérifier le score de ${l.mer}`}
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
                    {l.mer}
                    <BadgeCorrige correction={corrections.get(l.mer)} />
                  </span>
                  <span className="barre" aria-hidden="true">
                    <span style={{ width: `${Math.min(l.niveau_moyen, 100)}%` }} />
                  </span>
                </span>
                <span className="mer-valeur">
                  {change && <s className="mer-ancienne">{nombre(l.actuel.niveau_moyen)}</s>}
                  {nombre(l.niveau_moyen)}
                  <span className="mer-mesures">basé sur {pluriel(l.nb_mesures, 'mesure')}</span>
                </span>
                {statut && <span className={`statut ${statut.classe}`}>{statut.texte}</span>}
              </button>
            </li>
          );
        })}
      </ol>
      <p className="astuce">
        {!detective.ouvert
          ? 'Cliquez sur une mer pour vérifier uniquement son score.'
          : detective.cache
            ? 'Une anomalie est cachée : cherchez-la dans les données sources de l’onglet Preuve.'
            : 'Cliquez sur une mer pour concentrer la vérification sur elle.'}
      </p>
    </section>
  );
}
