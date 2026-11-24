import { ClientApi } from './client';

export type Role = {
  id: string;
  nom: string;
  couleur: number | null;
  position: number;
  permissions: number;
  parDefaut: boolean;
  gerable: boolean;
};

export type Surcharge = {
  type: 'role' | 'membre';
  cibleId: string;
  autoriser: number;
  refuser: number;
};

export type Salon = {
  id: string;
  serveurId: string;
  nom: string;
  mesPermissions: number;
  surcharges: Surcharge[];
};

export type Serveur = {
  id: string;
  nom: string;
  parDefaut: boolean;
  monRole: string | null;
  mesPermissions: number;
  mesRoles: string[];
  roles: Role[];
  salons: Salon[];
  nombreMembres: number;
};

export type Membre = {
  utilisateurId: string;
  role: string;
  roles: string[];
};

export type PageMembres = {
  membres: Membre[];
  total: number;
  suivant: number | null;
};

export type Utilisateur = { id: string; pseudo: string };

export type CorpsRole = {
  nom?: string;
  couleur?: number | null;
  permissions?: number;
};

const segment = encodeURIComponent;

export class Chatvardage {
  constructor(private readonly client: ClientApi) {}

  serveurs(): Promise<Serveur[]> {
    return this.client.requete('GET', '/api/servers');
  }

  serveur(id: string): Promise<Serveur> {
    return this.client.requete('GET', `/api/servers/${segment(id)}`);
  }

  membres(serveurId: string, decalage = 0): Promise<PageMembres> {
    return this.client.requete(
      'GET',
      `/api/servers/${segment(serveurId)}/members?decalage=${decalage}&limite=100`,
    );
  }

  async membresParmi(serveurId: string, ids: string[]): Promise<Membre[]> {
    if (ids.length === 0) return [];
    const page = await this.client.requete<PageMembres>(
      'GET',
      `/api/servers/${segment(serveurId)}/members?ids=${ids.map(segment).join(',')}`,
    );
    return page.membres;
  }

  pseudos(ids: string[]): Promise<Utilisateur[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return this.client.requete(
      'GET',
      `/api/users/lookup?ids=${ids.map(segment).join(',')}`,
    );
  }

  rechercherUtilisateurs(texte: string): Promise<Utilisateur[]> {
    return this.client.requete(
      'GET',
      `/api/users/search?q=${segment(texte)}&limit=50`,
    );
  }

  creerRole(serveurId: string, corps: CorpsRole): Promise<Role> {
    return this.client.requete(
      'POST',
      `/api/servers/${segment(serveurId)}/roles`,
      corps,
    );
  }

  modifierRole(
    serveurId: string,
    roleId: string,
    corps: CorpsRole,
  ): Promise<Role> {
    return this.client.requete(
      'PATCH',
      `/api/servers/${segment(serveurId)}/roles/${segment(roleId)}`,
      corps,
    );
  }

  supprimerRole(serveurId: string, roleId: string): Promise<void> {
    return this.client.requete(
      'DELETE',
      `/api/servers/${segment(serveurId)}/roles/${segment(roleId)}`,
    );
  }

  ordonnerRoles(serveurId: string, ids: string[]): Promise<Role[]> {
    return this.client.requete(
      'PUT',
      `/api/servers/${segment(serveurId)}/roles/ordre`,
      { ids },
    );
  }

  attribuerRole(
    serveurId: string,
    utilisateurId: string,
    roleId: string,
    attribuer: boolean,
  ): Promise<Membre> {
    return this.client.requete(
      attribuer ? 'PUT' : 'DELETE',
      `/api/servers/${segment(serveurId)}/members/${segment(utilisateurId)}/roles/${segment(roleId)}`,
    );
  }

  definirSurcharge(
    salonId: string,
    type: Surcharge['type'],
    cibleId: string,
    autoriser: number,
    refuser: number,
  ): Promise<Salon> {
    return this.client.requete(
      'PUT',
      `/api/channels/${segment(salonId)}/surcharges/${type}/${segment(cibleId)}`,
      { autoriser, refuser },
    );
  }

  supprimerSurcharge(
    salonId: string,
    type: Surcharge['type'],
    cibleId: string,
  ): Promise<Salon> {
    return this.client.requete(
      'DELETE',
      `/api/channels/${segment(salonId)}/surcharges/${type}/${segment(cibleId)}`,
    );
  }
}
