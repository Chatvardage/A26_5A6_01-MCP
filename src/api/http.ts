import { ErreurApi, messageHttp } from './erreurs';

export type Fetch = typeof fetch;

export type RequeteHttp = {
  methode: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  chemin: string;
  corps?: unknown;
  jeton?: string;
};

export const DELAI_REQUETE_MS = 10_000;

function lireJson(texte: string): unknown {
  if (!texte) return null;
  try {
    return JSON.parse(texte);
  } catch {
    return null;
  }
}

export async function requeteHttp<T>(
  fetchFn: Fetch,
  apiUrl: string,
  requete: RequeteHttp,
): Promise<T> {
  const avecCorps = requete.corps !== undefined;
  let reponse: Response;
  try {
    reponse = await fetchFn(`${apiUrl}${requete.chemin}`, {
      method: requete.methode,
      headers: {
        Accept: 'application/json',
        'X-Client': 'mcp',
        ...(avecCorps ? { 'Content-Type': 'application/json' } : {}),
        ...(requete.jeton ? { Authorization: `Bearer ${requete.jeton}` } : {}),
      },
      body: avecCorps ? JSON.stringify(requete.corps) : undefined,
      signal: AbortSignal.timeout(DELAI_REQUETE_MS),
    });
  } catch {
    throw new ErreurApi(0, 'Chatvardage est injoignable pour le moment.');
  }
  const corps = lireJson(await reponse.text());
  if (!reponse.ok) {
    throw new ErreurApi(
      reponse.status,
      messageHttp(reponse.status, corps),
      reponse.headers.get('retry-after') ?? undefined,
    );
  }
  return corps as T;
}
