// =====================================================================
//  Page de démonstration sur la base de Neptune (projet national) : le résultat affiché
//  est l'indice de pollution des spots, calculé sur les tables spots et surf_sessions.
//  Le module Data Detective s'y branche avec : useDetective, BoutonConfiance
//  (dans Classement), PanneauDetective, OutilsDemo et ToastDetective.
// =====================================================================
import { useCallback, useEffect, useState } from 'react';
import Entete from './components/Entete.jsx';
import Classement from './components/Classement.jsx';
import Carte from './components/Carte.jsx';
import { useDetective } from './detective/useDetective.js';
import PanneauDetective from './detective/PanneauDetective.jsx';
import OutilsDemo from './detective/OutilsDemo.jsx';
import ToastDetective from './detective/ToastDetective.jsx';

export default function App() {
  const [classement, setClassement] = useState(null);
  const [erreur, setErreur] = useState('');
  const [spots, setSpots] = useState([]);
  // Spot survolé, partagé par la liste et la carte
  const [survol, setSurvol] = useState(null);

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

  // Coordonnées des spots pour la carte (si elles manquent, la page marche sans carte)
  useEffect(() => {
    fetch('/api/spots')
      .then((rep) => (rep.ok ? rep.json() : { spots: [] }))
      .then((data) => setSpots(data.spots))
      .catch(() => setSpots([]));
  }, []);

  // Module Data Detective : quand une décision ou une démo modifie les données, l'app se recharge
  const detective = useDetective({ onDonneesModifiees: chargerClassement });
  const messageErreur = erreur || detective.erreur;

  return (
    <>
      <Entete outils={<OutilsDemo detective={detective} spots={classement?.map((l) => l.spot) ?? []} />} />

      <main className="contenu">
        {messageErreur && (
          <p className="bandeau bandeau-erreur" role="alert">
            <strong>Problème :</strong> {messageErreur}. Vérifiez que le serveur Express (port 3001) et PostgreSQL sont
            démarrés.
          </p>
        )}

        {classement ? (
          // Panneau fermé : la carte à côté de la liste. Panneau ouvert : la carte sous la liste.
          <div className={detective.ouvert ? 'grille' : 'grille grille-resultat'}>
            <div className={detective.ouvert ? 'colonne-resultat' : 'colonne-resultat cote-a-cote'}>
              <Classement classement={classement} detective={detective} survol={survol} setSurvol={setSurvol} />
              {spots.length > 0 && (
                <Carte classement={classement} spots={spots} detective={detective} survol={survol} setSurvol={setSurvol} />
              )}
            </div>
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
