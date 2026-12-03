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

export const apiDetective = {
  controle: () => requete('/controle'),
  journal: () => requete('/journal'),
  verifierJournal: () => requete('/journal/verifier'),
  corrections: () => requete('/corrections'),
  decider: (corps) => post('/decisions', corps),
  demoActif: () => requete('/demo').then((r) => r.actif === true).catch(() => false),
  ajouter: (mesure) => post('/demo/ajouter', mesure),
  injecter: (type) => post('/demo/injecter', { type }),
  reinitialiser: () => post('/demo/reinitialiser'),
};
