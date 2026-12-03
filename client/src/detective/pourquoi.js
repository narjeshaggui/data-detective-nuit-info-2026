// =====================================================================
//  « Pourquoi le chiffre change ? » : une phrase simple, construite à partir
//  des vraies données (pas de texte figé, pas d'IA), compréhensible sans SQL.
// =====================================================================
import { nombre } from './format.js';

const liste = (noms) =>
  noms.length <= 1 ? (noms[0] ?? '') : `${noms.slice(0, -1).join(', ')} et ${noms.at(-1)}`;

// Partie du titre après « Mesure #14 : » (ex. « niveau = 250 (attendu entre 0 et 100) »)
const raison = (titre) => titre.split(' : ').slice(1).join(' : ');

export function expliquer(anomalie, controle) {
  const { impact, type, mesure_id: id } = anomalie;
  if (!impact) return null; // un soupçon ne change rien
  const mesure = controle.mesures.find((m) => m.id === id);
  const etiquette = controle.etiquette ? mesure?.donnees?.[controle.etiquette] : null;
  const qui = `la mesure #${id}${etiquette ? ` (${etiquette})` : ''}`;
  const unite = (controle.libelles?.valeur ?? 'valeur').toLowerCase();
  const { groupe, avant, apres } = impact;
  const variation = `${groupe} passe de ${nombre(avant?.valeur)} à ${nombre(apres?.valeur)}`;

  let phrase;
  if (!impact.valeur_change) {
    phrase =
      type === 'manquante'
        ? `Le score de ${groupe} ne change pas : ${qui} n’a pas de ${unite}, elle n’est donc pas comptée dans la moyenne. Mais la donnée reste incomplète.`
        : `Le score de ${groupe} ne change pas si on écarte ${qui}.`;
  } else if (type === 'doublon') {
    const original = Math.min(...anomalie.ids);
    phrase = `${variation} parce que ${qui}, ${unite} ${mesure?.valeur}, est comptée deux fois : c’est une copie de la mesure #${original}.`;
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
      phrase += ` ${groupe} remonte du rang ${avant.rang} au rang ${apres.rang} : elle passe devant ${liste(impact.passe_devant)}.`;
    }
  }
  return phrase;
}
