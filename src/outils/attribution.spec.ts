import {
  apiSimulee,
  json,
  ouvrirSession,
  role,
  serveur,
  Session,
  texte,
} from '../test-utils/fixtures';

describe('assign_role / remove_role', () => {
  let api: ReturnType<typeof apiSimulee>;
  let session: Session;
  beforeEach(async () => {
    api = apiSimulee();
    api.rechercherUtilisateurs.mockResolvedValue([{ id: 'u1', pseudo: 'bob' }]);
    api.membresParmi.mockResolvedValue([{ utilisateurId: 'u1' }]);
    session = await ouvrirSession(api);
  });
  afterEach(() => session.fermer());

  it('donne un rôle et renvoie les rôles du membre par nom', async () => {
    api.attribuerRole.mockResolvedValue({
      utilisateurId: 'u1',
      role: 'membre',
      roles: ['r-vip', 'r-x'],
    });
    const r = await session.appeler('assign_role', {
      serveur: 'srv',
      membre: 'bob',
      role: 'VIP',
    });
    expect(api.attribuerRole).toHaveBeenCalledWith('srv', 'u1', 'r-vip', true);
    expect(json(r)).toEqual({ membre: 'bob', roles: ['VIP', 'r-x'] });
  });

  it('retire un rôle', async () => {
    api.attribuerRole.mockResolvedValue({
      utilisateurId: 'u1',
      role: 'membre',
      roles: [],
    });
    await session.appeler('remove_role', {
      serveur: 'srv',
      membre: 'bob',
      role: 'VIP',
    });
    expect(api.attribuerRole).toHaveBeenCalledWith('srv', 'u1', 'r-vip', false);
  });

  it('@everyone et rôle non gérable refusés', async () => {
    expect(
      texte(
        await session.appeler('assign_role', {
          serveur: 'srv',
          membre: 'bob',
          role: '@everyone',
        }),
      ),
    ).toContain('déjà @everyone');
    expect(
      texte(
        await session.appeler('remove_role', {
          serveur: 'srv',
          membre: 'bob',
          role: 'Modérateur',
        }),
      ),
    ).toContain('au-dessus');
    expect(api.attribuerRole).not.toHaveBeenCalled();
  });

  it('rôle sensible : confirmation avant de le donner', async () => {
    api.serveurs.mockResolvedValue([
      serveur({
        roles: [
          role({ id: 'r-admin', nom: 'Admin', permissions: 512 }),
          role({ id: 'srv', parDefaut: true }),
        ],
      }),
    ]);
    const r = await session.appeler('assign_role', {
      serveur: 'srv',
      membre: 'bob',
      role: 'Admin',
    });
    expect(texte(r)).toContain('Donner « Admin » (ADMINISTRATEUR) à bob');
    expect(api.attribuerRole).not.toHaveBeenCalled();
    api.attribuerRole.mockResolvedValue({
      utilisateurId: 'u1',
      role: 'moderateur',
      roles: ['r-admin'],
    });
    await session.appeler('assign_role', {
      serveur: 'srv',
      membre: 'bob',
      role: 'Admin',
      confirm: true,
    });
    expect(api.attribuerRole).toHaveBeenCalled();
  });

  it('remove_role n’expose pas confirm', async () => {
    const { tools } = await session.client.listTools();
    const retirer = tools.find((t) => t.name === 'remove_role')!;
    expect(retirer.inputSchema.properties).not.toHaveProperty('confirm');
  });
});
