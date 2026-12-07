import {
  NOMS_PERMISSIONS,
  PERMISSIONS,
  sensiblesAjoutees,
  versBits,
  versNoms,
} from './permissions';

describe('permissions', () => {
  it('reprend les dix bits de Room-Service', () => {
    expect(NOMS_PERMISSIONS.map((nom) => PERMISSIONS[nom])).toEqual([
      1, 2, 4, 8, 16, 32, 64, 128, 256, 512,
    ]);
  });

  it('convertit entre noms et bits', () => {
    expect(versBits(['VOIR_SALON', 'EXPULSER'])).toBe(17);
    expect(versBits([])).toBe(0);
    expect(versNoms(124)).toEqual([
      'GERER_MESSAGES',
      'GERER_SALONS',
      'EXPULSER',
      'BANNIR',
      'INVITER',
    ]);
  });

  it('repère les permissions sensibles ajoutées', () => {
    expect(sensiblesAjoutees(0, 512 | 128 | 1)).toEqual([
      'GERER_ROLES',
      'ADMINISTRATEUR',
    ]);
    expect(sensiblesAjoutees(32, 32 | 2)).toEqual([]);
  });
});
