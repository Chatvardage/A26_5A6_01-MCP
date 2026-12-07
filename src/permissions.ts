export const PERMISSIONS = {
  VOIR_SALON: 1 << 0,
  ECRIRE: 1 << 1,
  GERER_MESSAGES: 1 << 2,
  GERER_SALONS: 1 << 3,
  EXPULSER: 1 << 4,
  BANNIR: 1 << 5,
  INVITER: 1 << 6,
  GERER_ROLES: 1 << 7,
  GERER_SERVEUR: 1 << 8,
  ADMINISTRATEUR: 1 << 9,
} as const;

export type NomPermission = keyof typeof PERMISSIONS;

export const NOMS_PERMISSIONS = Object.keys(PERMISSIONS) as [
  NomPermission,
  ...NomPermission[],
];

export const NOMS_PERMISSIONS_SALON = [
  'VOIR_SALON',
  'ECRIRE',
  'GERER_MESSAGES',
] as const satisfies readonly NomPermission[];

export type NomPermissionSalon = (typeof NOMS_PERMISSIONS_SALON)[number];

export const PERMISSIONS_SENSIBLES: readonly NomPermission[] = [
  'ADMINISTRATEUR',
  'GERER_ROLES',
  'BANNIR',
];

export function versBits(noms: readonly NomPermission[]): number {
  return noms.reduce((total, nom) => total | PERMISSIONS[nom], 0);
}

export function versNoms(bits: number): NomPermission[] {
  return NOMS_PERMISSIONS.filter(
    (nom) => (bits & PERMISSIONS[nom]) === PERMISSIONS[nom],
  );
}

export function sensiblesAjoutees(
  avant: number,
  apres: number,
): NomPermission[] {
  return versNoms(apres & ~avant).filter((nom) =>
    PERMISSIONS_SENSIBLES.includes(nom),
  );
}
