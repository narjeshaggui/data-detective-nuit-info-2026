// =====================================================================
//  Historique des décisions : chaîne d'empreintes signées (HMAC-SHA256).
//
//  Chaque décision est signée avec un secret connu du SERVEUR seulement
//  (JOURNAL_SECRET dans .env) et contient la signature de la précédente.
//  Si une ligne est modifiée, supprimée ou ajoutée directement dans la base,
//  la chaîne casse. Sans le secret, on ne peut pas recalculer des signatures
//  valides : l'accès à la base ne suffit pas pour falsifier l'historique.
//
//  C'est une protection « tamper-evident » : la modification est DÉTECTÉE,
//  pas empêchée (quelqu'un qui a le secret ET la base pourrait tout refaire).
// =====================================================================
import { createHash, createHmac } from 'node:crypto';

const secret = process.env.JOURNAL_SECRET;
if (!secret) throw new Error('JOURNAL_SECRET manquant dans .env (voir .env.example)');

const signer = (texte) => createHmac('sha256', secret).update(texte).digest('hex');
export const empreinte = (texte) => createHash('sha256').update(texte).digest('hex');

export const HASH_INITIAL = '0'.repeat(64);

// Verrou pris dans la transaction d'écriture : une seule décision à la fois
// lit le dernier maillon puis insère le suivant (pas de fourche dans la chaîne).
export const VERROU_JOURNAL = 7_254_001;

/**
 * Empreinte des données sur lesquelles la décision s'appuie :
 * SHA-256 de la liste « id:valeur » (triée par id) des lignes prises en compte.
 * Identifiants entiers : tri numérique ; UUID : tri du texte (indépendant de la langue).
 */
const parId = (a, b) =>
  typeof a.id === 'number' && typeof b.id === 'number'
    ? a.id - b.id
    : String(a.id) < String(b.id) ? -1 : String(a.id) > String(b.id) ? 1 : 0;

export function empreinteDonnees(mesures) {
  const lignes = [...mesures]
    .sort(parId)
    .map((m) => `${m.id}:${m.valeur ?? 'null'}`);
  return empreinte(lignes.join('\n'));
}

/** JSON canonique : les clés sont toujours écrites dans cet ordre. */
export function contenuCanonique(d) {
  return JSON.stringify({
    numero: Number(d.numero),
    utilisateur: d.utilisateur,
    // Texte : couvre aussi un UUID (Number() le transformerait en null, non protégé)
    mesure_id: d.mesure_id == null ? null : String(d.mesure_id),
    reference: d.reference == null ? null : String(d.reference),
    simulation: Boolean(d.simulation),
    groupe: d.groupe,
    type: d.type,
    regle: d.regle,
    description: d.description,
    decision: d.decision,
    motif: d.motif,
    avant: d.avant,
    apres: d.apres,
    date: new Date(d.date).toISOString(),
    hash_precedent: d.hash_precedent,
    empreinte_donnees: d.empreinte_donnees,
  });
}

export const calculerHash = (d) => signer(contenuCanonique(d));

/**
 * Recalcule toute la chaîne (triée par numéro) et indique le premier maillon cassé :
 * contenu modifié, maillon supprimé ou inséré, ou signature recalculée sans le secret.
 */
export function verifierChaine(decisions) {
  let precedent = HASH_INITIAL;
  let premiereCassee = null;
  const lignes = decisions.map((d, i) => {
    const intacte = Number(d.numero) === i + 1 && d.hash_precedent === precedent && d.hash === calculerHash(d);
    if (!intacte && premiereCassee === null) premiereCassee = Number(d.numero ?? i + 1);
    precedent = d.hash;
    return { id: d.id, numero: d.numero, intacte };
  });
  return {
    ok: premiereCassee === null,
    premiere_ligne_cassee: premiereCassee,
    dernier_hash: decisions.at(-1)?.hash ?? HASH_INITIAL,
    lignes,
  };
}
