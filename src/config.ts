import { homedir } from 'node:os';
import { join } from 'node:path';

export type Configuration = {
  apiUrl: string;
  dossierSession: string;
};

const URL_PAR_DEFAUT = 'http://localhost:3000';
const MESSAGE_URL_INVALIDE =
  'CHATVARDAGE_API_URL doit être une origine http(s), sans chemin ni identifiants.';

function origineValide(brute: string): string {
  let url: URL;
  try {
    url = new URL(brute);
  } catch {
    throw new Error(MESSAGE_URL_INVALIDE);
  }
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  ) {
    throw new Error(MESSAGE_URL_INVALIDE);
  }
  return url.origin;
}

export function lireConfiguration(
  env: NodeJS.ProcessEnv = process.env,
  maison: string = homedir(),
): Configuration {
  return {
    apiUrl: origineValide(env.CHATVARDAGE_API_URL?.trim() || URL_PAR_DEFAUT),
    dossierSession:
      env.CHATVARDAGE_MCP_SESSION_DIR?.trim() ||
      join(maison, '.config', 'chatvardage-mcp'),
  };
}
