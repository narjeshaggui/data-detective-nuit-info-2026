import { LIBELLES_TYPE } from './format.js';

// « Trouvez l'erreur » : une anomalie a été cachée au hasard. Le jury choisit un suspect
// dans les données sources, puis on révèle ce que le contrôle, lui, a trouvé.
export default function BandeauMystere({ detective }) {
  const { mystere, controle } = detective;
  if (!mystere) return null;

  const trouvee = controle.anomalies.find((a) => a.mesure_id === mystere.mesure_id);
  // Pour un doublon, désigner l'original ou la copie revient à avoir trouvé la paire
  const gagne = mystere.pari !== null && (trouvee?.ids ?? [mystere.mesure_id]).includes(mystere.pari);
  const choix = [...controle.mesures].sort((a, b) => a.id - b.id);

  if (!mystere.revele) {
    return (
      <section className="mystere" aria-labelledby="titre-mystere">
        <p id="titre-mystere" className="mystere-titre">
          🔍 Trouvez l’erreur
        </p>
        <p>
          Une anomalie a été cachée au hasard dans les données. Cherchez-la dans le calcul et dans les données
          sources ci-dessous, choisissez votre suspect, puis révélez ce que le contrôle a trouvé.
        </p>
        <div className="mystere-actions">
          <label htmlFor="pari-mystere-liste">Votre suspect</label>
          <select
            id="pari-mystere-liste"
            value={mystere.pari ?? ''}
            onChange={(e) => detective.parier(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">— choisir une mesure —</option>
            {choix.map((m) => (
              <option key={m.id} value={m.id}>
                Mesure #{m.id} · {m.groupe} · {m.valeur ?? 'vide'}
              </option>
            ))}
          </select>
          <button className="bouton bouton-principal" onClick={detective.reveler}>
            Révéler
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="mystere" aria-labelledby="titre-mystere" role="status">
      <p id="titre-mystere" className="mystere-titre">
        🔍 Révélation
      </p>
      <p className={`mystere-resultat ${gagne ? 'mystere-gagne' : 'mystere-perdu'}`}>
        {mystere.pari === null
          ? `Pas de suspect choisi. `
          : gagne
            ? `Bien vu : la mesure #${mystere.pari} était bien en cause ! `
            : `Raté : vous aviez choisi la mesure #${mystere.pari}. `}
        Le contrôle a trouvé : {trouvee ? trouvee.titre : `mesure #${mystere.mesure_id}`} (
        {LIBELLES_TYPE[mystere.type]}, {mystere.groupe}).
      </p>
      <div className="mystere-actions">
        <button className="bouton bouton-secondaire" onClick={detective.terminerMystere}>
          Fermer
        </button>
      </div>
    </section>
  );
}
