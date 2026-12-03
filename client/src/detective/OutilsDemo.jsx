import { useState } from 'react';
import { TYPES_INJECTION } from './format.js';

// Outils de démo : provoquer un cas d'incohérence devant le jury, puis tout remettre en ordre.
// Volontairement discrets : ce ne sont pas des fonctions de l'application.
export default function OutilsDemo({ detective }) {
  const [type, setType] = useState('doublon');
  const [occupe, setOccupe] = useState(false);

  async function lancer(fn) {
    setOccupe(true);
    await fn();
    setOccupe(false);
  }

  return (
    <div className="outils-demo" role="group" aria-labelledby="titre-demo">
      <span id="titre-demo" className="outils-demo-titre">
        Mode démo
      </span>
      <label htmlFor="type-injection" className="sr-only">
        Type de cas à simuler
      </label>
      <select id="type-injection" value={type} onChange={(e) => setType(e.target.value)} disabled={occupe}>
        {TYPES_INJECTION.map((t) => (
          <option key={t.id} value={t.id}>
            {t.libelle}
          </option>
        ))}
      </select>
      <button className="bouton-demo" onClick={() => lancer(() => detective.injecter(type))} disabled={occupe}>
        Injecter une anomalie
      </button>
      <span className="outils-demo-separateur" aria-hidden="true" />
      <button className="bouton-demo bouton-demo-discret" onClick={() => lancer(detective.reinitialiser)} disabled={occupe}>
        Réinitialiser
      </button>
    </div>
  );
}
