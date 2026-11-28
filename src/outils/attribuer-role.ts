import { ErreurResolution } from '../api/erreurs';
import { sensiblesAjoutees } from '../permissions';
import { trouverMembre, trouverRole, trouverServeur } from '../resolution';
import {
  champConfirmation,
  champMembre,
  champRole,
  champServeur,
  confirmerOuAnnuler,
  Contexte,
  executer,
  exigerGerable,
  resultat,
} from './commun';

function enregistrer(contexte: Contexte, attribuer: boolean): void {
  const { mcp, api } = contexte;
  mcp.registerTool(
    attribuer ? 'assign_role' : 'remove_role',
    {
      title: attribuer ? 'Donner un rôle' : 'Retirer un rôle',
      description: attribuer
        ? 'Donne un rôle (sous le tien) à un membre. Sans effet s’il l’a déjà.'
        : 'Retire un rôle (sous le tien) à un membre. Sans effet s’il ne l’a pas.',
      inputSchema: {
        serveur: champServeur,
        membre: champMembre,
        role: champRole,
        ...(attribuer ? { confirm: champConfirmation } : {}),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: !attribuer,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    (args) =>
      executer(async () => {
        const { serveur, membre, role } = args;
        const trouve = await trouverServeur(api, serveur);
        const cible = trouverRole(trouve, role);
        if (cible.parDefaut) {
          throw new ErreurResolution('Tous les membres ont déjà @everyone.');
        }
        exigerGerable(cible);
        const utilisateur = await trouverMembre(api, trouve, membre);
        const sensibles = attribuer
          ? sensiblesAjoutees(0, cible.permissions)
          : [];
        if (sensibles.length > 0) {
          const annule = await confirmerOuAnnuler(
            contexte,
            `Donner « ${cible.nom} » (${sensibles.join(', ')}) à ${utilisateur.pseudo} ?`,
            (args as { confirm?: boolean }).confirm,
          );
          if (annule) return annule;
        }
        const resultatMembre = await api.attribuerRole(
          trouve.id,
          utilisateur.id,
          cible.id,
          attribuer,
        );
        const nomsRoles = new Map(trouve.roles.map((r) => [r.id, r.nom]));
        return resultat({
          membre: utilisateur.pseudo,
          roles: resultatMembre.roles.map((id) => nomsRoles.get(id) ?? id),
        });
      }),
  );
}

export function enregistrerAttribuerRole(contexte: Contexte): void {
  enregistrer(contexte, true);
}

export function enregistrerRetirerRole(contexte: Contexte): void {
  enregistrer(contexte, false);
}
