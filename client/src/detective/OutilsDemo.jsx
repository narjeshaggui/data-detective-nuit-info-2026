import { useEffect, useId, useRef, useState } from 'react';
import { TYPES_INJECTION } from './format.js';
import { apiDetective } from './api.js';

// Outils de démo : rejouer un cas d'incohérence devant le jury (jamais enregistré dans la base).
// Volontairement discrets : ce ne sont pas des fonctions de l'application.
// Affichés seulement si le serveur a DEMO_MODE=true.
export default function OutilsDemo({ detective, spots = [] }) {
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
    <div className="outils-demo" role="group" aria-label="Mode démo">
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
        Rejouer une anomalie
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
      {essaiOuvert && <FormulaireEssai detective={detective} spots={spots} fermer={() => setEssaiOuvert(false)} />}
    </div>
  );
}

// « Essayez vous-même » : une session de surf saisie librement, pour prouver que la démo n'est pas scriptée.
// Les valeurs de départ sont une vraie session de la base (fournie par le serveur) : envoyées telles
// quelles, elles créent un doublon. Celles écrites ici ne servent que si le serveur n'en donne pas.
const NIVEAUX = [
  { id: 'none', libelle: 'Aucune (0)' },
  { id: 'low', libelle: 'Faible (1)' },
  { id: 'moderate', libelle: 'Modérée (2)' },
  { id: 'high', libelle: 'Forte (3)' },
];
const TYPES = [
  { id: 'debris', libelle: 'Déchets' },
  { id: 'chemical', libelle: 'Chimique' },
  { id: 'bacteriological', libelle: 'Bactériologique' },
];

function FormulaireEssai({ detective, spots, fermer }) {
  const id = useId();
  const premierChamp = useRef(null);
  const [spot, setSpot] = useState(spots.includes('Grande Plage (Biarritz)') ? 'Grande Plage (Biarritz)' : (spots[0] ?? ''));
  const [debut, setDebut] = useState('2026-11-14T09:00');
  const [duree, setDuree] = useState('90');
  const [niveau, setNiveau] = useState('high');
  const [types, setTypes] = useState(['debris', 'bacteriological']);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState('');

  useEffect(() => premierChamp.current?.focus(), []);

  // Une vraie session de la base comme point de départ
  useEffect(() => {
    let actif = true;
    apiDetective.modeleEssai().then((m) => {
      if (!actif || !m) return;
      setSpot(m.spot);
      setDebut(m.debut);
      setDuree(String(m.duree));
      setNiveau(m.niveau);
      setTypes(m.types);
    });
    return () => {
      actif = false;
    };
  }, []);

  const basculer = (t) => setTypes((liste) => (liste.includes(t) ? liste.filter((x) => x !== t) : [...liste, t]));

  async function envoyer(e) {
    e.preventDefault();
    setEnvoi(true);
    const message = await detective.ajouter({ spot, debut, duree: Number(duree), niveau, types });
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
      <p className="essai-titre">Rejouez une session, le contrôle la juge</p>
      <p className="essai-aide">
        Rien n’est enregistré dans la base. Tel quel : copie d’une vraie session → doublon. Début décalé de 5 min → doublon probable (simple soupçon). Un
        niveau sans aucun type → donnée manquante. Durée 0, plus de 720 min ou début dans le futur → valeur impossible.
      </p>

      <label htmlFor={`${id}-spot`}>Spot</label>
      <input
        ref={premierChamp}
        id={`${id}-spot`}
        list={`${id}-spots`}
        value={spot}
        onChange={(e) => setSpot(e.target.value)}
        maxLength={220}
        required
      />
      <datalist id={`${id}-spots`}>
        {spots.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>

      <div className="essai-ligne">
        <div>
          <label htmlFor={`${id}-debut`}>Début (heure locale)</label>
          <input id={`${id}-debut`} type="datetime-local" value={debut} onChange={(e) => setDebut(e.target.value)} required />
        </div>
        <div>
          <label htmlFor={`${id}-duree`}>Durée (min)</label>
          <input id={`${id}-duree`} type="number" step="1" value={duree} onChange={(e) => setDuree(e.target.value)} required />
        </div>
      </div>

      <label htmlFor={`${id}-niveau`}>Niveau de pollution</label>
      <select id={`${id}-niveau`} value={niveau} onChange={(e) => setNiveau(e.target.value)}>
        {NIVEAUX.map((n) => (
          <option key={n.id} value={n.id}>
            {n.libelle}
          </option>
        ))}
      </select>

      <fieldset className="essai-types">
        <legend>Types de pollution</legend>
        {TYPES.map((t) => (
          <label key={t.id}>
            <input type="checkbox" checked={types.includes(t.id)} onChange={() => basculer(t.id)} />
            {t.libelle}
          </label>
        ))}
      </fieldset>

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
