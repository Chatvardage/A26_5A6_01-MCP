import { versNoms } from '../permissions';
import { Contexte, executer, resultat } from './commun';

export function enregistrerListerServeurs({ mcp, api }: Contexte): void {
  mcp.registerTool(
    'list_servers',
    {
      title: 'Lister mes serveurs',
      description:
        'Liste les serveurs Chatvardage dont tu es membre, avec ton rôle affiché et tes permissions.',
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    () =>
      executer(async () =>
        resultat(
          (await api.serveurs()).map((serveur) => ({
            id: serveur.id,
            nom: serveur.nom,
            parDefaut: serveur.parDefaut,
            monRole: serveur.monRole,
            mesPermissions: versNoms(serveur.mesPermissions),
            nombreMembres: serveur.nombreMembres,
          })),
        ),
      ),
  );
}
