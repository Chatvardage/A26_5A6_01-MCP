import { z } from 'zod';
import { Salon, Serveur } from '../api/chatvardage';
import { ErreurResolution } from '../api/erreurs';
import { NOMS_PERMISSIONS_SALON, versBits, versNoms } from '../permissions';
import {
  trouverMembre,
  trouverRole,
  trouverSalon,
  trouverServeur,
} from '../resolution';
import {
  Contexte,
  champConfirmation,
  champSalon,
  champServeur,
  confirmerOuAnnuler,
  executer,
  resultat,
} from './commun';

const champType = z
  .enum(['role', 'membre'])
  .describe('« role » (dont @everyone) ou « membre ».');
const champCible = z
  .string()
  .trim()
  .min(1)
  .max(255)
  .describe('Nom ou identifiant du rôle, ou pseudo ou identifiant du membre.');
const champPermissionsSalon = z
  .array(z.enum(NOMS_PERMISSIONS_SALON))
  .max(NOMS_PERMISSIONS_SALON.length);

type Cible = { id: string; libelle: string; everyone: boolean };

async function trouverCible(
  contexte: Contexte,
  serveur: Serveur,
  type: 'role' | 'membre',
  reference: string,
): Promise<Cible> {
  if (type === 'membre') {
    const membre = await trouverMembre(contexte.api, serveur, reference);
    return { id: membre.id, libelle: membre.pseudo, everyone: false };
  }
  const role = trouverRole(serveur, reference);
  return {
    id: role.id,
    libelle: role.parDefaut ? '@everyone' : role.nom,
    everyone: role.parDefaut,
  };
}

function vueSalon(salon: Salon) {
  return {
    salon: salon.nom,
    surcharges: salon.surcharges.map((s) => ({
      type: s.type,
      cibleId: s.cibleId,
      autoriser: versNoms(s.autoriser),
      refuser: versNoms(s.refuser),
    })),
  };
}

export function enregistrerDefinirSurcharge(contexte: Contexte): void {
  const { mcp, api } = contexte;
  mcp.registerTool(
    'set_channel_override',
    {
      title: 'Régler les permissions d’un salon',
      description:
        'Autorise ou refuse VOIR_SALON, ECRIRE ou GERER_MESSAGES dans un salon pour un rôle ou un membre. Remplace la surcharge existante ; deux listes vides la retirent.',
      inputSchema: {
        serveur: champServeur,
        salon: champSalon,
        type: champType,
        cible: champCible,
        autoriser: champPermissionsSalon,
        refuser: champPermissionsSalon,
        confirm: champConfirmation,
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    ({ serveur, salon, type, cible, autoriser, refuser, confirm }) =>
      executer(async () => {
        if (autoriser.some((nom) => refuser.includes(nom))) {
          throw new ErreurResolution(
            'Une permission ne peut pas être à la fois autorisée et refusée.',
          );
        }
        const trouve = await trouverServeur(api, serveur);
        const salonCible = trouverSalon(trouve, salon);
        const quoi = await trouverCible(contexte, trouve, type, cible);
        if (quoi.everyone && refuser.includes('VOIR_SALON')) {
          const annule = await confirmerOuAnnuler(
            contexte,
            `Cacher #${salonCible.nom} à tous les membres (@everyone) ?`,
            confirm,
          );
          if (annule) return annule;
        }
        const misAJour = await api.definirSurcharge(
          salonCible.id,
          type,
          quoi.id,
          versBits(autoriser),
          versBits(refuser),
        );
        return resultat(vueSalon(misAJour));
      }),
  );
}

export function enregistrerSupprimerSurcharge(contexte: Contexte): void {
  const { mcp, api } = contexte;
  mcp.registerTool(
    'remove_channel_override',
    {
      title: 'Retirer une surcharge de salon',
      description:
        'Retire la surcharge de permissions d’un rôle ou d’un membre dans un salon.',
      inputSchema: {
        serveur: champServeur,
        salon: champSalon,
        type: champType,
        cible: champCible,
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    ({ serveur, salon, type, cible }) =>
      executer(async () => {
        const trouve = await trouverServeur(api, serveur);
        const salonCible = trouverSalon(trouve, salon);
        const quoi = await trouverCible(contexte, trouve, type, cible);
        const misAJour = await api.supprimerSurcharge(
          salonCible.id,
          type,
          quoi.id,
        );
        return resultat(vueSalon(misAJour));
      }),
  );
}
