import { useEffect, useId, useRef, useState } from 'react';
import { TYPES_INJECTION } from './format.js';

// Outils de démo : provoquer un cas d'incohérence devant le jury, puis tout remettre en ordre.
// Volontairement discrets : ce ne sont pas des fonctions de l'application.
// Affichés seulement si le serveur a DEMO_MODE=true.
export default function OutilsDemo({ detective, mers = [] }) {
  const [type, setType] = useState('doublon');
  const [occupe, setOccupe] = useState(false);
  const [essaiOuvert, setEssaiOuvert] = useState(false);

  if (!detective.demoActif) return null;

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
      <button
        className="bouton-demo bouton-demo-discret"
        aria-expanded={essaiOuvert}
        aria-controls="essai-panneau"
        onClick={() => setEssaiOuvert((o) => !o)}
      >
        Essayez vous-même
      </button>
      <button className="bouton-demo bouton-demo-discret" onClick={() => lancer(detective.reinitialiser)} disabled={occupe}>
        Réinitialiser
      </button>
      {essaiOuvert && <FormulaireEssai detective={detective} mers={mers} fermer={() => setEssaiOuvert(false)} />}
    </div>
  );
}

// « Essayez vous-même » : une mesure saisie librement, pour prouver que la démo n'est pas scriptée.
function FormulaireEssai({ detective, mers, fermer }) {
  const id = useId();
  const premierChamp = useRef(null);
  const [mer, setMer] = useState(mers.includes('Méditerranée') ? 'Méditerranée' : (mers[0] ?? ''));
  const [date, setDate] = useState('2026-11-10');
  const [valeur, setValeur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState('');

  useEffect(() => premierChamp.current?.focus(), []);

  async function envoyer(e) {
    e.preventDefault();
    setEnvoi(true);
    const message = await detective.ajouter({ sea: mer, date, index: valeur.trim() === '' ? '' : Number(valeur) });
    setEnvoi(false);
    setErreur(message);
    if (!message) fermer();
  }

  function touche(e) {
    if (e.key !== 'Escape') return;
    e.stopPropagation(); // Échap ferme ce formulaire, pas la vérification
    fermer();
  }

  return (
    <form id="essai-panneau" className="essai-panneau" onSubmit={envoyer} onKeyDown={touche} aria-label="Essayez vous-même">
      <p className="essai-titre">Ajoutez une mesure, le contrôle la juge</p>
      <p className="essai-aide">
        Même mer, même date et même niveau qu’une mesure existante → doublon (1 point d’écart → doublon probable,
        simple soupçon). Niveau vide → donnée manquante. 250 → valeur impossible.
      </p>

      <label htmlFor={`${id}-mer`}>Mer</label>
      <input
        ref={premierChamp}
        id={`${id}-mer`}
        list={`${id}-mers`}
        value={mer}
        onChange={(e) => setMer(e.target.value)}
        maxLength={100}
        required
      />
      <datalist id={`${id}-mers`}>
        {mers.map((m) => (
          <option key={m} value={m} />
        ))}
      </datalist>

      <div className="essai-ligne">
        <div>
          <label htmlFor={`${id}-date`}>Date</label>
          <input id={`${id}-date`} type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </div>
        <div>
          <label htmlFor={`${id}-valeur`}>Niveau</label>
          <input
            id={`${id}-valeur`}
            type="number"
            step="any"
            value={valeur}
            onChange={(e) => setValeur(e.target.value)}
            placeholder="vide"
          />
        </div>
      </div>

      {erreur && (
        <p className="essai-erreur" role="alert">
          {erreur}
        </p>
      )}
      <div className="essai-boutons">
        <button type="button" className="bouton bouton-secondaire" onClick={fermer}>
          Annuler
        </button>
        <button type="submit" className="bouton bouton-principal" disabled={envoi}>
          {envoi ? 'Ajout…' : 'Ajouter et contrôler'}
        </button>
      </div>
    </form>
  );
}
