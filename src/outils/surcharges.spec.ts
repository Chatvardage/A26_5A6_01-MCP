import {
  apiSimulee,
  json,
  ouvrirSession,
  Session,
  texte,
} from '../test-utils/fixtures';

describe('surcharges de salon', () => {
  let api: ReturnType<typeof apiSimulee>;
  let session: Session;
  const salonMisAJour = {
    id: 'c2',
    serveurId: 'srv',
    nom: 'vip',
    mesPermissions: 3,
    surcharges: [{ type: 'role', cibleId: 'r-vip', autoriser: 3, refuser: 4 }],
  };
  beforeEach(async () => {
    api = apiSimulee();
    api.definirSurcharge.mockResolvedValue(salonMisAJour);
    api.supprimerSurcharge.mockResolvedValue({
      ...salonMisAJour,
      surcharges: [],
    });
    session = await ouvrirSession(api);
  });
  afterEach(() => session.fermer());

  it('règle une surcharge de rôle', async () => {
    const r = await session.appeler('set_channel_override', {
      serveur: 'srv',
      salon: '#vip',
      type: 'role',
      cible: 'VIP',
      autoriser: ['VOIR_SALON', 'ECRIRE'],
      refuser: ['GERER_MESSAGES'],
    });
    expect(api.definirSurcharge).toHaveBeenCalledWith(
      'c2',
      'role',
      'r-vip',
      3,
      4,
    );
    expect(json(r)).toEqual({
      salon: 'vip',
      surcharges: [
        {
          type: 'role',
          cibleId: 'r-vip',
          autoriser: ['VOIR_SALON', 'ECRIRE'],
          refuser: ['GERER_MESSAGES'],
        },
      ],
    });
  });

  it('règle une surcharge de membre', async () => {
    api.rechercherUtilisateurs.mockResolvedValue([{ id: 'u1', pseudo: 'bob' }]);
    api.membresParmi.mockResolvedValue([{ utilisateurId: 'u1' }]);
    await session.appeler('set_channel_override', {
      serveur: 'srv',
      salon: 'général',
      type: 'membre',
      cible: 'bob',
      autoriser: [],
      refuser: ['ECRIRE'],
    });
    expect(api.definirSurcharge).toHaveBeenCalledWith(
      'c1',
      'membre',
      'u1',
      0,
      2,
    );
  });

  it('même permission autorisée et refusée : refus', async () => {
    const r = await session.appeler('set_channel_override', {
      serveur: 'srv',
      salon: 'vip',
      type: 'role',
      cible: 'VIP',
      autoriser: ['ECRIRE'],
      refuser: ['ECRIRE'],
    });
    expect(texte(r)).toContain('à la fois');
    expect(api.serveurs).not.toHaveBeenCalled();
  });

  it('permission hors salon refusée par le schéma', async () => {
    const r = await session.appeler('set_channel_override', {
      serveur: 'srv',
      salon: 'vip',
      type: 'role',
      cible: 'VIP',
      autoriser: ['ADMINISTRATEUR'],
      refuser: [],
    });
    expect(r.isError).toBe(true);
  });

  it('cacher un salon à @everyone : confirmation', async () => {
    const args = {
      serveur: 'srv',
      salon: 'général',
      type: 'role',
      cible: '@everyone',
      autoriser: [],
      refuser: ['VOIR_SALON'],
    };
    expect(
      texte(await session.appeler('set_channel_override', args)),
    ).toContain('Cacher #général à tous les membres');
    expect(api.definirSurcharge).not.toHaveBeenCalled();
    await session.appeler('set_channel_override', { ...args, confirm: true });
    expect(api.definirSurcharge).toHaveBeenCalledWith(
      'c1',
      'role',
      'srv',
      0,
      1,
    );
    await session.appeler('set_channel_override', {
      ...args,
      refuser: ['ECRIRE'],
    });
    expect(api.definirSurcharge).toHaveBeenCalledTimes(2);
  });

  it('retire une surcharge', async () => {
    const r = await session.appeler('remove_channel_override', {
      serveur: 'srv',
      salon: 'vip',
      type: 'role',
      cible: 'VIP',
    });
    expect(api.supprimerSurcharge).toHaveBeenCalledWith('c2', 'role', 'r-vip');
    expect(json(r)).toEqual({ salon: 'vip', surcharges: [] });
  });
});
