import { trouverServeur } from '../resolution';
import { champServeur, Contexte, executer, resultat, vueRole } from './commun';

export function enregistrerLireRoles({ mcp, api }: Contexte): void {
  mcp.registerTool(
    'get_server_roles',
    {
      title: 'Lire les rôles',
      description:
        "Rôles d'un serveur, du plus haut au plus bas, avec leurs permissions et s'ils sont gérables par toi.",
      inputSchema: { serveur: champServeur },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ serveur }) =>
      executer(async () => {
        const trouve = await trouverServeur(api, serveur);
        return resultat({
          serveur: trouve.nom,
          roles: trouve.roles.map(vueRole),
        });
      }),
  );
}
