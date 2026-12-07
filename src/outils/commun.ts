import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { Chatvardage, Role } from '../api/chatvardage';
import { ErreurResolution, messageErreur } from '../api/erreurs';
import { Decision, demanderConfirmation } from '../confirmation';
import { NOMS_PERMISSIONS, versNoms } from '../permissions';

export type Contexte = { mcp: McpServer; api: Chatvardage };

export type EnregistrerOutil = (contexte: Contexte) => void;

export const champServeur = z
  .string()
  .trim()
  .min(1)
  .max(255)
  .describe('Nom ou identifiant du serveur.');

export const champRole = z
  .string()
  .trim()
  .min(1)
  .max(255)
  .describe('Nom ou identifiant du rôle (« @everyone » pour le rôle de base).');

export const champMembre = z
  .string()
  .trim()
  .min(1)
  .max(255)
  .describe('Pseudo ou identifiant du membre.');

export const champSalon = z
  .string()
  .trim()
  .min(1)
  .max(255)
  .describe('Nom (avec ou sans #) ou identifiant du salon.');

export const champPermissions = z
  .array(z.enum(NOMS_PERMISSIONS))
  .max(NOMS_PERMISSIONS.length)
  .describe(`Noms de permissions parmi : ${NOMS_PERMISSIONS.join(', ')}.`);

export const champConfirmation = z
  .boolean()
  .optional()
  .describe(
    "À mettre à true seulement après l'accord explicite de l'utilisateur, si le client ne sait pas demander de confirmation.",
  );

export const champCouleur = z
  .string()
  .trim()
  .regex(/^#?[0-9a-fA-F]{6}$/, 'Couleur hexadécimale attendue, ex. #3498db')
  .nullable()
  .describe('Couleur hexadécimale (#3498db), ou null pour aucune.');

export function versCouleur(
  couleur: string | null | undefined,
): number | null | undefined {
  if (couleur === undefined || couleur === null) return couleur;
  return parseInt(couleur.replace('#', ''), 16);
}

export function couleurHex(couleur: number | null): string | null {
  return couleur === null ? null : `#${couleur.toString(16).padStart(6, '0')}`;
}

export function vueRole(role: Role) {
  return {
    id: role.id,
    nom: role.parDefaut ? '@everyone' : role.nom,
    couleur: couleurHex(role.couleur),
    position: role.position,
    permissions: versNoms(role.permissions),
    gerable: role.gerable,
  };
}

export function resultat(donnees: unknown): CallToolResult {
  return {
    content: [
      {
        type: 'text',
        text:
          typeof donnees === 'string'
            ? donnees
            : JSON.stringify(donnees, null, 2),
      },
    ],
  };
}

export function erreur(message: string): CallToolResult {
  return { isError: true, content: [{ type: 'text', text: message }] };
}

export async function executer(
  action: () => Promise<CallToolResult>,
): Promise<CallToolResult> {
  try {
    return await action();
  } catch (e) {
    return erreur(messageErreur(e));
  }
}

export function exigerGerable(role: Role): void {
  if (!role.gerable) {
    throw new ErreurResolution(
      `Le rôle « ${role.parDefaut ? '@everyone' : role.nom} » est à ton niveau ou au-dessus, ou tu n'as pas la permission GERER_ROLES.`,
    );
  }
}

export async function confirmerOuAnnuler(
  contexte: Contexte,
  message: string,
  confirme: boolean | undefined,
): Promise<CallToolResult | null> {
  const decision: Decision = await demanderConfirmation(
    contexte.mcp,
    message,
    confirme,
  );
  if (decision === 'confirme') return null;
  if (decision === 'refuse')
    return resultat('Action annulée par l’utilisateur.');
  return erreur(
    `Confirmation requise : ${message} Demande l'accord de l'utilisateur, puis relance l'outil avec confirm: true.`,
  );
}
