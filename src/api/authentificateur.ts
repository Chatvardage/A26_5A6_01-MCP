import { ErreurApi, ErreurSession } from './erreurs';
import { Fetch, requeteHttp } from './http';
import { SessionFichier } from './session';

const SESSION_FERMEE =
  'Session Chatvardage fermée : l’usager s’est déconnecté. Reconnecte l’assistant dans l’application (Profil › Assistant IA) ou relance « chatvardage-mcp login ».';

type ReponseSession = {
  jeton: string;
  refresh_token: string;
  utilisateur: { id: string; pseudo: string };
};

export class Authentificateur {
  private jeton: string | null = null;
  private renouvellement: Promise<string> | null = null;

  constructor(
    private readonly apiUrl: string,
    private readonly session: SessionFichier,
    private readonly fetchFn: Fetch = fetch,
  ) {}

  async connecter(
    identifiant: string,
    motDePasse: string,
  ): Promise<{ id: string; pseudo: string }> {
    const reponse = await this.poster('/api/auth/login', {
      identifiant,
      mot_de_passe: motDePasse,
    });
    await this.enregistrer(reponse);
    return reponse.utilisateur;
  }

  async jetonActuel(): Promise<string> {
    if (this.jeton === null) return this.renouveler();
    if (await this.session.lire()) return this.jeton;
    this.jeton = null;
    throw new ErreurSession(SESSION_FERMEE);
  }

  renouveler(): Promise<string> {
    this.renouvellement ??= this.faireRenouveler().finally(() => {
      this.renouvellement = null;
    });
    return this.renouvellement;
  }

  async deconnecter(): Promise<boolean> {
    const refreshToken = await this.session.lire();
    await this.session.effacer();
    this.jeton = null;
    if (refreshToken) {
      const enAttente = await this.session.lireRevocations();
      await this.session.ecrireRevocations([...enAttente, refreshToken]);
    }
    return (await this.revoquerEnAttente()) === 0;
  }

  async revoquerEnAttente(): Promise<number> {
    const restants: string[] = [];
    for (const jeton of await this.session.lireRevocations()) {
      try {
        await this.poster('/api/auth/logout', { refresh_token: jeton });
      } catch (erreur) {
        const definitif =
          erreur instanceof ErreurApi &&
          erreur.status >= 400 &&
          erreur.status < 500 &&
          erreur.status !== 429;
        if (!definitif) restants.push(jeton);
      }
    }
    await this.session.ecrireRevocations(restants);
    return restants.length;
  }

  private async faireRenouveler(): Promise<string> {
    this.jeton = null;
    const refreshToken = await this.session.lire();
    if (!refreshToken) throw new ErreurSession();
    let reponse: ReponseSession;
    try {
      reponse = await this.poster('/api/auth/refresh', {
        refresh_token: refreshToken,
      });
    } catch (erreur) {
      if (
        erreur instanceof ErreurApi &&
        (erreur.status === 401 || erreur.status === 403)
      ) {
        await this.session.effacer();
        throw new ErreurSession(
          'Session Chatvardage expirée ou révoquée : reconnecte l’assistant dans l’application (Profil › Assistant IA) ou relance « chatvardage-mcp login ».',
        );
      }
      throw erreur;
    }
    if ((await this.session.lire()) !== refreshToken) {
      const enAttente = await this.session.lireRevocations();
      await this.session.ecrireRevocations([
        ...enAttente,
        reponse.refresh_token,
      ]);
      await this.revoquerEnAttente();
      throw new ErreurSession(SESSION_FERMEE);
    }
    await this.enregistrer(reponse);
    return reponse.jeton;
  }

  private async enregistrer(reponse: ReponseSession): Promise<void> {
    await this.session.ecrire(reponse.refresh_token);
    this.jeton = reponse.jeton;
  }

  private poster(chemin: string, corps: unknown): Promise<ReponseSession> {
    return requeteHttp<ReponseSession>(this.fetchFn, this.apiUrl, {
      methode: 'POST',
      chemin,
      corps,
    });
  }
}
