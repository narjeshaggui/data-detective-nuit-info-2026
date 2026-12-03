import { LIBELLES_TYPE, element, majuscule, ref } from './format.js';

// « Trouvez l'erreur » : une anomalie a été cachée au hasard. Le jury choisit un suspect
// dans les données sources, puis on révèle ce que le contrôle, lui, a trouvé.
export default function BandeauMystere({ detective }) {
  const { mystere, controle } = detective;
  if (!mystere) return null;

  const el = element(controle);
  const El = majuscule(el);
  const meme = (a, b) => String(a) === String(b);
  const trouvee = controle.anomalies.find((a) => meme(a.mesure_id, mystere.mesure_id));
  // Pour un doublon, désigner l'original ou la copie revient à avoir trouvé la paire
  const gagne = mystere.pari !== null && (trouvee?.ids ?? [mystere.mesure_id]).some((id) => meme(id, mystere.pari));
  // Liste triée par spot puis par référence : la ligne ajoutée n'est pas la dernière
  const choix = [...controle.mesures].sort(
    (a, b) => a.groupe.localeCompare(b.groupe) || String(a.id).localeCompare(String(b.id)),
  );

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
            onChange={(e) => {
              const choisie = choix.find((m) => meme(m.id, e.target.value));
              detective.parier(choisie ? choisie.id : null);
            }}
          >
            <option value="">— choisir une {el} —</option>
            {choix.map((m) => (
              <option key={m.id} value={m.id}>
                {El} {ref(m.id)} · {m.groupe} · {m.valeur ?? 'vide'}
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
            ? `Bien vu : la ${el} ${ref(mystere.pari)} était bien en cause ! `
            : `Raté : vous aviez choisi la ${el} ${ref(mystere.pari)}. `}
        Le contrôle a trouvé : {trouvee ? trouvee.titre : `${el} ${ref(mystere.mesure_id)}`} (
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
