import 'server-only';

// Module-level state in the rsc graph: stands for a database. Also
// used to see whether the module is evaluated once or several times.
let visits = 0;
export const evaluatedAt = new Date().toISOString();

export function nextVisit() {
  visits += 1;
  return visits;
}

export async function slowValue(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
  return `résolu après ${ms} ms`;
}
