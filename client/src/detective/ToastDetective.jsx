import { useEffect } from 'react';

// Message de confirmation qui disparaît seul après 6 secondes.
export default function ToastDetective({ detective }) {
  const { toast, fermerToast } = detective;

  useEffect(() => {
    if (!toast) return;
    const minuteur = setTimeout(fermerToast, 6000);
    return () => clearTimeout(minuteur);
  }, [toast, fermerToast]);

  return (
    <div className="zone-toast" aria-live="polite">
      {toast && (
        <div className={`toast toast-${toast.ton}`}>
          <span>{toast.texte}</span>
          <button className="toast-fermer" onClick={fermerToast} aria-label="Fermer le message">
            ×
          </button>
        </div>
      )}
    </div>
  );
}
