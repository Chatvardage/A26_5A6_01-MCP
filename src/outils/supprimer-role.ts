import { ErreurResolution } from '../api/erreurs';
import { trouverRole, trouverServeur } from '../resolution';
import {
  champConfirmation,
  champRole,
  champServeur,
  confirmerOuAnnuler,
  Contexte,
  executer,
  exigerGerable,
  resultat,
} from './commun';

export function enregistrerSupprimerRole(contexte: Contexte): void {
  const { mcp, api } = contexte;
  mcp.registerTool(
    'delete_role',
    {
      title: 'Supprimer un rôle',
      description:
        'Supprime un rôle (sauf @everyone) : ses membres le perdent et ses surcharges de salon sont effacées. Demande toujours une confirmation.',
      inputSchema: {
        serveur: champServeur,
        role: champRole,
        confirm: champConfirmation,
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        openWorldHint: false,
      },
    },
    ({ serveur, role, confirm }) =>
      executer(async () => {
        const trouve = await trouverServeur(api, serveur);
        const cible = trouverRole(trouve, role);
        if (cible.parDefaut) {
          throw new ErreurResolution(
            'Le rôle @everyone ne peut pas être supprimé.',
          );
        }
        exigerGerable(cible);
        const annule = await confirmerOuAnnuler(
          contexte,
          `Supprimer définitivement le rôle « ${cible.nom} » de « ${trouve.nom} » ?`,
          confirm,
        );
        if (annule) return annule;
        await api.supprimerRole(trouve.id, cible.id);
        return resultat(`Rôle « ${cible.nom} » supprimé.`);
      }),
  );
}
