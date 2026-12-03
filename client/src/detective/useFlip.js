// =====================================================================
//  Animation « FLIP » : quand l'ordre d'une liste change, chaque ligne glisse
//  de son ancienne place à la nouvelle (au lieu de sauter). Sans dépendance.
//  Respecte « réduire les animations » du système.
// =====================================================================
import { useLayoutEffect, useRef } from 'react';

export function useFlip(cleOrdre) {
  const elements = useRef(new Map());
  const positions = useRef(new Map());
  const ordrePrecedent = useRef(cleOrdre);

  // À chaque rendu : on mesure ; si l'ordre a changé, on anime depuis l'ancienne position.
  useLayoutEffect(() => {
    const ordreChange = ordrePrecedent.current !== cleOrdre;
    const reduit = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const nouvelles = new Map();
    elements.current.forEach((el, cle) => {
      const haut = el.offsetTop;
      nouvelles.set(cle, haut);
      const ancien = positions.current.get(cle);
      if (ordreChange && !reduit && ancien !== undefined && ancien !== haut) {
        el.animate([{ transform: `translateY(${ancien - haut}px)` }, { transform: 'none' }], {
          duration: 650,
          easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
        });
      }
    });
    positions.current = nouvelles;
    ordrePrecedent.current = cleOrdre;
  });

  return (cle) => (el) => {
    if (el) elements.current.set(cle, el);
    else elements.current.delete(cle);
  };
}
