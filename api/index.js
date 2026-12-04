// Point d'entrée Vercel : toutes les routes /api/* arrivent ici (voir vercel.json)
// et sont servies par la même application Express qu'en local (server/app.js).
// Si l'application ne peut pas démarrer (variable manquante, adresse de base invalide…), la raison est
// renvoyée en JSON au lieu d'une page d'erreur muette ; les adresses postgresql://… sont masquées.
let app;
let erreurDemarrage;
try {
  ({ default: app } = await import('../server/app.js'));
} catch (e) {
  erreurDemarrage = String(e?.message ?? e).replace(/postgres(ql)?:\/\/\S+/g, '<adresse masquée>');
  console.error('Démarrage impossible :', erreurDemarrage);
}

export default function handler(req, res) {
  if (app) return app(req, res);
  res.statusCode = 500;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify({ erreur: `Démarrage impossible : ${erreurDemarrage}` }));
}
