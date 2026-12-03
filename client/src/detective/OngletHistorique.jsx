import { LIBELLES_TYPE, dateHeure, pluriel } from './format.js';

// Étape 4 : la traçabilité. Chaque décision, et le bouton « Vérifier l'historique ».
export default function OngletHistorique({ detective }) {
  const { journal, integrite } = detective;
  const { decisions } = journal;

  if (decisions.length === 0) {
    return (
      <div className="vide-etat">
        <span className="vide-icone vide-icone-neutre" aria-hidden="true">
          ⌛
        </span>
        <p className="vide-titre">Aucune décision pour l’instant</p>
        <p className="legende">Chaque décision prise dans l’onglet « Anomalies » apparaîtra ici avec son auteur et son motif.</p>
      </div>
    );
  }

  const etatLigne = new Map((integrite?.lignes ?? []).map((l) => [l.id, l.intacte]));

  return (
    <>
      <div className="verification-historique">
        <p className="legende">
          Chaque décision est signée par le serveur (HMAC-SHA256, avec une clé secrète absente de la base) et contient
          la signature de la précédente. Une modification faite après coup dans la base est détectée
          (« tamper-evident ») : elle n’est pas empêchée, mais elle ne passe pas inaperçue.
        </p>
        <button className="bouton bouton-secondaire" onClick={detective.verifierHistorique}>
          Vérifier l’historique
        </button>
      </div>
      <p className="empreinte empreinte-chaine">
        Dernière signature de la chaîne <code title={journal.dernier_hash}>{journal.dernier_hash.slice(0, 16)}…</code>
      </p>

      {integrite && (
        <div className={`bandeau ${integrite.ok ? 'bandeau-ok' : 'bandeau-erreur'}`} role="status">
          {integrite.ok ? (
            <>
              <strong>Historique intact.</strong> {pluriel(integrite.nb_decisions, 'décision vérifiée', 'décisions vérifiées')} le{' '}
              {dateHeure(integrite.verifie_le)} : aucune modification après coup.
            </>
          ) : (
            <>
              <strong>Historique modifié après coup.</strong> La chaîne de signatures est rompue à la décision n°
              {integrite.premiere_ligne_cassee}.
            </>
          )}
        </div>
      )}

      <ol className="chronologie">
        {[...decisions].reverse().map((d) => {
          const intacte = etatLigne.get(d.id);
          return (
            <li key={d.id} className={`evenement${intacte === false ? ' evenement-casse' : ''}`}>
              <div className="evenement-haut">
                <span className={`statut ${d.decision === 'acceptee' ? 'statut-ok' : 'statut-info'}`}>
                  Décision n°{d.numero} · {d.decision === 'acceptee' ? 'correction acceptée' : 'laissée à vérifier'}
                </span>
                {d.simulation && <span className="badge-simule">cas rejoué</span>}
                <time dateTime={d.date}>{dateHeure(d.date)}</time>
              </div>
              <p className="evenement-titre">{d.description}</p>
              <p className="evenement-meta">
                Par <strong>{d.utilisateur}</strong> · règle « {LIBELLES_TYPE[d.type]} » : {d.regle}
              </p>
              <p className="evenement-effet">
                <span>{d.avant}</span>
                <span aria-hidden="true"> → </span>
                <span>{d.apres}</span>
              </p>
              <blockquote>{d.motif}</blockquote>
              <p className="empreinte">
                Signature <code title={d.hash}>{d.hash.slice(0, 16)}…</code>
                {intacte === true && <span className="empreinte-ok"> ✓ vérifiée</span>}
                {intacte === false && <span className="empreinte-ko"> ✕ ne correspond plus</span>}
              </p>
              {d.empreinte_donnees && (
                <p className="empreinte">
                  Données au moment de la décision <code title={d.empreinte_donnees}>{d.empreinte_donnees.slice(0, 16)}…</code>
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}
