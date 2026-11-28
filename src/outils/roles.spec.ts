import {
  apiSimulee,
  json,
  ouvrirSession,
  role,
  serveur,
  Session,
  texte,
} from '../test-utils/fixtures';

describe('outils de gestion des rôles', () => {
  let api: ReturnType<typeof apiSimulee>;
  let session: Session;
  beforeEach(async () => {
    api = apiSimulee();
    session = await ouvrirSession(api);
  });
  afterEach(() => session.fermer());

  describe('create_role', () => {
    it('crée avec couleur et permissions non sensibles, sans confirmation', async () => {
      api.creerRole.mockResolvedValue(
        role({ id: 'neuf', nom: 'Aide', permissions: 16 }),
      );
      const r = await session.appeler('create_role', {
        serveur: 'Projet',
        nom: 'Aide',
        couleur: '#3498DB',
        permissions: ['EXPULSER'],
      });
      expect(api.creerRole).toHaveBeenCalledWith('srv', {
        nom: 'Aide',
        couleur: 0x3498db,
        permissions: 16,
      });
      expect(json(r).cree).toMatchObject({
        nom: 'Aide',
        permissions: ['EXPULSER'],
      });
    });

    it('sans permissions ni couleur', async () => {
      api.creerRole.mockResolvedValue(role());
      await session.appeler('create_role', { serveur: 'srv', nom: 'VIP' });
      expect(api.creerRole).toHaveBeenCalledWith('srv', {
        nom: 'VIP',
        couleur: undefined,
        permissions: 0,
      });
      await session.appeler('create_role', {
        serveur: 'srv',
        nom: 'Sans',
        couleur: null,
      });
      expect(api.creerRole).toHaveBeenLastCalledWith('srv', {
        nom: 'Sans',
        couleur: null,
        permissions: 0,
      });
    });

    it('permission sensible : confirmation requise, puis acceptée avec confirm', async () => {
      const r = await session.appeler('create_role', {
        serveur: 'srv',
        nom: 'Chef',
        permissions: ['ADMINISTRATEUR'],
      });
      expect(r.isError).toBe(true);
      expect(texte(r)).toContain('confirm: true');
      expect(api.creerRole).not.toHaveBeenCalled();

      api.creerRole.mockResolvedValue(role({ permissions: 512 }));
      await session.appeler('create_role', {
        serveur: 'srv',
        nom: 'Chef',
        permissions: ['ADMINISTRATEUR'],
        confirm: true,
      });
      expect(api.creerRole).toHaveBeenCalled();
    });

    it('couleur invalide refusée', async () => {
      const r = await session.appeler('create_role', {
        serveur: 'srv',
        nom: 'X',
        couleur: 'rouge',
      });
      expect(r.isError).toBe(true);
    });
  });

  describe('update_role', () => {
    it('modifie seulement les champs donnés', async () => {
      api.modifierRole.mockResolvedValue(role({ nom: 'Super VIP' }));
      await session.appeler('update_role', {
        serveur: 'srv',
        role: 'VIP',
        nom: 'Super VIP',
      });
      expect(api.modifierRole).toHaveBeenCalledWith('srv', 'r-vip', {
        nom: 'Super VIP',
      });
      await session.appeler('update_role', {
        serveur: 'srv',
        role: 'VIP',
        couleur: null,
        permissions: ['VOIR_SALON'],
      });
      expect(api.modifierRole).toHaveBeenLastCalledWith('srv', 'r-vip', {
        couleur: null,
        permissions: 1,
      });
    });

    it('sans modification : erreur', async () => {
      const r = await session.appeler('update_role', {
        serveur: 'srv',
        role: 'VIP',
      });
      expect(texte(r)).toBe('Aucune modification demandée.');
    });

    it('rôle non gérable : refusé sans appel à l’API', async () => {
      const r = await session.appeler('update_role', {
        serveur: 'srv',
        role: 'Modérateur',
        nom: 'x',
      });
      expect(texte(r)).toContain('au-dessus');
      expect(api.modifierRole).not.toHaveBeenCalled();
      api.serveurs.mockResolvedValue([
        serveur({
          roles: [role({ parDefaut: true, gerable: false, id: 'srv' })],
        }),
      ]);
      expect(
        texte(
          await session.appeler('update_role', {
            serveur: 'srv',
            role: '@everyone',
            couleur: null,
          }),
        ),
      ).toContain('« @everyone »');
    });

    it('ajout d’une permission sensible : confirmation', async () => {
      const r = await session.appeler('update_role', {
        serveur: 'srv',
        role: 'VIP',
        permissions: ['GERER_ROLES'],
      });
      expect(texte(r)).toContain('Ajouter GERER_ROLES');
      expect(api.modifierRole).not.toHaveBeenCalled();
      api.modifierRole.mockResolvedValue(role({ permissions: 128 }));
      await session.appeler('update_role', {
        serveur: 'srv',
        role: 'VIP',
        permissions: ['GERER_ROLES'],
        confirm: true,
      });
      expect(api.modifierRole).toHaveBeenCalledWith('srv', 'r-vip', {
        permissions: 128,
      });
    });
  });

  it('reorder_roles : du plus haut au plus bas → ordre de l’API inversé', async () => {
    api.ordonnerRoles.mockResolvedValue([role()]);
    const r = await session.appeler('reorder_roles', {
      serveur: 'srv',
      ordre: ['Modérateur', 'VIP', 'Gestion'],
    });
    expect(api.ordonnerRoles).toHaveBeenCalledWith('srv', [
      'r-gestion',
      'r-vip',
      'r-modo',
    ]);
    expect(json(r).roles).toHaveLength(1);
  });

  describe('delete_role', () => {
    it('@everyone et rôle non gérable refusés', async () => {
      expect(
        texte(
          await session.appeler('delete_role', {
            serveur: 'srv',
            role: '@everyone',
          }),
        ),
      ).toContain('ne peut pas être supprimé');
      expect(
        texte(
          await session.appeler('delete_role', {
            serveur: 'srv',
            role: 'Modérateur',
            confirm: true,
          }),
        ),
      ).toContain('au-dessus');
      expect(api.supprimerRole).not.toHaveBeenCalled();
    });

    it('toujours confirmé', async () => {
      expect(
        (await session.appeler('delete_role', { serveur: 'srv', role: 'VIP' }))
          .isError,
      ).toBe(true);
      expect(api.supprimerRole).not.toHaveBeenCalled();
      expect(
        texte(
          await session.appeler('delete_role', {
            serveur: 'srv',
            role: 'VIP',
            confirm: true,
          }),
        ),
      ).toBe('Rôle « VIP » supprimé.');
      expect(api.supprimerRole).toHaveBeenCalledWith('srv', 'r-vip');
    });
  });
});

describe('confirmation par elicitation', () => {
  it('l’utilisateur accepte ou refuse dans son client', async () => {
    const api = apiSimulee();
    let accepter = false;
    const messages: string[] = [];
    const session = await ouvrirSession(api, (message) => {
      messages.push(message);
      return accepter
        ? { action: 'accept', content: { confirmer: true } }
        : { action: 'decline' };
    });
    expect(
      texte(
        await session.appeler('delete_role', {
          serveur: 'srv',
          role: 'VIP',
          confirm: true,
        }),
      ),
    ).toBe('Action annulée par l’utilisateur.');
    expect(api.supprimerRole).not.toHaveBeenCalled();
    accepter = true;
    await session.appeler('delete_role', { serveur: 'srv', role: 'VIP' });
    expect(api.supprimerRole).toHaveBeenCalled();
    expect(messages[0]).toContain('Supprimer définitivement le rôle « VIP »');
    await session.fermer();
  });
});
