// =====================================================================
//  L'état du module Data Detective, partagé entre ses composants.
//  etat : 'aucune'   → rien n'est vérifié (aucun contrôle lancé)
//         'en_cours' → le serveur lit la base et lance les contrôles
//         'faite'    → anomalies, preuve, avant/après et historique disponibles
// =====================================================================
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiDetective } from './api.js';
import { element, majuscule, nombre, ref } from './format.js';

const CLE_NOM = 'detective-utilisateur';
const lireNom = () => {
  try {
    return localStorage.getItem(CLE_NOM) ?? '';
  } catch {
    return '';
  }
};
const ecrireNom = (v) => {
  try {
    localStorage.setItem(CLE_NOM, v);
  } catch {
    /* stockage indisponible : le nom reste en mémoire */
  }
};

export function useDetective({ onDonneesModifiees } = {}) {
  const [etat, setEtat] = useState('aucune');
  const [controle, setControle] = useState(null);
  const [journal, setJournal] = useState(null);
  const [integrite, setIntegrite] = useState(null);
  const [corrections, setCorrections] = useState([]);
  const [groupe, setGroupe] = useState(null);
  const [onglet, setOnglet] = useState('preuve');
  const [utilisateur, setUtilisateurEtat] = useState(lireNom);
  const [toast, setToast] = useState(null);
  const [erreur, setErreur] = useState('');
  // « Aperçu corrigé » : le classement tel qu'il serait si les corrections certaines étaient acceptées
  const [apercu, setApercu] = useState(false);
  // « Trouvez l'erreur » : { mesure_id, type, groupe, pari, revele } tant qu'une anomalie mystère est cachée
  // (mesure_id = identifiant de la ligne contrôlée, ici une session de Neptune)
  const [mystere, setMystere] = useState(null);
  // Cas rejoués de la démo : JAMAIS enregistrés dans la base. Le navigateur garde leur recette et
  // la renvoie à chaque contrôle ; le serveur les applique dans une transaction annulée.
  const [scenario, setScenario] = useState([]);
  const scenarioRef = useRef([]);
  const changerScenario = (nouveau) => {
    scenarioRef.current = nouveau;
    setScenario(nouveau);
  };
  const notifier = useRef(onDonneesModifiees);
  notifier.current = onDonneesModifiees;

  const chargerCorrections = useCallback(async () => setCorrections(await apiDetective.corrections()), []);
  const chargerControle = useCallback(async () => {
    const [c, j] = await Promise.all([apiDetective.controle(scenarioRef.current), apiDetective.journal()]);
    setControle(c);
    setJournal(j);
  }, []);

  // Au démarrage : seulement les badges « corrigé » (décisions passées), AUCUN contrôle.
  // Les outils de démo ne s'affichent que si le serveur a DEMO_MODE=true.
  const [demoActif, setDemoActif] = useState(false);
  useEffect(() => {
    chargerCorrections().catch(() => {});
    apiDetective.demoActif().then(setDemoActif);
  }, [chargerCorrections]);

  async function proteger(fn) {
    try {
      await fn();
      setErreur('');
    } catch (e) {
      setErreur(e.message);
    }
  }

  // Après une décision, une injection ou une réinitialisation
  async function apresModification(ouvert) {
    setIntegrite(null);
    setApercu(false);
    await Promise.all([chargerCorrections(), ouvert ? chargerControle() : null]);
    notifier.current?.();
  }

  // L'utilisateur demande la vérification : c'est seulement ici que les contrôles tournent.
  async function verifier(g = null) {
    setGroupe(g);
    setOnglet('preuve');
    setIntegrite(null);
    setApercu(false);
    setEtat('en_cours');
    try {
      await chargerControle();
      setEtat('faite');
      setErreur('');
    } catch (e) {
      setErreur(e.message);
      setEtat('aucune');
    }
  }

  function fermer() {
    setEtat('aucune');
    setGroupe(null);
    setControle(null);
    setJournal(null);
    setIntegrite(null);
    setApercu(false);
    setMystere(null);
    changerScenario([]); // fermer la vérification abandonne les cas rejoués (rien n'était enregistré)
  }

  async function decider(anomalie, decision, motif) {
    const d = await apiDetective.decider({
      type: anomalie.type,
      mesure_id: anomalie.mesure_id,
      decision,
      motif,
      utilisateur,
      scenario: scenarioRef.current,
    });
    // Décision sur un cas rejoué : elle est enregistrée (choix + motif) mais le cas reste hors de la base ;
    // son nouveau statut ne vit que dans le scénario du navigateur
    if (d.simulation) {
      const statut = decision === 'acceptee' ? 'ignoree' : 'a_verifier';
      changerScenario(
        scenarioRef.current.map((c) => (String(c.id) === String(anomalie.mesure_id) ? { ...c, statut } : c)),
      );
    }
    const { impact } = anomalie;
    setToast(
      decision === 'acceptee'
        ? { ton: 'ok', texte: `Correction acceptée — ${impact.groupe} : ${nombre(impact.avant?.valeur)} → ${nombre(impact.apres?.valeur)}` }
        : {
            ton: 'info',
            texte: `${majuscule(element(controle))} ${ref(anomalie.mesure_id)} laissée à vérifier. Votre motif est enregistré.`,
          },
    );
    await apresModification(true);
  }

  const injecter = (type) =>
    proteger(async () => {
      const r = await apiDetective.injecter(type, scenarioRef.current);
      changerScenario([...scenarioRef.current, r.cas]);
      if (r.mystere) {
        // L'anomalie est cachée : le jury la cherche dans les données avant de révéler
        setMystere({ mesure_id: r.mesure_id, type: r.type, groupe: r.groupe, pari: null, revele: false });
        setToast({ ton: 'simulation', texte: 'Une anomalie vient d’être cachée (rien n’est enregistré). Saurez-vous la trouver ?' });
        await verifier(null);
        setOnglet('preuve');
        return;
      }
      setMystere(null);
      setToast({ ton: 'simulation', texte: `Cas rejoué, non enregistré — ${r.description}` });
      await verifier(groupe);
      setOnglet('anomalies');
    });

  const parier = (mesureId) => setMystere((m) => (m && !m.revele ? { ...m, pari: mesureId } : m));
  function reveler() {
    setMystere((m) => m && { ...m, revele: true });
    setOnglet('anomalies');
  }
  const terminerMystere = () => setMystere(null);

  // « Essayez vous-même » : la saisie devient un cas rejoué (non enregistré), puis le contrôle est relancé.
  // Renvoie le message d'erreur à afficher dans le formulaire, ou '' si le cas est ajouté.
  async function ajouter(saisie) {
    try {
      const r = await apiDetective.ajouter(saisie, scenarioRef.current);
      changerScenario([...scenarioRef.current, r.cas]);
      setToast({ ton: 'simulation', texte: `Cas rejoué, non enregistré — ${r.description}` });
    } catch (e) {
      return e.message;
    }
    await verifier(groupe);
    setOnglet('anomalies');
    return '';
  }

  const reinitialiser = () =>
    proteger(async () => {
      await apiDetective.reinitialiser();
      changerScenario([]);
      setMystere(null);
      setToast({ ton: 'info', texte: 'Démo réinitialisée : cas rejoués et décisions de démo retirés.' });
      await apresModification(etat === 'faite');
    });

  const verifierHistorique = () => proteger(async () => setIntegrite(await apiDetective.verifierJournal()));

  function setUtilisateur(v) {
    setUtilisateurEtat(v);
    ecrireNom(v);
  }

  const fermerToast = useCallback(() => setToast(null), []);

  const ouvert = etat === 'faite' && controle !== null && journal !== null;
  // Pendant « Trouvez l'erreur », tant que rien n'est révélé, aucun indice n'est affiché
  const cache = Boolean(mystere && !mystere.revele);
  // Le bouton est visible dès que la vérification est ouverte ; il n'est actif que s'il y a une correction
  const apercuVisible = ouvert && !cache;
  const apercuPossible = apercuVisible && controle.anomalies.some((a) => a.gravite !== 'suspecte');

  return {
    etat,
    controle,
    journal,
    integrite,
    corrections,
    groupe,
    onglet,
    utilisateur,
    toast,
    erreur,
    ouvert,
    cache,
    apercu: apercu && apercuPossible,
    apercuPossible,
    apercuVisible,
    setApercu,
    mystere,
    scenario,
    rejoue: ouvert && scenario.length > 0,
    parier,
    reveler,
    terminerMystere,
    verifier,
    fermer,
    decider,
    demoActif,
    ajouter,
    injecter,
    reinitialiser,
    verifierHistorique,
    setGroupe,
    setOnglet,
    setUtilisateur,
    fermerToast,
  };
}
