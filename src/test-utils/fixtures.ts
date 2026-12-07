import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import {
  CallToolResult,
  ElicitRequestSchema,
  ElicitResult,
} from '@modelcontextprotocol/sdk/types.js';
import { Chatvardage, Role, Serveur } from '../api/chatvardage';
import { creerServeurMcp } from '../serveur';

export const role = (overrides: Partial<Role> = {}): Role => ({
  id: 'r-vip',
  nom: 'VIP',
  couleur: 0xf1c40f,
  position: 1,
  permissions: 0,
  parDefaut: false,
  gerable: true,
  ...overrides,
});

export const serveur = (overrides: Partial<Serveur> = {}): Serveur => ({
  id: 'srv',
  nom: 'Projet',
  parDefaut: false,
  monRole: 'moderateur',
  mesPermissions: 3 | 128,
  mesRoles: ['r-gestion'],
  nombreMembres: 3,
  roles: [
    role({
      id: 'r-modo',
      nom: 'Modérateur',
      position: 3,
      permissions: 124,
      gerable: false,
      couleur: null,
    }),
    role({ id: 'r-gestion', nom: 'Gestion', position: 2, permissions: 128 }),
    role(),
    role({
      id: 'srv',
      nom: '@everyone',
      position: 0,
      permissions: 3,
      parDefaut: true,
      couleur: null,
    }),
  ],
  salons: [
    {
      id: 'c1',
      serveurId: 'srv',
      nom: 'général',
      mesPermissions: 3,
      surcharges: [],
    },
    {
      id: 'c2',
      serveurId: 'srv',
      nom: 'vip',
      mesPermissions: 1,
      surcharges: [
        { type: 'role', cibleId: 'r-vip', autoriser: 3, refuser: 0 },
      ],
    },
  ],
  ...overrides,
});

export type ApiSimulee = { [K in keyof Chatvardage]: jest.Mock };

export function apiSimulee(): ApiSimulee {
  return {
    serveurs: jest.fn().mockResolvedValue([serveur()]),
    serveur: jest.fn().mockResolvedValue(serveur()),
    membres: jest.fn(),
    membresParmi: jest.fn().mockResolvedValue([]),
    pseudos: jest.fn().mockResolvedValue([]),
    rechercherUtilisateurs: jest.fn().mockResolvedValue([]),
    creerRole: jest.fn(),
    modifierRole: jest.fn(),
    supprimerRole: jest.fn().mockResolvedValue(undefined),
    ordonnerRoles: jest.fn(),
    attribuerRole: jest.fn(),
    definirSurcharge: jest.fn(),
    supprimerSurcharge: jest.fn(),
  };
}

export type Session = {
  client: Client;
  appeler: (
    nom: string,
    args?: Record<string, unknown>,
  ) => Promise<CallToolResult>;
  fermer: () => Promise<void>;
};

export async function ouvrirSession(
  api: ApiSimulee,
  elicitation?: (message: string) => ElicitResult,
): Promise<Session> {
  const mcp = creerServeurMcp(api as unknown as Chatvardage);
  const client = new Client(
    { name: 'test', version: '1.0.0' },
    { capabilities: elicitation ? { elicitation: {} } : {} },
  );
  if (elicitation) {
    client.setRequestHandler(ElicitRequestSchema, (requete) =>
      elicitation(requete.params.message),
    );
  }
  const [cote, serveurCote] = InMemoryTransport.createLinkedPair();
  await mcp.connect(serveurCote);
  await client.connect(cote);
  return {
    client,
    appeler: async (nom, args = {}) =>
      (await client.callTool({ name: nom, arguments: args })) as CallToolResult,
    fermer: async () => {
      await client.close();
      await mcp.close();
    },
  };
}

export function texte(resultat: CallToolResult): string {
  const premier = resultat.content[0];
  return premier.type === 'text' ? premier.text : '';
}

export function json(resultat: CallToolResult): any {
  return JSON.parse(texte(resultat));
}

export function reponse(
  status: number,
  corps?: unknown,
  entetes: Record<string, string> = {},
): Response {
  return new Response(
    corps === undefined
      ? null
      : typeof corps === 'string'
        ? corps
        : JSON.stringify(corps),
    { status, headers: entetes },
  );
}
