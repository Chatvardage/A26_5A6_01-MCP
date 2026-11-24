import { z } from 'zod';
import { trouverServeur } from '../resolution';
import { champServeur, Contexte, executer, resultat } from './commun';

export function enregistrerListerMembres({ mcp, api }: Contexte): void {
  mcp.registerTool(
    'list_members',
    {
      title: 'Lister les membres',
      description:
        "Membres d'un serveur avec leurs rôles, par pages de 100 (utiliser « suivant » comme décalage).",
      inputSchema: {
        serveur: champServeur,
        decalage: z.number().int().min(0).optional(),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ serveur, decalage }) =>
      executer(async () => {
        const trouve = await trouverServeur(api, serveur);
        const page = await api.membres(trouve.id, decalage ?? 0);
        const pseudos = new Map(
          (await api.pseudos(page.membres.map((m) => m.utilisateurId))).map(
            (u) => [u.id, u.pseudo],
          ),
        );
        const nomsRoles = new Map(trouve.roles.map((r) => [r.id, r.nom]));
        return resultat({
          total: page.total,
          suivant: page.suivant,
          membres: page.membres.map((membre) => ({
            id: membre.utilisateurId,
            pseudo: pseudos.get(membre.utilisateurId) ?? null,
            affichage: membre.role,
            roles: membre.roles.map((id) => nomsRoles.get(id) ?? id),
          })),
        });
      }),
  );
}
