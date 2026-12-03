import BoutonConfiance from '../detective/BoutonConfiance.jsx';
import BadgeCorrige from '../detective/BadgeCorrige.jsx';
import { nombre, pluriel } from '../detective/format.js';

const compterParGroupe = (liste) => {
  const m = new Map();
  for (const a of liste) m.set(a.groupe, (m.get(a.groupe) ?? 0) + 1);
  return m;
};

// Le RÉSULTAT affiché par l'application : le classement des mers.
// Les éléments du module Data Detective y sont branchés : le bouton de confiance,
// le badge « corrigé », et les pastilles de fiabilité (seulement après vérification).
export default function Classement({ classement, detective }) {
  const verifie = detective.ouvert;
  const anomaliesParMer = verifie ? compterParGroupe(detective.controle.anomalies) : new Map();
  const attenteParMer = verifie ? compterParGroupe(detective.controle.en_attente) : new Map();
  const corrections = new Map(detective.corrections.map((c) => [c.groupe, c]));

  function cliquerMer(mer) {
    if (detective.etat === 'en_cours') return;
    if (!verifie) return detective.verifier(mer); // vérifier CE résultat
    detective.setGroupe(detective.groupe === mer ? null : mer); // concentrer l'enquête
  }

  return (
    <section className="carte classement" aria-labelledby="titre-classement" aria-busy={detective.etat === 'en_cours'}>
      <header className="carte-entete">
        <div>
          <h2 id="titre-classement">Classement des mers</h2>
          <p className="legende">Niveau moyen de pollution, sur 100</p>
        </div>
      </header>

      <BoutonConfiance detective={detective} />

      <ol className="liste-classement">
        {classement.map((l) => {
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

          return (
            <li key={l.mer}>
              <button
                className={`ligne-mer${active ? ' active' : ''}${statut ? '' : ' sans-statut'}`}
                onClick={() => cliquerMer(l.mer)}
                aria-pressed={verifie ? active : undefined}
                aria-label={verifie ? undefined : `Vérifier le score de ${l.mer}`}
                disabled={detective.etat === 'en_cours'}
              >
                <span className="rang">{l.rang}</span>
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
        {verifie
          ? 'Cliquez sur une mer pour concentrer la vérification sur elle.'
          : 'Cliquez sur une mer pour vérifier uniquement son score.'}
      </p>
    </section>
  );
}
