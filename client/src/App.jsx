// =====================================================================
//  Page de l'application « Mers polluées » (représente l'app du sujet national).
//  Le module Data Detective s'y branche avec : useDetective, BoutonConfiance
//  (dans Classement), PanneauDetective, OutilsDemo et ToastDetective.
// =====================================================================
import { useCallback, useEffect, useState } from 'react';
import Entete from './components/Entete.jsx';
import Classement from './components/Classement.jsx';
import { useDetective } from './detective/useDetective.js';
import PanneauDetective from './detective/PanneauDetective.jsx';
import OutilsDemo from './detective/OutilsDemo.jsx';
import ToastDetective from './detective/ToastDetective.jsx';

export default function App() {
  const [classement, setClassement] = useState(null);
  const [erreur, setErreur] = useState('');

  // Le résultat de l'application (aucun contrôle ici)
  const chargerClassement = useCallback(async () => {
    try {
      const rep = await fetch('/api/classement');
      const data = await rep.json();
      if (!rep.ok) throw new Error(data.erreur ?? `Erreur ${rep.status}`);
      setClassement(data.classement);
      setErreur('');
    } catch (e) {
      setErreur(e.message);
    }
  }, []);

  useEffect(() => {
    chargerClassement();
  }, [chargerClassement]);

  // Module Data Detective : quand une décision ou une démo modifie les données, l'app se recharge
  const detective = useDetective({ onDonneesModifiees: chargerClassement });
  const messageErreur = erreur || detective.erreur;

  return (
    <>
      <Entete outils={<OutilsDemo detective={detective} mers={classement?.map((l) => l.mer) ?? []} />} />

      <main className="contenu">
        {messageErreur && (
          <p className="bandeau bandeau-erreur" role="alert">
            <strong>Problème :</strong> {messageErreur}. Vérifiez que le serveur Express (port 3001) et PostgreSQL sont
            démarrés.
          </p>
        )}

        {classement ? (
          <div className={detective.ouvert ? 'grille' : 'grille grille-seule'}>
            <Classement classement={classement} detective={detective} />
            {detective.ouvert && <PanneauDetective detective={detective} />}
          </div>
        ) : (
          !messageErreur && <p className="chargement">Chargement des données…</p>
        )}
      </main>

      <ToastDetective detective={detective} />
    </>
  );
}
