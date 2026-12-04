// « Aperçu corrigé » : montre le classement tel qu'il serait si les corrections
// proposées étaient acceptées. Rien n'est enregistré : c'est seulement un aperçu.
// Disponible dès que la vérification est ouverte. Sans correction proposée (aucune anomalie, ou seulement des
// soupçons), l'aperçu montre le même classement et le bandeau l'explique.
export default function BoutonApercu({ detective }) {
  if (!detective.apercuVisible) return null;
  const actif = detective.apercu;
  return (
    <button
      className={`bouton-apercu${actif ? ' actif' : ''}`}
      aria-pressed={actif}
      onClick={() => detective.setApercu(!actif)}
    >
      <span className="bouton-apercu-interrupteur" aria-hidden="true" />
      Aperçu corrigé
    </button>
  );
}
