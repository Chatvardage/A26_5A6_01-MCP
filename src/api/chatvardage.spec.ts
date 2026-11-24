import { Chatvardage } from './chatvardage';
import { ClientApi } from './client';

describe('Chatvardage', () => {
  const requete = jest.fn();
  const api = new Chatvardage({ requete } as unknown as ClientApi);
  beforeEach(() => requete.mockReset().mockResolvedValue({ membres: ['m'] }));

  it('appelle les routes du Gateway avec des segments encodés', async () => {
    await api.serveurs();
    await api.serveur('s/1');
    await api.membres('s/1');
    await api.membres('s', 100);
    await api.membresParmi('s', ['a', 'b/c']);
    await api.pseudos(['u1', 'u2']);
    await api.rechercherUtilisateurs('é va');
    await api.creerRole('s', { nom: 'VIP' });
    await api.modifierRole('s', 'r/1', { couleur: null });
    await api.supprimerRole('s', 'r/1');
    await api.ordonnerRoles('s', ['a', 'b']);
    await api.attribuerRole('s', 'u/1', 'r', true);
    await api.attribuerRole('s', 'u', 'r', false);
    await api.definirSurcharge('c/1', 'role', 'r', 1, 2);
    await api.supprimerSurcharge('c', 'membre', 'u/1');
    expect(requete.mock.calls).toEqual([
      ['GET', '/api/servers'],
      ['GET', '/api/servers/s%2F1'],
      ['GET', '/api/servers/s%2F1/members?decalage=0&limite=100'],
      ['GET', '/api/servers/s/members?decalage=100&limite=100'],
      ['GET', '/api/servers/s/members?ids=a,b%2Fc'],
      ['GET', '/api/users/lookup?ids=u1,u2'],
      ['GET', '/api/users/search?q=%C3%A9%20va&limit=50'],
      ['POST', '/api/servers/s/roles', { nom: 'VIP' }],
      ['PATCH', '/api/servers/s/roles/r%2F1', { couleur: null }],
      ['DELETE', '/api/servers/s/roles/r%2F1'],
      ['PUT', '/api/servers/s/roles/ordre', { ids: ['a', 'b'] }],
      ['PUT', '/api/servers/s/members/u%2F1/roles/r'],
      ['DELETE', '/api/servers/s/members/u/roles/r'],
      [
        'PUT',
        '/api/channels/c%2F1/surcharges/role/r',
        { autoriser: 1, refuser: 2 },
      ],
      ['DELETE', '/api/channels/c/surcharges/membre/u%2F1'],
    ]);
  });

  it('listes vides : aucun appel', async () => {
    await expect(api.membresParmi('s', [])).resolves.toEqual([]);
    await expect(api.pseudos([])).resolves.toEqual([]);
    expect(requete).not.toHaveBeenCalled();
  });

  it('membresParmi renvoie les membres de la page', async () => {
    await expect(api.membresParmi('s', ['a'])).resolves.toEqual(['m']);
  });
});
