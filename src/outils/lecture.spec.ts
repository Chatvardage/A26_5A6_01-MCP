import {
  apiSimulee,
  json,
  ouvrirSession,
  serveur,
  Session,
  texte,
} from '../test-utils/fixtures';
import { ErreurApi, ErreurSession } from '../api/erreurs';

describe('outils de lecture', () => {
  let api: ReturnType<typeof apiSimulee>;
  let session: Session;
  beforeEach(async () => {
    api = apiSimulee();
    session = await ouvrirSession(api);
  });
  afterEach(() => session.fermer());

  it('list_servers : permissions en noms', async () => {
    expect(json(await session.appeler('list_servers'))).toEqual([
      {
        id: 'srv',
        nom: 'Projet',
        parDefaut: false,
        monRole: 'moderateur',
        mesPermissions: ['VOIR_SALON', 'ECRIRE', 'GERER_ROLES'],
        nombreMembres: 3,
      },
    ]);
  });

  it('get_server_roles : du plus haut au plus bas, couleurs en hexadécimal', async () => {
    const r = json(
      await session.appeler('get_server_roles', { serveur: 'Projet' }),
    );
    expect(r.serveur).toBe('Projet');
    expect(r.roles.map((x: { nom: string }) => x.nom)).toEqual([
      'Modérateur',
      'Gestion',
      'VIP',
      '@everyone',
    ]);
    expect(r.roles[2]).toEqual({
      id: 'r-vip',
      nom: 'VIP',
      couleur: '#f1c40f',
      position: 1,
      permissions: [],
      gerable: true,
    });
    expect(r.roles[0].couleur).toBeNull();
  });

  it('get_my_permissions : serveur, et salon si demandé', async () => {
    expect(
      json(await session.appeler('get_my_permissions', { serveur: 'srv' })),
    ).toEqual({
      serveur: 'Projet',
      affichage: 'moderateur',
      roles: ['Gestion'],
      permissions: ['VOIR_SALON', 'ECRIRE', 'GERER_ROLES'],
    });
    expect(
      json(
        await session.appeler('get_my_permissions', {
          serveur: 'srv',
          salon: '#vip',
        }),
      ).salon,
    ).toEqual({ nom: 'vip', permissions: ['VOIR_SALON'] });
  });

  it('list_members : pseudos et noms de rôles, page suivante', async () => {
    api.membres.mockResolvedValue({
      membres: [
        {
          utilisateurId: 'u1',
          role: 'moderateur',
          roles: ['r-modo', 'r-inconnu'],
        },
        { utilisateurId: 'u2', role: 'membre', roles: [] },
      ],
      total: 150,
      suivant: 100,
    });
    api.pseudos.mockResolvedValue([{ id: 'u1', pseudo: 'bob' }]);
    expect(
      json(
        await session.appeler('list_members', { serveur: 'srv', decalage: 0 }),
      ),
    ).toEqual({
      total: 150,
      suivant: 100,
      membres: [
        {
          id: 'u1',
          pseudo: 'bob',
          affichage: 'moderateur',
          roles: ['Modérateur', 'r-inconnu'],
        },
        { id: 'u2', pseudo: null, affichage: 'membre', roles: [] },
      ],
    });
    await session.appeler('list_members', { serveur: 'srv' });
    expect(api.membres).toHaveBeenLastCalledWith('srv', 0);
  });

  it('les erreurs deviennent des résultats isError lisibles', async () => {
    api.serveurs.mockRejectedValueOnce(new ErreurSession());
    const r = await session.appeler('list_servers');
    expect(r.isError).toBe(true);
    expect(texte(r)).toContain('chatvardage-mcp login');

    api.serveurs.mockRejectedValueOnce(new ErreurApi(403, 'Refusé'));
    expect(
      texte(await session.appeler('get_server_roles', { serveur: 'x' })),
    ).toBe('Refusé');
  });

  it('valide les entrées avec zod', async () => {
    const r = await session.appeler('get_server_roles', { serveur: '' });
    expect(r.isError).toBe(true);
    expect(api.serveurs).not.toHaveBeenCalled();
  });

  it('serveur sans le rôle cherché : refus explicite', async () => {
    api.serveurs.mockResolvedValue([serveur({ salons: [] })]);
    const r = await session.appeler('get_my_permissions', {
      serveur: 'srv',
      salon: 'vip',
    });
    expect(texte(r)).toContain('introuvable');
  });
});
