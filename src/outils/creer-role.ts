import { z } from 'zod';
import { sensiblesAjoutees, versBits } from '../permissions';
import { trouverServeur } from '../resolution';
import {
  champConfirmation,
  champCouleur,
  champPermissions,
  champServeur,
  confirmerOuAnnuler,
  Contexte,
  executer,
  resultat,
  versCouleur,
  vueRole,
} from './commun';

export function enregistrerCreerRole(contexte: Contexte): void {
  const { mcp, api } = contexte;
  mcp.registerTool(
    'create_role',
    {
      title: 'Créer un rôle',
      description:
        'Crée un rôle juste au-dessus de @everyone. Tu ne peux accorder que des permissions que tu possèdes.',
      inputSchema: {
        serveur: champServeur,
        nom: z.string().trim().min(1).max(50),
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
    ({ serveur, nom, couleur, permissions, confirm }) =>
      executer(async () => {
        const trouve = await trouverServeur(api, serveur);
        const bits = versBits(permissions ?? []);
        const sensibles = sensiblesAjoutees(0, bits);
        if (sensibles.length > 0) {
          const annule = await confirmerOuAnnuler(
            contexte,
            `Créer le rôle « ${nom} » avec ${sensibles.join(', ')} dans « ${trouve.nom} » ?`,
            confirm,
          );
          if (annule) return annule;
        }
        const role = await api.creerRole(trouve.id, {
          nom,
          couleur: versCouleur(couleur),
          permissions: bits,
        });
        return resultat({ cree: vueRole(role) });
      }),
  );
}
