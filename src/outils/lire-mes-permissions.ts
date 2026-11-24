import { versNoms } from '../permissions';
import { trouverSalon, trouverServeur } from '../resolution';
import {
  champSalon,
  champServeur,
  Contexte,
  executer,
  resultat,
} from './commun';

export function enregistrerLireMesPermissions({ mcp, api }: Contexte): void {
  mcp.registerTool(
    'get_my_permissions',
    {
      title: 'Lire mes permissions',
      description:
        'Tes permissions dans un serveur, et dans un salon précis si demandé (surcharges comprises).',
      inputSchema: { serveur: champServeur, salon: champSalon.optional() },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ serveur, salon }) =>
      executer(async () => {
        const trouve = await trouverServeur(api, serveur);
        const roles = trouve.roles
          .filter((role) => trouve.mesRoles.includes(role.id))
          .map((role) => role.nom);
        const reponse: Record<string, unknown> = {
          serveur: trouve.nom,
          affichage: trouve.monRole,
          roles,
          permissions: versNoms(trouve.mesPermissions),
        };
        if (salon) {
          const cible = trouverSalon(trouve, salon);
          reponse.salon = {
            nom: cible.nom,
            permissions: versNoms(cible.mesPermissions),
          };
        }
        return resultat(reponse);
      }),
  );
}
