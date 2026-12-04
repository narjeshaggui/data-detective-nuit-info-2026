// Appels vers le module Data Detective du serveur (monté sur /api/detective).
const BASE = '/api/detective';

async function requete(chemin, options) {
  const rep = await fetch(BASE + chemin, options);
  const data = await rep.json().catch(() => ({}));
  if (!rep.ok) throw new Error(data.erreur ?? `Erreur ${rep.status}`);
  return data;
}

const post = (chemin, corps) =>
  requete(chemin, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: corps ? JSON.stringify(corps) : undefined,
  });

// scenario = les cas rejoués de la démo : jamais enregistrés, renvoyés au serveur à chaque contrôle
export const apiDetective = {
  controle: (scenario = []) => (scenario.length ? post('/controle', { scenario }) : requete('/controle')),
  journal: () => requete('/journal'),
  verifierJournal: () => requete('/journal/verifier'),
  corrections: () => requete('/corrections'),
  decider: (corps) => post('/decisions', corps),
  demoActif: () => requete('/demo').then((r) => r.actif === true).catch(() => false),
  modeleEssai: () => requete('/demo').then((r) => r.modeleEssai ?? null).catch(() => null),
  ajouter: (saisie, scenario = []) => post('/demo/ajouter', { ...saisie, scenario }),
  injecter: (type, scenario = []) => post('/demo/injecter', { type, scenario }),
  reinitialiser: () => post('/demo/reinitialiser'),
};
