// =====================================================================
//  Historique des décisions : chaîne d'empreintes SHA-256.
//  Chaque décision contient l'empreinte de la précédente. Si une ligne est
//  modifiée après coup, son empreinte ne correspond plus et la chaîne casse.
//  C'est une protection « tamper-evident » : la modification est DÉTECTÉE
//  (pas empêchée — quelqu'un qui a accès à la base pourrait tout réécrire).
// =====================================================================
import { createHash } from 'node:crypto';

export const HASH_INITIAL = '0'.repeat(64);

export function calculerHash(precedent, d) {
  const contenu = [
    precedent,
    d.utilisateur,
    d.mesure_id,
    d.groupe,
    d.type,
    d.regle,
    d.description,
    d.avant,
    d.apres,
    d.decision,
    d.motif,
    new Date(d.date).toISOString(),
  ].join('|');
  return createHash('sha256').update(contenu).digest('hex');
}

/** Recalcule toute la chaîne et indique la première ligne qui ne correspond plus. */
export function verifierChaine(decisions) {
  let precedent = HASH_INITIAL;
  let premiereCassee = null;
  const lignes = decisions.map((d) => {
    const intacte = d.hash_precedent === precedent && d.hash === calculerHash(precedent, d);
    if (!intacte && premiereCassee === null) premiereCassee = d.id;
    precedent = d.hash;
    return { id: d.id, intacte };
  });
  return { ok: premiereCassee === null, premiere_ligne_cassee: premiereCassee, lignes };
}
