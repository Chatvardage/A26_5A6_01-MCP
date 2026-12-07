import { reponse } from '../test-utils/fixtures';
import { ErreurApi } from './erreurs';
import { requeteHttp } from './http';

describe('requeteHttp', () => {
  it('envoie Bearer, X-Client et le corps JSON', async () => {
    const fetchFn = jest.fn().mockResolvedValue(reponse(200, { ok: true }));
    await expect(
      requeteHttp(fetchFn, 'http://api', {
        methode: 'POST',
        chemin: '/api/x',
        corps: { a: 1 },
        jeton: 'jwt',
      }),
    ).resolves.toEqual({ ok: true });
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe('http://api/api/x');
    expect(init).toMatchObject({
      method: 'POST',
      body: '{"a":1}',
      headers: {
        Accept: 'application/json',
        'X-Client': 'mcp',
        'Content-Type': 'application/json',
        Authorization: 'Bearer jwt',
      },
    });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('sans corps ni jeton : ni Content-Type ni Authorization ; 204 → null', async () => {
    const fetchFn = jest.fn().mockResolvedValue(reponse(204));
    await expect(
      requeteHttp(fetchFn, 'http://api', { methode: 'DELETE', chemin: '/x' }),
    ).resolves.toBeNull();
    const init = fetchFn.mock.calls[0][1];
    expect(init.headers).not.toHaveProperty('Content-Type');
    expect(init.headers).not.toHaveProperty('Authorization');
    expect(init.body).toBeUndefined();
  });

  it('erreur HTTP : statut, message lisible et Retry-After', async () => {
    const fetchFn = jest
      .fn()
      .mockResolvedValue(reponse(429, 'pas du json', { 'Retry-After': '12' }));
    const erreur = await requeteHttp(fetchFn, 'http://api', {
      methode: 'GET',
      chemin: '/x',
    }).catch((e: unknown) => e);
    expect(erreur).toBeInstanceOf(ErreurApi);
    expect(erreur).toMatchObject({ status: 429, reessayerApres: '12' });
  });

  it('erreur sans Retry-After', async () => {
    const fetchFn = jest
      .fn()
      .mockResolvedValue(reponse(403, { message: 'Refusé' }));
    await expect(
      requeteHttp(fetchFn, 'http://api', { methode: 'GET', chemin: '/x' }),
    ).rejects.toMatchObject({
      status: 403,
      message: 'Refusé',
      reessayerApres: undefined,
    });
  });

  it('panne réseau : message générique, sans adresse', async () => {
    const fetchFn = jest
      .fn()
      .mockRejectedValue(new Error('ECONNREFUSED 10.0.0.1'));
    await expect(
      requeteHttp(fetchFn, 'http://api', { methode: 'GET', chemin: '/x' }),
    ).rejects.toMatchObject({
      status: 0,
      message: 'Chatvardage est injoignable pour le moment.',
    });
  });
});
