// =====================================================================
//  L'état du module Data Detective, partagé entre ses composants.
//  etat : 'aucune'   → rien n'est vérifié (aucun contrôle lancé)
//         'en_cours' → le serveur lit la base et lance les contrôles
//         'faite'    → anomalies, preuve, avant/après et historique disponibles
// =====================================================================
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiDetective } from './api.js';
import { nombre } from './format.js';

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
  const notifier = useRef(onDonneesModifiees);
  notifier.current = onDonneesModifiees;

  const chargerCorrections = useCallback(async () => setCorrections(await apiDetective.corrections()), []);
  const chargerControle = useCallback(async () => {
    const [c, j] = await Promise.all([apiDetective.controle(), apiDetective.journal()]);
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
    await Promise.all([chargerCorrections(), ouvert ? chargerControle() : null]);
    notifier.current?.();
  }

  // L'utilisateur demande la vérification : c'est seulement ici que les contrôles tournent.
  async function verifier(g = null) {
    setGroupe(g);
    setOnglet('preuve');
    setIntegrite(null);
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
  }

  async function decider(anomalie, decision, motif) {
    await apiDetective.decider({ type: anomalie.type, mesure_id: anomalie.mesure_id, decision, motif, utilisateur });
    const { impact } = anomalie;
    setToast(
      decision === 'acceptee'
        ? { ton: 'ok', texte: `Correction acceptée — ${impact.groupe} : ${nombre(impact.avant?.valeur)} → ${nombre(impact.apres?.valeur)}` }
        : { ton: 'info', texte: `Mesure #${anomalie.mesure_id} laissée à vérifier. Votre motif est enregistré.` },
    );
    await apresModification(true);
  }

  const injecter = (type) =>
    proteger(async () => {
      const r = await apiDetective.injecter(type);
      setToast({ ton: 'simulation', texte: `Cas simulé ajouté — ${r.description}` });
      await apresModification(etat === 'faite');
      if (etat === 'faite') setOnglet('anomalies');
    });

  // « Essayez vous-même » : la mesure saisie est ajoutée, puis le contrôle est relancé.
  // Renvoie le message d'erreur à afficher dans le formulaire, ou '' si la mesure est ajoutée.
  async function ajouter(mesure) {
    try {
      const r = await apiDetective.ajouter(mesure);
      setToast({ ton: 'simulation', texte: `Mesure ajoutée — ${r.description}` });
    } catch (e) {
      return e.message;
    }
    await apresModification(false);
    await verifier(groupe);
    setOnglet('anomalies');
    return '';
  }

  const reinitialiser = () =>
    proteger(async () => {
      await apiDetective.reinitialiser();
      setToast({ ton: 'info', texte: 'Démo réinitialisée : cas simulés et décisions de démo retirés.' });
      await apresModification(etat === 'faite');
    });

  const verifierHistorique = () => proteger(async () => setIntegrite(await apiDetective.verifierJournal()));

  function setUtilisateur(v) {
    setUtilisateurEtat(v);
    ecrireNom(v);
  }

  const fermerToast = useCallback(() => setToast(null), []);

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
    ouvert: etat === 'faite' && controle !== null && journal !== null,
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
