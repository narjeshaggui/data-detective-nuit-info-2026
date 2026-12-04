// « Aperçu corrigé » : montre le classement tel qu'il serait si les corrections
// proposées étaient acceptées. Rien n'est enregistré : c'est seulement un aperçu.
// Visible dès que la vérification est ouverte. Sans correction proposée (aucune anomalie, ou seulement des
// soupçons), il reste grisé et dit pourquoi : un aperçu identique au résultat affiché ne prouverait rien.
export default function BoutonApercu({ detective }) {
  if (!detective.apercuVisible) return null;
  const possible = detective.apercuPossible;
  const actif = detective.apercu;
  return (
    <div className="apercu-groupe">
      <button
        className={`bouton-apercu${actif ? ' actif' : ''}`}
        aria-pressed={actif}
        aria-describedby={possible ? undefined : 'apercu-indisponible'}
        disabled={!possible}
        onClick={() => detective.setApercu(!actif)}
      >
        <span className="bouton-apercu-interrupteur" aria-hidden="true" />
        Aperçu corrigé
      </button>
      {!possible && (
        <span id="apercu-indisponible" className="apercu-indisponible">
          Aucune correction proposée : rien à prévisualiser.
        </span>
      )}
    </div>
  );
}
