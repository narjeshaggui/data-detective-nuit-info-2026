// =====================================================================
//  « Pourquoi le chiffre change ? » : une phrase simple, construite à partir
//  des vraies données (pas de texte figé, pas d'IA), compréhensible sans SQL.
// =====================================================================
import { element, nombre, ref } from './format.js';

const liste = (noms) =>
  noms.length <= 1 ? (noms[0] ?? '') : `${noms.slice(0, -1).join(', ')} et ${noms.at(-1)}`;

// Partie du titre après « Session #3f2a9c1e : » (ex. « duration_minutes = 0 (attendu entre 1 et 720) »)
const raison = (titre) => titre.split(' : ').slice(1).join(' : ');

export function expliquer(anomalie, controle) {
  const { impact, type, mesure_id: id } = anomalie;
  if (!impact) return null; // un soupçon ne change rien
  const el = element(controle);
  const mesure = controle.mesures.find((m) => m.id === id);
  const etiquette = controle.etiquette ? mesure?.donnees?.[controle.etiquette] : null;
  const qui = `la ${el} ${ref(id)}${etiquette ? ` (${etiquette})` : ''}`;
  const unite = (controle.libelles?.valeur ?? 'valeur').toLowerCase();
  const { groupe, avant, apres } = impact;
  const variation = `${groupe} passe de ${nombre(avant?.valeur)} à ${nombre(apres?.valeur)}`;

  let phrase;
  if (!impact.valeur_change) {
    phrase =
      type === 'manquante' && mesure?.valeur == null
        ? `Le score de ${groupe} ne change pas : ${qui} n’a pas de ${unite}, elle n’est donc pas comptée dans la moyenne. Mais la donnée reste incomplète.`
        : `Le score de ${groupe} ne change pas si on écarte ${qui} (arrondi à une décimale).`;
  } else if (type === 'doublon') {
    const original = anomalie.original ?? anomalie.ids[0];
    phrase = `${variation} parce que ${qui}, ${unite} ${mesure?.valeur}, est comptée deux fois : c’est une copie de la ${el} ${ref(original)}.`;
  } else if (type === 'incoherente') {
    const sens = apres.valeur < avant.valeur ? 'vers le haut' : 'vers le bas';
    phrase = `${variation} parce que ${qui} est impossible (${raison(anomalie.titre)}) : elle tire la moyenne ${sens}.`;
  } else {
    phrase = `${variation} si on écarte ${qui}, incomplète (${raison(anomalie.titre)}).`;
  }

  if (avant && apres && avant.rang !== apres.rang) {
    if (impact.passe_derriere.length) {
      const n = impact.passe_derriere.length;
      phrase += ` ${groupe} recule du rang ${avant.rang} au rang ${apres.rang} : ${liste(impact.passe_derriere)} ${n > 1 ? 'repassent' : 'repasse'} devant.`;
    } else if (impact.passe_devant.length) {
      phrase += ` ${groupe} remonte du rang ${avant.rang} au rang ${apres.rang} et passe devant ${liste(impact.passe_devant)}.`;
    }
  }
  return phrase;
}
