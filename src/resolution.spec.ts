import { Chatvardage } from './api/chatvardage';
import { ErreurApi, ErreurResolution } from './api/erreurs';
import {
  trouverMembre,
  trouverRole,
  trouverSalon,
  trouverServeur,
} from './resolution';
import { apiSimulee, role, serveur } from './test-utils/fixtures';

const UUID = '11111111-2222-4333-8444-555555555555';

describe('résolution des noms', () => {
  it('serveur par id, par nom (casse ignorée) ou par uuid hors liste', async () => {
    const api = apiSimulee();
    const c = api as unknown as Chatvardage;
    await expect(trouverServeur(c, 'srv')).resolves.toMatchObject({
      id: 'srv',
    });
    await expect(trouverServeur(c, ' projet ')).resolves.toMatchObject({
      id: 'srv',
    });
    await trouverServeur(c, UUID);
    expect(api.serveur).toHaveBeenCalledWith(UUID);
    await expect(trouverServeur(c, 'Inconnu')).rejects.toThrow(
      'Serveur « Inconnu » introuvable',
    );
  });

  it('nom ambigu : demande l’identifiant', async () => {
    const api = apiSimulee();
    api.serveurs.mockResolvedValue([
      serveur({ id: 'a' }),
      serveur({ id: 'b' }),
    ]);
    await expect(
      trouverServeur(api as unknown as Chatvardage, 'Projet'),
    ).rejects.toThrow('Plusieurs serveurs');
  });

  it('rôle : nom, id, @everyone, introuvable', () => {
    const s = serveur();
    expect(trouverRole(s, 'vip').id).toBe('r-vip');
    expect(trouverRole(s, 'r-modo').nom).toBe('Modérateur');
    expect(trouverRole(s, '@everyone').parDefaut).toBe(true);
    expect(() => trouverRole(s, 'Absent')).toThrow(ErreurResolution);
    expect(() =>
      trouverRole(
        serveur({ roles: [role({ parDefaut: false })] }),
        '@everyone',
      ),
    ).toThrow('introuvable');
  });

  it('salon : avec ou sans #, introuvable', () => {
    const s = serveur();
    expect(trouverSalon(s, '#vip').id).toBe('c2');
    expect(trouverSalon(s, 'Général').id).toBe('c1');
    expect(() => trouverSalon(s, '#secret')).toThrow(
      'introuvable ou invisible',
    );
  });

  it('membre par pseudo (correspondance exacte) puis vérification d’appartenance', async () => {
    const api = apiSimulee();
    api.rechercherUtilisateurs.mockResolvedValue([
      { id: 'u1', pseudo: 'bob' },
      { id: 'u2', pseudo: 'bobby' },
    ]);
    api.membresParmi.mockResolvedValue([{ utilisateurId: 'u1' }]);
    await expect(
      trouverMembre(api as unknown as Chatvardage, serveur(), '@Bob'),
    ).resolves.toEqual({ id: 'u1', pseudo: 'bob' });
    expect(api.membresParmi).toHaveBeenCalledWith('srv', ['u1']);
  });

  it('pseudo refusé par l’annuaire (trop long) : non membre, sans message technique', async () => {
    const api = apiSimulee();
    api.rechercherUtilisateurs.mockRejectedValue(
      new ErreurApi(400, "le paramètre 'q' accepte au plus 20 caractères"),
    );
    await expect(
      trouverMembre(
        api as unknown as Chatvardage,
        serveur(),
        'personne.inconnue@exemple.test',
      ),
    ).rejects.toThrow(
      "« personne.inconnue@exemple.test » n'est pas membre du serveur",
    );
  });

  it('panne de l’annuaire pendant la recherche de pseudo : erreur remontée', async () => {
    const api = apiSimulee();
    api.rechercherUtilisateurs.mockRejectedValue(new ErreurApi(503, 'panne'));
    await expect(
      trouverMembre(api as unknown as Chatvardage, serveur(), 'bob'),
    ).rejects.toThrow('panne');
  });

  it('membre par identifiant, ou non membre', async () => {
    const api = apiSimulee();
    api.pseudos.mockResolvedValue([{ id: UUID, pseudo: 'zoe' }]);
    await expect(
      trouverMembre(api as unknown as Chatvardage, serveur(), UUID),
    ).rejects.toThrow('« ' + UUID + " » n'est pas membre");
    api.membresParmi.mockResolvedValue([{ utilisateurId: UUID }]);
    await expect(
      trouverMembre(api as unknown as Chatvardage, serveur(), UUID),
    ).resolves.toEqual({ id: UUID, pseudo: 'zoe' });
  });
});
