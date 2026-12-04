// En-tête de l'application. `outils` reçoit les outils de démo du module Data Detective.
export default function Entete({ outils }) {
  return (
    <header className="entete">
      <div className="entete-contenu">
        {outils}
      </div>
    </header>
  );
}
