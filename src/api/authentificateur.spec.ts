import { reponse } from '../test-utils/fixtures';
import { Authentificateur } from './authentificateur';
import { ErreurApi, ErreurSession } from './erreurs';
import { SessionFichier } from './session';

const JETON = 'b'.repeat(64);
const NOUVEAU = 'c'.repeat(64);
const session = (refresh: string | null = JETON) => ({
  lire: jest.fn().mockResolvedValue(refresh),
  ecrire: jest.fn().mockResolvedValue(undefined),
  effacer: jest.fn().mockResolvedValue(undefined),
});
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

  it('deconnecter : révoque côté serveur puis efface, même si la révocation échoue', async () => {
    const s = session();
    const fetchFn = jest.fn().mockRejectedValue(new Error('réseau'));
    await creer(s, fetchFn).deconnecter();
    expect(fetchFn.mock.calls[0][0]).toBe('http://api/api/auth/logout');
    expect(s.effacer).toHaveBeenCalled();

    const vide = session(null);
    const sansAppel = jest.fn();
    await creer(vide, sansAppel).deconnecter();
    expect(sansAppel).not.toHaveBeenCalled();
    expect(vide.effacer).toHaveBeenCalled();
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
