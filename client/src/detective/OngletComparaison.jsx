import { ecart, element, majuscule, nombre } from './format.js';

// Étape 3 : le résultat actuel face au résultat estimé si toutes les corrections étaient acceptées.
export default function OngletComparaison({ controle, groupe }) {
  const { avant, apres, libelles } = controle;
  // Seules les anomalies certaines proposent une correction ; un soupçon ne change jamais le résultat
  const anomalies = controle.anomalies.filter((a) => a.gravite !== 'suspecte');
  const soupcons = controle.anomalies.length - anomalies.length;
  const parGroupeApres = new Map(apres.map((l) => [l.groupe, l]));

  if (anomalies.length === 0) {
    return (
      <div className="vide-etat">
        <span className="vide-icone" aria-hidden="true">
          ✓
        </span>
        <p className="vide-titre">Rien à comparer</p>
        <p className="legende">
          Aucune correction n’est proposée : le résultat actuel est le résultat vérifié
          {soupcons > 0 && ` (les soupçons ne proposent pas de correction)`}.
        </p>
      </div>
    );
  }

  return (
    <>
      <p className="bandeau bandeau-info">
        Estimation si {anomalies.length > 1 ? `les ${anomalies.length} corrections proposées étaient acceptées` : 'la correction proposée était acceptée'}.
        Calculée avec la requête de l’application. Rien n’est modifié tant que vous ne décidez pas.
      </p>
      <div className="tableau-defilant">
        <table className="comparaison">
          <thead>
            <tr>
              <th scope="col">{libelles.groupe}</th>
              <th scope="col" className="nombre">Actuel</th>
              <th scope="col" className="nombre">Corrigé</th>
              <th scope="col" className="nombre">Écart</th>
              <th scope="col" className="nombre">Rang</th>
              <th scope="col" className="nombre">{majuscule(element(controle))}s</th>
            </tr>
          </thead>
          <tbody>
            {avant.map((l) => {
              const b = parGroupeApres.get(l.groupe);
              const mouvement = b ? l.rang - b.rang : 0;
              return (
                <tr key={l.groupe} className={groupe === l.groupe ? 'ligne-choisie' : ''}>
                  <th scope="row">{l.groupe}</th>
                  <td className="nombre">{nombre(l.valeur)}</td>
                  <td className="nombre">
                    <strong>{nombre(b?.valeur)}</strong>
                  </td>
                  <td className={`nombre ${b && b.valeur !== l.valeur ? 'ecart-actif' : 'ecart-nul'}`}>
                    {ecart(l.valeur, b?.valeur)}
                  </td>
                  <td className="nombre">
                    {l.rang} → {b?.rang ?? '—'}{' '}
                    {mouvement > 0 && <span className="monte" aria-label={`monte de ${mouvement}`}>▲{mouvement}</span>}
                    {mouvement < 0 && <span className="descend" aria-label={`descend de ${-mouvement}`}>▼{-mouvement}</span>}
                  </td>
                  <td className={`nombre ${b && b.nb !== l.nb ? 'ecart-actif' : 'ecart-nul'}`}>
                    {b && b.nb !== l.nb ? `${l.nb} → ${b.nb}` : l.nb}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
