import { z } from 'zod';
import { trouverRole, trouverServeur } from '../resolution';
import {
  champRole,
  champServeur,
  Contexte,
  executer,
  resultat,
  vueRole,
} from './commun';

export function enregistrerOrdonnerRoles({ mcp, api }: Contexte): void {
  mcp.registerTool(
    'reorder_roles',
    {
      title: 'Réordonner les rôles',
      description:
        'Donne tous les rôles du serveur sauf @everyone, du plus haut au plus bas. Seuls les rôles sous le tien peuvent bouger.',
      inputSchema: {
        serveur: champServeur,
        ordre: z.array(champRole).min(1).max(50),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    ({ serveur, ordre }) =>
      executer(async () => {
        const trouve = await trouverServeur(api, serveur);
        const ids = ordre.map((reference) => trouverRole(trouve, reference).id);
        const roles = await api.ordonnerRoles(trouve.id, [...ids].reverse());
        return resultat({ roles: roles.map(vueRole) });
      }),
  );
}
