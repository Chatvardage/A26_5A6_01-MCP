import { reponse } from '../test-utils/fixtures';
import { Authentificateur } from './authentificateur';
import { ClientApi } from './client';

const auth = () => ({
  jetonActuel: jest.fn().mockResolvedValue('ancien'),
  renouveler: jest.fn().mockResolvedValue('nouveau'),
});
const creer = (a: ReturnType<typeof auth>, fetchFn: jest.Mock) =>
  new ClientApi('http://api', a as unknown as Authentificateur, fetchFn);

describe('ClientApi', () => {
  it('ajoute le jeton actuel', async () => {
    const a = auth();
    const fetchFn = jest.fn().mockResolvedValue(reponse(200, [1]));
    await expect(
      creer(a, fetchFn).requete('GET', '/api/servers'),
    ).resolves.toEqual([1]);
    expect(fetchFn.mock.calls[0][1].headers.Authorization).toBe(
      'Bearer ancien',
    );
    expect(a.renouveler).not.toHaveBeenCalled();
  });

  it('401 : renouvelle une seule fois et rejoue', async () => {
    const a = auth();
    const fetchFn = jest
      .fn()
      .mockResolvedValueOnce(reponse(401, {}))
      .mockResolvedValueOnce(reponse(200, { ok: 1 }));
    await expect(
      creer(a, fetchFn).requete('POST', '/x', { a: 1 }),
    ).resolves.toEqual({ ok: 1 });
    expect(fetchFn.mock.calls[1][1].headers.Authorization).toBe(
      'Bearer nouveau',
    );
    expect(fetchFn.mock.calls[1][1].body).toBe('{"a":1}');
  });

  it('autre erreur : propagée sans renouvellement', async () => {
    const a = auth();
    const fetchFn = jest
      .fn()
      .mockResolvedValue(reponse(403, { message: 'Non' }));
    await expect(creer(a, fetchFn).requete('GET', '/x')).rejects.toThrow('Non');
    expect(a.renouveler).not.toHaveBeenCalled();
  });

  it('utilise fetch global par défaut', () => {
    expect(
      new ClientApi('http://api', auth() as unknown as Authentificateur),
    ).toBeInstanceOf(ClientApi);
  });
});
