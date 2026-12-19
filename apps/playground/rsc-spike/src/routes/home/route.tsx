import { Suspense } from 'react';
import { getLikes } from './actions';
import { Counter } from './counter';
import { evaluatedAt, nextVisit, slowValue } from './data';

async function Slow() {
  const value = await slowValue(800);
  return <p id="slow">Contenu streamé : {value}</p>;
}

// Async server component: reads "data" directly, no loader.
export default async function Home() {
  const visit = nextVisit();
  return (
    <main>
      {/* React 19 hoists <title> into <head>: metadata without a meta export. */}
      <title>Accueil RSC</title>
      <h1 className="css-check">Accueil (composant serveur)</h1>
      <p id="visit">
        Visite n°{visit}, module évalué à {evaluatedAt}
      </p>
      <p id="server-likes">Likes (rendu serveur) : {await getLikes()}</p>
      <p id="runtime">typeof window côté rendu : {typeof window}</p>
      <Counter initial={visit} initialLikes={await getLikes()} />
      <Suspense fallback={<p id="fallback">Chargement…</p>}>
        <Slow />
      </Suspense>
    </main>
  );
}
