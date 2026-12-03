import { useState } from 'react';
import { LIBELLES_TYPE, element, majuscule, nombre, pluriel, ref } from './format.js';

// Étape 1 : d'où vient le résultat ? Règle, requête réellement exécutée, calcul complet, données sources.
// Survoler un nombre du calcul allume la ligne source correspondante (et inversement).
// Pendant « Trouvez l'erreur », aucun indice n'est affiché et on choisit son suspect dans le tableau.
export default function OngletPreuve({ controle, groupe, detective }) {
  const { regle_calcul, requete_resultat, libelles, colonnes, mesures, anomalies, en_attente, avant } = controle;
  const el = element(controle);
  const El = majuscule(el);
  const cache = detective.cache;
  const pari = detective.mystere?.pari ?? null;
  const [survol, setSurvol] = useState(null);

  const typesParMesure = new Map();
  if (!cache) {
    for (const a of [...anomalies, ...en_attente]) {
      for (const id of a.ids) {
        if (!typesParMesure.has(id)) typesParMesure.set(id, new Set());
        typesParMesure.get(id).add(a.type);
      }
    }
  }

  const lignes = groupe ? avant.filter((l) => l.groupe === groupe) : avant;
  let sources = groupe ? mesures.filter((m) => m.groupe === groupe) : mesures;
  // En mode mystère, on ne trie pas par ordre d'arrivée : la ligne ajoutée ne doit pas être la dernière
  if (cache) {
    sources = [...sources].sort(
      (a, b) =>
        a.groupe.localeCompare(b.groupe) || (a.valeur ?? -1) - (b.valeur ?? -1) || String(a.id).localeCompare(String(b.id)),
    );
  }
  const valeursDe = (g) => mesures.filter((m) => m.groupe === g && m.statut !== 'ignoree' && m.valeur !== null);
  const ilYaDesSuspects = lignes.some((l) => valeursDe(l.groupe).some((m) => typesParMesure.has(m.id)));
  const mesureSurvolee = mesures.find((m) => m.id === survol);

  // Survol à la souris ET au clavier (focus)
  const lier = (id) => ({
    onMouseEnter: () => setSurvol(id),
    onMouseLeave: () => setSurvol(null),
    onFocus: () => setSurvol(id),
    onBlur: () => setSurvol(null),
  });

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
                    tabIndex={0}
                    className={[
                      'valeur valeur-liee',
                      typesParMesure.has(m.id) && 'valeur-suspecte',
                      survol === m.id && 'valeur-survolee',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    aria-label={`${m.valeur}, ${el} ${ref(m.id)}${typesParMesure.has(m.id) ? ', anomalie détectée' : ''}`}
                    {...lier(m.id)}
                  >
                    {m.valeur}
                  </span>
                </span>
              ))}
              ) = {l.somme} ÷ {l.nb} = <strong className="formule-resultat">{nombre(l.valeur)}</strong>
            </span>
            <span className="formule-nb">basé sur {pluriel(l.nb, el)}</span>
          </li>
        ))}
      </ul>

      <p className={`fiche-mesure${mesureSurvolee ? ' active' : ''}`} aria-live="polite">
        {mesureSurvolee ? (
          <>
            <strong>
              {El} {ref(mesureSurvolee.id)}
            </strong>{' '}
            · {mesureSurvolee.groupe}
            {colonnes.map((c) => ` · ${c.libelle} ${mesureSurvolee.donnees[c.cle] ?? 'vide'}`).join('')}
          </>
        ) : (
          `Survolez un nombre du calcul pour voir la ${el} source d’où il vient.`
        )}
      </p>

      {ilYaDesSuspects && (
        <p className="legende">
          <span className="valeur valeur-suspecte">00</span> valeur concernée par une anomalie
        </p>
      )}

      <details className="requete">
        <summary>Requête exécutée par l’application</summary>
        <pre>{requete_resultat}</pre>
        <p className="legende">
          Paramètre <code>$1</code> = aucune {el} écartée. La simulation d’une correction utilise exactement cette
          requête, avec les {el}s à écarter dans <code>$1</code>.
        </p>
      </details>

      <details className="sources" key={`${groupe ?? 'tout'}-${cache}`} open={Boolean(groupe) || cache}>
        <summary>
          Données sources · {pluriel(sources.length, el)}
        </summary>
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
                <th scope="col">{cache ? 'Votre suspect' : 'Contrôle'}</th>
              </tr>
            </thead>
            <tbody>
              {sources.map((m) => {
                const types = typesParMesure.get(m.id);
                const classe = [
                  m.statut === 'ignoree' && 'ligne-ecartee',
                  types && 'ligne-suspecte',
                  survol === m.id && 'ligne-survolee',
                  cache && pari === m.id && 'ligne-pariee',
                ]
                  .filter(Boolean)
                  .join(' ');
                return (
                  <tr
                    key={m.id}
                    className={classe}
                    onMouseEnter={() => setSurvol(m.id)}
                    onMouseLeave={() => setSurvol(null)}
                    onClick={cache ? () => detective.parier(m.id) : undefined}
                  >
                    <td title={String(m.id)}>
                      {ref(m.id).slice(1)}
                      {!cache && m.origine === 'simulation' && <span className="badge-simule">simulé</span>}
                    </td>
                    {!groupe && <td>{m.groupe}</td>}
                    {colonnes.map((c) => (
                      <td key={c.cle} className={c.nombre ? 'nombre' : undefined}>
                        {m.donnees[c.cle] ?? <span className="vide">vide</span>}
                      </td>
                    ))}
                    <td>
                      {cache ? (
                        <input
                          type="radio"
                          name="pari-mystere"
                          checked={pari === m.id}
                          onChange={() => detective.parier(m.id)}
                          aria-label={`Suspecter la ${el} ${ref(m.id)}`}
                        />
                      ) : m.statut === 'ignoree' ? (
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
    </>
  );
}
