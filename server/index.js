// Démarrage en local : l'application (app.js) écoute sur le port 3001.
// Sur Vercel, c'est api/index.js (à la racine du dépôt) qui sert la même application.
import app from './app.js';

const PORT = Number(process.env.PORT ?? 3001);
app.listen(PORT, () => console.log(`API prête sur http://localhost:${PORT}`));
