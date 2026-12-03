import { LIBELLES_TYPE, nombre } from './format.js';

// Étape 1 : d'où vient le résultat ? Règle, requête réellement exécutée, calcul complet, données sources.
export default function OngletPreuve({ controle, groupe }) {
  const { regle_calcul, requete_resultat, libelles, colonnes, limites, mesures, anomalies, en_attente, avant } = controle;

  const typesParMesure = new Map();
  for (const a of [...anomalies, ...en_attente]) {
    for (const id of a.ids) {
      if (!typesParMesure.has(id)) typesParMesure.set(id, new Set());
      typesParMesure.get(id).add(a.type);
    }
  }

  const lignes = groupe ? avant.filter((l) => l.groupe === groupe) : avant;
  const sources = groupe ? mesures.filter((m) => m.groupe === groupe) : mesures;
  const valeursDe = (g) => mesures.filter((m) => m.groupe === g && m.statut !== 'ignoree' && m.valeur !== null);
  const ilYaDesSuspects = lignes.some((l) => valeursDe(l.groupe).some((m) => typesParMesure.has(m.id)));

  return (
    <>
      <div className="regle">
        <p className="regle-titre">Règle de calcul</p>
        <p>{regle_calcul}</p>
      </div>

      <h3 className="titre-bloc">Le calcul, pas à pas</h3>
      <ul className="formules">
        {lignes.map((l) => (
          <li key={l.groupe} className="formule">
            <span className="formule-mer">{l.groupe}</span>
            <span className="formule-calcul">
              (
              {valeursDe(l.groupe).map((m, i) => (
                <span key={m.id}>
                  {i > 0 && ' + '}
                  <span
                    className={typesParMesure.has(m.id) ? 'valeur valeur-suspecte' : 'valeur'}
                    title={`Mesure #${m.id}${typesParMesure.has(m.id) ? ' — anomalie détectée' : ''}`}
                  >
                    {m.valeur}
                  </span>
                </span>
              ))}
              ) = {l.somme} ÷ {l.nb} = <strong className="formule-resultat">{nombre(l.valeur)}</strong>
            </span>
          </li>
        ))}
      </ul>
      {ilYaDesSuspects && (
        <p className="legende">
          <span className="valeur valeur-suspecte">00</span> valeur concernée par une anomalie
        </p>
      )}

      <details className="requete">
        <summary>Requête exécutée par l’application</summary>
        <pre>{requete_resultat}</pre>
        <p className="legende">
          Paramètre <code>$1</code> = aucune mesure écartée. La simulation d’une correction utilise exactement cette
          requête, avec les mesures à écarter dans <code>$1</code>.
        </p>
      </details>

      <details className="sources" key={groupe ?? 'tout'} open={Boolean(groupe)}>
        <summary>Données sources · {sources.length} mesures</summary>
        <div className="tableau-defilant">
          <table>
            <thead>
              <tr>
                <th scope="col">#</th>
                {!groupe && <th scope="col">{libelles.groupe}</th>}
                {colonnes.map((c) => (
                  <th key={c.cle} scope="col" className={c.nombre ? 'nombre' : undefined}>
                    {c.libelle}
                  </th>
                ))}
                <th scope="col">Contrôle</th>
              </tr>
            </thead>
            <tbody>
              {sources.map((m) => {
                const types = typesParMesure.get(m.id);
                const classe = m.statut === 'ignoree' ? 'ligne-ecartee' : types ? 'ligne-suspecte' : '';
                return (
                  <tr key={m.id} className={classe}>
                    <td>
                      {m.id}
                      {m.origine === 'simulation' && <span className="badge-simule">simulé</span>}
                    </td>
                    {!groupe && <td>{m.groupe}</td>}
                    {colonnes.map((c) => (
                      <td key={c.cle} className={c.nombre ? 'nombre' : undefined}>
                        {m.donnees[c.cle] ?? <span className="vide">vide</span>}
                      </td>
                    ))}
                    <td>
                      {m.statut === 'ignoree' ? (
                        <span className="statut statut-neutre">Écartée</span>
                      ) : m.statut === 'a_verifier' ? (
                        <span className="statut statut-info">À vérifier</span>
                      ) : types ? (
                        <span className="statut statut-alerte">{[...types].map((t) => LIBELLES_TYPE[t]).join(', ')}</span>
                      ) : (
                        <span className="statut statut-ok">OK</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>

      <aside className="limites" aria-labelledby="titre-limites">
        <p id="titre-limites" className="limites-titre">
          Ce que ce contrôle ne peut pas détecter
        </p>
        <ul>
          {limites.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </aside>
    </>
  );
}
