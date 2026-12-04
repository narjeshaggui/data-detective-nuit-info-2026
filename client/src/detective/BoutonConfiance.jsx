import { element, pluriel } from './format.js';

// Le bouton « Peut-on faire confiance à ce résultat ? », à placer à côté du résultat.
// Avant la vérification : un appel à vérifier. Après : le verdict.
export default function BoutonConfiance({ detective }) {
  const { etat, controle } = detective;

  if (!detective.ouvert) {
    return (
      <div className="appel-verification">
        <div>
          <p className="appel-titre">Peut-on faire confiance à ce résultat ?</p>
          <p className="legende">
            Le contrôle lit les données sources et cherche les doublons, les valeurs manquantes et les valeurs
            impossibles.
          </p>
        </div>
        <button className="bouton bouton-principal" onClick={() => detective.verifier(null)} disabled={etat === 'en_cours'}>
          {etat === 'en_cours' ? 'Vérification en cours…' : 'Vérifier ce résultat'}
        </button>
      </div>
    );
  }

  if (detective.cache) {
    return (
      <div className="confiance confiance-mystere" role="status">
        <span className="confiance-icone" aria-hidden="true">
          ?
        </span>
        <div className="confiance-texte">
          <p className="confiance-titre">Une anomalie se cache dans les données…</p>
          <p>Saurez-vous la trouver avant le contrôle ? Choisissez votre suspect dans l’onglet Preuve.</p>
        </div>
      </div>
    );
  }

  const nb = controle.anomalies.length;
  const attente = controle.en_attente.length;
  return (
    <div className={`confiance ${nb ? 'confiance-alerte' : 'confiance-ok'}`} role="status">
      <span className="confiance-icone" aria-hidden="true">
        {nb ? '!' : '✓'}
      </span>
      <div className="confiance-texte">
        <p className="confiance-titre">
          {nb
            ? pluriel(nb, 'anomalie détectée', 'anomalies détectées')
            : `Aucune anomalie détectée (${pluriel(controle.nb_regles, 'règle')})`}
        </p>
        <p>
          {nb
            ? 'Le chiffre affiché peut changer : voyez l’effet de chaque correction avant de décider.'
            : 'Cela ne prouve pas que les données sont justes : voir « Limites du contrôle » dans l’onglet Anomalies.'}
          {attente > 0 && ` ${pluriel(attente, element(controle))} laissée${attente > 1 ? 's' : ''} à vérifier.`}
        </p>
      </div>
      {nb > 0 && (
        <button className="bouton bouton-principal" onClick={() => detective.setOnglet('anomalies')}>
          Voir les anomalies
        </button>
      )}
    </div>
  );
}
