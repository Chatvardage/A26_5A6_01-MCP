import { z } from 'zod';
import { ErreurResolution } from '../api/erreurs';
import { sensiblesAjoutees, versBits } from '../permissions';
import { trouverRole, trouverServeur } from '../resolution';
import {
  champConfirmation,
  champCouleur,
  champPermissions,
  champRole,
  champServeur,
  confirmerOuAnnuler,
  Contexte,
  executer,
  exigerGerable,
  resultat,
  versCouleur,
  vueRole,
} from './commun';

export function enregistrerModifierRole(contexte: Contexte): void {
  const { mcp, api } = contexte;
  mcp.registerTool(
    'update_role',
    {
      title: 'Modifier un rôle',
      description:
        'Renomme un rôle, change sa couleur ou remplace ses permissions (liste complète). @everyone ne peut pas être renommé.',
      inputSchema: {
        serveur: champServeur,
        role: champRole,
        nom: z.string().trim().min(1).max(50).optional(),
        couleur: champCouleur.optional(),
        permissions: champPermissions.optional(),
        confirm: champConfirmation,
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: false,
      },
    },
    ({ serveur, role, nom, couleur, permissions, confirm }) =>
      executer(async () => {
        const trouve = await trouverServeur(api, serveur);
        const cible = trouverRole(trouve, role);
        exigerGerable(cible);
        if (
          nom === undefined &&
          couleur === undefined &&
          permissions === undefined
        ) {
          throw new ErreurResolution('Aucune modification demandée.');
        }
        const bits =
          permissions === undefined ? undefined : versBits(permissions);
        const sensibles =
          bits === undefined ? [] : sensiblesAjoutees(cible.permissions, bits);
        if (sensibles.length > 0) {
          const annule = await confirmerOuAnnuler(
            contexte,
            `Ajouter ${sensibles.join(', ')} au rôle « ${cible.nom} » dans « ${trouve.nom} » ?`,
            confirm,
          );
          if (annule) return annule;
        }
        const modifie = await api.modifierRole(trouve.id, cible.id, {
          ...(nom === undefined ? {} : { nom }),
          ...(couleur === undefined ? {} : { couleur: versCouleur(couleur) }),
          ...(bits === undefined ? {} : { permissions: bits }),
        });
        return resultat({ modifie: vueRole(modifie) });
      }),
  );
}
