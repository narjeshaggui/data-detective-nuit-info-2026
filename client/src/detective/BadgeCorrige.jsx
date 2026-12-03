import { dateHeure } from './format.js';

// « corrigé (décision n°…) » à côté d'un résultat qui a bénéficié d'une correction acceptée.
export default function BadgeCorrige({ correction }) {
  if (!correction) return null;
  return (
    <span className="badge-corrige" title={`Correction acceptée le ${dateHeure(correction.date)}`}>
      corrigé (décision n°{correction.decision_id})
    </span>
  );
}
