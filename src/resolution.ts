import {
  Chatvardage,
  Role,
  Salon,
  Serveur,
  Utilisateur,
} from './api/chatvardage';
import { ErreurApi, ErreurResolution } from './api/erreurs';

const FORMAT_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function choisir<T extends { id: string }>(
  elements: T[],
  reference: string,
  nom: (element: T) => string,
  libelle: string,
): T | null {
  const cherche = reference.trim();
  const parId = elements.find((element) => element.id === cherche);
  if (parId) return parId;
  const parNom = elements.filter(
    (element) => nom(element).toLowerCase() === cherche.toLowerCase(),
  );
  if (parNom.length > 1) {
    throw new ErreurResolution(
      `Plusieurs ${libelle}s s'appellent « ${cherche} » : précise l'identifiant (${parNom
        .map((element) => element.id)
        .join(', ')}).`,
    );
  }
  return parNom[0] ?? null;
}

export async function trouverServeur(
  api: Chatvardage,
  reference: string,
): Promise<Serveur> {
  const serveur = choisir(
    await api.serveurs(),
    reference,
    (s) => s.nom,
    'serveur',
  );
  if (serveur) return serveur;
  if (FORMAT_UUID.test(reference.trim())) {
    return api.serveur(reference.trim());
  }
  throw new ErreurResolution(
    `Serveur « ${reference.trim()} » introuvable parmi tes serveurs.`,
  );
}

export function trouverRole(serveur: Serveur, reference: string): Role {
  const cherche = reference.trim();
  const role =
    cherche === '@everyone'
      ? serveur.roles.find((r) => r.parDefaut)
      : choisir(serveur.roles, cherche, (r) => r.nom, 'rôle');
  if (!role) {
    throw new ErreurResolution(
      `Rôle « ${cherche} » introuvable dans le serveur « ${serveur.nom} ».`,
    );
  }
  return role;
}

export function trouverSalon(serveur: Serveur, reference: string): Salon {
  const salon = choisir(
    serveur.salons,
    reference.trim().replace(/^#/, ''),
    (s) => s.nom,
    'salon',
  );
  if (!salon) {
    throw new ErreurResolution(
      `Salon « ${reference.trim()} » introuvable ou invisible pour toi dans « ${serveur.nom} ».`,
    );
  }
  return salon;
}

async function rechercherPseudo(
  api: Chatvardage,
  pseudo: string,
): Promise<Utilisateur[]> {
  try {
    return await api.rechercherUtilisateurs(pseudo);
  } catch (erreur) {
    if (erreur instanceof ErreurApi && erreur.status === 400) return [];
    throw erreur;
  }
}

export async function trouverMembre(
  api: Chatvardage,
  serveur: Serveur,
  reference: string,
): Promise<Utilisateur> {
  const cherche = reference.trim().replace(/^@/, '');
  const candidats = FORMAT_UUID.test(cherche)
    ? await api.pseudos([cherche])
    : (await rechercherPseudo(api, cherche)).filter(
        (u) => u.pseudo.toLowerCase() === cherche.toLowerCase(),
      );
  const membres = await api.membresParmi(
    serveur.id,
    candidats.map((u) => u.id),
  );
  const membre = candidats.find((u) =>
    membres.some((m) => m.utilisateurId === u.id),
  );
  if (!membre) {
    throw new ErreurResolution(
      `« ${cherche} » n'est pas membre du serveur « ${serveur.nom} ».`,
    );
  }
  return membre;
}
