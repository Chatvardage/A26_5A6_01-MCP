export class ErreurApi extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly reessayerApres?: string,
  ) {
    super(message);
    this.name = 'ErreurApi';
  }
}

export class ErreurSession extends Error {
  constructor(
    message = 'Aucune session Chatvardage : connecte l’assistant dans l’application (Profil › Assistant IA) ou lance « chatvardage-mcp login ».',
  ) {
    super(message);
    this.name = 'ErreurSession';
  }
}

export class ErreurResolution extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ErreurResolution';
  }
}

const MESSAGES_PAR_STATUT: Record<number, string> = {
  400: 'Requête invalide.',
  401: 'Session expirée.',
  403: 'Action refusée par Chatvardage.',
  404: 'Élément introuvable.',
  409: 'Conflit avec l’état actuel.',
};

export function messageDepuisCorps(corps: unknown): string | null {
  if (typeof corps !== 'object' || corps === null) return null;
  const { message, erreur } = corps as { message?: unknown; erreur?: unknown };
  const brut = message ?? erreur;
  if (typeof brut === 'string' && brut.trim()) return brut;
  if (
    Array.isArray(brut) &&
    brut.length > 0 &&
    brut.every((ligne) => typeof ligne === 'string')
  ) {
    return brut.join(' ; ');
  }
  return null;
}

export function messageHttp(status: number, corps: unknown): string {
  if (status >= 500) {
    return 'Chatvardage a rencontré une erreur. Réessaie plus tard.';
  }
  if (status === 429) {
    return 'Trop de requêtes vers Chatvardage : attends avant de réessayer.';
  }
  return (
    messageDepuisCorps(corps) ??
    MESSAGES_PAR_STATUT[status] ??
    `Requête refusée (HTTP ${status}).`
  );
}

export function messageErreur(erreur: unknown): string {
  if (erreur instanceof ErreurApi) {
    return erreur.reessayerApres
      ? `${erreur.message} (réessayer dans ${erreur.reessayerApres} s)`
      : erreur.message;
  }
  if (erreur instanceof ErreurSession || erreur instanceof ErreurResolution) {
    return erreur.message;
  }
  return 'Erreur inattendue du serveur MCP.';
}
