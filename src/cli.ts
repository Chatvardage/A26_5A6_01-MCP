import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { Transport } from '@modelcontextprotocol/sdk/shared/transport.js';
import { Authentificateur } from './api/authentificateur';
import { Chatvardage } from './api/chatvardage';
import { ClientApi } from './api/client';
import { ErreurApi, messageErreur } from './api/erreurs';
import { Fetch } from './api/http';
import { SessionFichier } from './api/session';
import { Configuration, lireConfiguration } from './config';
import { creerServeurMcp } from './serveur';
import { creerSaisie, Saisie } from './terminal';

export type DependancesCli = {
  configuration: Configuration;
  fetchFn: Fetch;
  saisie: () => Saisie;
  ecrire: (texte: string) => void;
  transport: () => Transport;
};

export const USAGE =
  'Usage : chatvardage-mcp [serve | login | logout | status]\n' +
  '  serve   démarre le serveur MCP sur stdio (par défaut)\n' +
  '  login   ouvre une session Chatvardage\n' +
  '  logout  ferme la session et efface le jeton local\n' +
  '  status  indique si une session est enregistrée (code 0) ou non (code 3)\n';

export function dependancesParDefaut(): DependancesCli {
  return {
    configuration: lireConfiguration(),
    fetchFn: fetch,
    saisie: () => creerSaisie(process.stdin, process.stderr),
    ecrire: (texte) => process.stderr.write(`${texte}\n`),
    transport: () => new StdioServerTransport(),
  };
}

export const CODES_CONNEXION = {
  refus: 1,
  identifiants: 5,
  debit: 7,
  injoignable: 8,
} as const;

function codeRefusConnexion(erreur: unknown): number {
  if (!(erreur instanceof ErreurApi)) return CODES_CONNEXION.refus;
  if (erreur.status === 401) return CODES_CONNEXION.identifiants;
  if (erreur.status === 429) return CODES_CONNEXION.debit;
  if (erreur.status === 0 || erreur.status >= 500) {
    return CODES_CONNEXION.injoignable;
  }
  return CODES_CONNEXION.refus;
}

export async function executer(
  args: string[],
  deps: DependancesCli,
): Promise<number> {
  const { apiUrl, dossierSession } = deps.configuration;
  const auth = new Authentificateur(
    apiUrl,
    new SessionFichier(dossierSession),
    deps.fetchFn,
  );
  const commande = args[0] ?? 'serve';
  if (commande !== 'logout') await auth.revoquerEnAttente();
  if (commande === 'login') {
    const saisie = deps.saisie();
    try {
      const identifiant = await saisie.demander('Pseudo ou courriel : ', false);
      const motDePasse = await saisie.demander('Mot de passe : ', true);
      const utilisateur = await auth.connecter(identifiant, motDePasse);
      deps.ecrire(`Connecté à ${apiUrl} en tant que ${utilisateur.pseudo}.`);
      return 0;
    } catch (erreur) {
      deps.ecrire(messageErreur(erreur));
      return codeRefusConnexion(erreur);
    } finally {
      saisie.fermer();
    }
  }
  if (commande === 'logout') {
    if (await auth.deconnecter()) {
      deps.ecrire('Session Chatvardage fermée.');
      return 0;
    }
    deps.ecrire(
      'Session locale effacée, mais Chatvardage est injoignable : la révocation sera réessayée au prochain lancement.',
    );
    return 4;
  }
  if (commande === 'status') {
    const connecte = (await new SessionFichier(dossierSession).lire()) !== null;
    deps.ecrire(
      connecte
        ? `Session Chatvardage enregistrée (${apiUrl}).`
        : 'Aucune session Chatvardage : lance « chatvardage-mcp login ».',
    );
    return connecte ? 0 : 3;
  }
  if (commande === 'serve') {
    const api = new Chatvardage(new ClientApi(apiUrl, auth, deps.fetchFn));
    await creerServeurMcp(api).connect(deps.transport());
    deps.ecrire(`Serveur MCP Chatvardage prêt (${apiUrl}).`);
    return 0;
  }
  deps.ecrire(USAGE);
  return 2;
}
