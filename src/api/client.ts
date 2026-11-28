import { Authentificateur } from './authentificateur';
import { ErreurApi } from './erreurs';
import { Fetch, RequeteHttp, requeteHttp } from './http';

export class ClientApi {
  constructor(
    private readonly apiUrl: string,
    private readonly auth: Authentificateur,
    private readonly fetchFn: Fetch = fetch,
  ) {}

  async requete<T>(
    methode: RequeteHttp['methode'],
    chemin: string,
    corps?: unknown,
  ): Promise<T> {
    const essayer = (jeton: string) =>
      requeteHttp<T>(this.fetchFn, this.apiUrl, {
        methode,
        chemin,
        corps,
        jeton,
      });
    try {
      return await essayer(await this.auth.jetonActuel());
    } catch (erreur) {
      if (erreur instanceof ErreurApi && erreur.status === 401) {
        return essayer(await this.auth.renouveler());
      }
      throw erreur;
    }
  }
}
