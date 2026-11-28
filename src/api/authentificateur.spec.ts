import { reponse } from '../test-utils/fixtures';
import { Authentificateur } from './authentificateur';
import { ErreurApi, ErreurSession } from './erreurs';
import { SessionFichier } from './session';

const JETON = 'b'.repeat(64);
const NOUVEAU = 'c'.repeat(64);
const session = (refresh: string | null = JETON) => {
  let revocations: string[] = [];
  return {
    lire: jest.fn().mockResolvedValue(refresh),
    ecrire: jest.fn().mockResolvedValue(undefined),
    effacer: jest.fn().mockResolvedValue(undefined),
    lireRevocations: jest.fn(async () => revocations),
    ecrireRevocations: jest.fn(async (jetons: string[]) => {
      revocations = jetons;
    }),
  };
};
const corpsSession = (jeton: string, refresh = NOUVEAU) => ({
  jeton,
  refresh_token: refresh,
  utilisateur: { id: 'u1', pseudo: 'alice' },
});
const creer = (s: ReturnType<typeof session>, fetchFn: jest.Mock) =>
  new Authentificateur('http://api', s as unknown as SessionFichier, fetchFn);

describe('Authentificateur', () => {
  it('connecter : envoie les identifiants et garde seulement le refresh token', async () => {
    const s = session(null);
    const fetchFn = jest
      .fn()
      .mockResolvedValue(reponse(200, corpsSession('jwt1')));
    const auth = creer(s, fetchFn);
    await expect(auth.connecter('alice', 'secret')).resolves.toEqual({
      id: 'u1',
      pseudo: 'alice',
    });
    expect(fetchFn.mock.calls[0][0]).toBe('http://api/api/auth/login');
    expect(JSON.parse(fetchFn.mock.calls[0][1].body)).toEqual({
      identifiant: 'alice',
      mot_de_passe: 'secret',
    });
    expect(s.ecrire).toHaveBeenCalledWith(NOUVEAU);
    s.lire.mockResolvedValue(NOUVEAU);
    await expect(auth.jetonActuel()).resolves.toBe('jwt1');
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('jetonActuel : refuse le jeton en mémoire si la session locale a été effacée', async () => {
    const s = session(null);
    const fetchFn = jest
      .fn()
      .mockResolvedValue(reponse(200, corpsSession('jwt1')));
    const auth = creer(s, fetchFn);
    await auth.connecter('alice', 'secret');
    await expect(auth.jetonActuel()).rejects.toThrow(
      'Session Chatvardage fermée',
    );
    expect(fetchFn).toHaveBeenCalledTimes(1);
    await expect(auth.jetonActuel()).rejects.toBeInstanceOf(ErreurSession);
  });

  it('jetonActuel : renouvelle une fois, même en appels simultanés', async () => {
    const s = session();
    const fetchFn = jest
      .fn()
      .mockResolvedValue(reponse(200, corpsSession('jwt2')));
    const auth = creer(s, fetchFn);
    await expect(
      Promise.all([auth.jetonActuel(), auth.jetonActuel()]),
    ).resolves.toEqual(['jwt2', 'jwt2']);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(fetchFn.mock.calls[0][0]).toBe('http://api/api/auth/refresh');
    expect(JSON.parse(fetchFn.mock.calls[0][1].body)).toEqual({
      refresh_token: JETON,
    });
    expect(s.ecrire).toHaveBeenCalledWith(NOUVEAU);
  });

  it('session effacée pendant le renouvellement : rien n’est réécrit, le nouveau jeton est révoqué', async () => {
    const s = session();
    s.lire.mockResolvedValueOnce(JETON).mockResolvedValue(null);
    const fetchFn = jest
      .fn()
      .mockResolvedValueOnce(reponse(200, corpsSession('jwt1')))
      .mockResolvedValueOnce(reponse(204));
    const auth = creer(s, fetchFn);
    await expect(auth.jetonActuel()).rejects.toThrow(
      'Session Chatvardage fermée',
    );
    expect(s.ecrire).not.toHaveBeenCalled();
    expect(fetchFn.mock.calls[1][0]).toBe('http://api/api/auth/logout');
    expect(JSON.parse(fetchFn.mock.calls[1][1].body)).toEqual({
      refresh_token: NOUVEAU,
    });
    expect(s.ecrireRevocations).toHaveBeenLastCalledWith([]);
  });

  it('sans session locale : ErreurSession', async () => {
    const auth = creer(session(null), jest.fn());
    await expect(auth.jetonActuel()).rejects.toBeInstanceOf(ErreurSession);
  });

  it.each([401, 403])(
    'refresh refusé (%i) : session effacée, nouvelle connexion demandée',
    async (status) => {
      const s = session();
      const auth = creer(s, jest.fn().mockResolvedValue(reponse(status, {})));
      await expect(auth.renouveler()).rejects.toThrow('relance');
      expect(s.effacer).toHaveBeenCalled();
    },
  );

  it('autre échec de refresh : propagé, session gardée', async () => {
    const s = session();
    const auth = creer(s, jest.fn().mockResolvedValue(reponse(503, {})));
    await expect(auth.renouveler()).rejects.toBeInstanceOf(ErreurApi);
    expect(s.effacer).not.toHaveBeenCalled();
  });

  it('deconnecter : efface d’abord la session, puis révoque côté serveur', async () => {
    const s = session();
    const fetchFn = jest.fn().mockResolvedValue(reponse(204));
    await expect(creer(s, fetchFn).deconnecter()).resolves.toBe(true);
    expect(fetchFn.mock.calls[0][0]).toBe('http://api/api/auth/logout');
    expect(JSON.parse(fetchFn.mock.calls[0][1].body)).toEqual({
      refresh_token: JETON,
    });
    expect(s.effacer).toHaveBeenCalled();
    expect(s.ecrireRevocations).toHaveBeenLastCalledWith([]);

    const vide = session(null);
    const sansAppel = jest.fn();
    await expect(creer(vide, sansAppel).deconnecter()).resolves.toBe(true);
    expect(sansAppel).not.toHaveBeenCalled();
    expect(vide.effacer).toHaveBeenCalled();
  });

  it('deconnecter hors réseau : la révocation reste en attente et sera réessayée', async () => {
    const s = session();
    const fetchFn = jest.fn().mockRejectedValue(new Error('réseau'));
    const auth = creer(s, fetchFn);
    await expect(auth.deconnecter()).resolves.toBe(false);
    expect(s.effacer).toHaveBeenCalled();
    expect(s.ecrireRevocations).toHaveBeenLastCalledWith([JETON]);
    fetchFn.mockResolvedValueOnce(reponse(503, {}));
    await expect(auth.revoquerEnAttente()).resolves.toBe(1);
    fetchFn.mockResolvedValueOnce(reponse(429, {}));
    await expect(auth.revoquerEnAttente()).resolves.toBe(1);
    fetchFn.mockResolvedValueOnce(reponse(401, {}));
    await expect(auth.revoquerEnAttente()).resolves.toBe(0);
    expect(s.ecrireRevocations).toHaveBeenLastCalledWith([]);
  });

  it('utilise fetch global par défaut', () => {
    expect(
      new Authentificateur(
        'http://api',
        session() as unknown as SessionFichier,
      ),
    ).toBeInstanceOf(Authentificateur);
  });
});
