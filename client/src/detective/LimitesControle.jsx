// « Limites du contrôle » : ce que les règles ne peuvent pas voir.
// Replié par défaut ; <details>/<summary> est accessible au clavier (Entrée / Espace).
export default function LimitesControle({ limites }) {
  return (
    <details className="limites">
      <summary>Limites du contrôle</summary>
      <ul>
        {limites.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    </details>
  );
}
