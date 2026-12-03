// En-tête de l'application. `outils` reçoit les outils de démo du module Data Detective.
export default function Entete({ outils }) {
  return (
    <header className="entete">
      <div className="entete-contenu">
        <div className="marque">
          <svg className="marque-logo" viewBox="0 0 32 32" aria-hidden="true">
            <rect width="32" height="32" rx="9" />
            <path d="M5 13c3.5 0 3.5-3 7-3s3.5 3 7 3 3.5-3 7-3" />
            <path d="M5 19c3.5 0 3.5-3 7-3s3.5 3 7 3 3.5-3 7-3" />
            <path d="M5 25c3.5 0 3.5-3 7-3s3.5 3 7 3 3.5-3 7-3" opacity=".55" />
          </svg>
          <div>
            <p className="marque-nom">Observatoire des mers</p>
            <p className="marque-sous">Pollution marine · classement des mers</p>
          </div>
        </div>
        {outils}
      </div>
    </header>
  );
}
