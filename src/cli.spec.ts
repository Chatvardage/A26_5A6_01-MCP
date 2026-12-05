import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { dependancesParDefaut, DependancesCli, executer, USAGE } from './cli';
import { ErreurSession } from './api/erreurs';
import { SessionFichier } from './api/session';
import { reponse } from './test-utils/fixtures';

const REFRESH = 'd'.repeat(64);

describe('cli', () => {
  let dossier: string;
  let ecrit: string[];
  let deps: DependancesCli;
  let fetchFn: jest.Mock;
  let saisie: { demander: jest.Mock; fermer: jest.Mock };

  beforeEach(async () => {
    dossier = await mkdtemp(join(tmpdir(), 'cv-cli-'));
    ecrit = [];
    fetchFn = jest.fn();
    saisie = {
      demander: jest
        .fn()
        .mockResolvedValueOnce('alice')
        .mockResolvedValueOnce('mot-de-passe-1'),
      fermer: jest.fn(),
    };
    deps = {
      configuration: { apiUrl: 'http://api', dossierSession: dossier },
      fetchFn,
      saisie: () => saisie,
      ecrire: (texte) => ecrit.push(texte),
      transport: jest.fn(),
    };
  });
  afterEach(() => rm(dossier, { recursive: true, force: true }));

  it('login : demande les identifiants (mot de passe masqué) et enregistre la session', async () => {
    fetchFn.mockResolvedValue(
      reponse(200, {
        jeton: 'jwt',
        refresh_token: REFRESH,
        utilisateur: { id: 'u1', pseudo: 'alice' },
      }),
    );
    await expect(executer(['login'], deps)).resolves.toBe(0);
    expect(saisie.demander).toHaveBeenNthCalledWith(
      1,
      'Pseudo ou courriel : ',
      false,
    );
    expect(saisie.demander).toHaveBeenNthCalledWith(2, 'Mot de passe : ', true);
    expect(saisie.fermer).toHaveBeenCalled();
    expect(ecrit).toEqual(['Connecté à http://api en tant que alice.']);
    await expect(new SessionFichier(dossier).lire()).resolves.toBe(REFRESH);
  });

  it('login refusé : message de l’API, code 1', async () => {
    fetchFn.mockResolvedValue(
      reponse(403, {
        erreur: 'courriel non vérifié',
        code: 'COURRIEL_NON_VERIFIE',
      }),
    );
    await expect(executer(['login'], deps)).resolves.toBe(1);
    expect(ecrit).toEqual(['courriel non vérifié']);
    expect(saisie.fermer).toHaveBeenCalled();
  });

  it.each([
    [401, 5],
    [429, 7],
    [503, 8],
  ])('login refusé par un HTTP %i : code %i', async (statut, code) => {
    fetchFn.mockResolvedValue(reponse(statut, { erreur: 'refus' }));
    await expect(executer(['login'], deps)).resolves.toBe(code);
  });

  it('login sans réseau : code 8', async () => {
    fetchFn.mockRejectedValue(new Error('réseau coupé'));
    await expect(executer(['login'], deps)).resolves.toBe(8);
    expect(ecrit).toEqual(['Chatvardage est injoignable pour le moment.']);
  });

  it('login avec saisie interrompue : message clair, code 1, sans appel réseau', async () => {
    saisie.demander
      .mockReset()
      .mockRejectedValue(
        new ErreurSession('Saisie interrompue : identifiants non reçus.'),
      );
    await expect(executer(['login'], deps)).resolves.toBe(1);
    expect(ecrit).toEqual(['Saisie interrompue : identifiants non reçus.']);
    expect(fetchFn).not.toHaveBeenCalled();
    expect(saisie.fermer).toHaveBeenCalled();
  });

  it('logout : efface la session', async () => {
    await new SessionFichier(dossier).ecrire(REFRESH);
    fetchFn.mockResolvedValue(reponse(204));
    await expect(executer(['logout'], deps)).resolves.toBe(0);
    await expect(new SessionFichier(dossier).lire()).resolves.toBeNull();
    expect(ecrit).toEqual(['Session Chatvardage fermée.']);
  });

  it('logout hors réseau : code 4, puis révocation réessayée au lancement suivant', async () => {
    await new SessionFichier(dossier).ecrire(REFRESH);
    fetchFn.mockRejectedValueOnce(new Error('réseau'));
    await expect(executer(['logout'], deps)).resolves.toBe(4);
    await expect(new SessionFichier(dossier).lire()).resolves.toBeNull();
    expect(ecrit[0]).toContain('révocation sera réessayée');
    await expect(
      new SessionFichier(dossier).lireRevocations(),
    ).resolves.toEqual([REFRESH]);
    fetchFn.mockResolvedValueOnce(reponse(204));
    await expect(executer(['status'], deps)).resolves.toBe(3);
    expect(JSON.parse(fetchFn.mock.calls[1][1].body)).toEqual({
      refresh_token: REFRESH,
    });
    await expect(
      new SessionFichier(dossier).lireRevocations(),
    ).resolves.toEqual([]);
  });

  it('status : code 0 avec une session, 3 sans', async () => {
    await expect(executer(['status'], deps)).resolves.toBe(3);
    await new SessionFichier(dossier).ecrire(REFRESH);
    await expect(executer(['status'], deps)).resolves.toBe(0);
    expect(ecrit).toEqual([
      'Aucune session Chatvardage : lance « chatvardage-mcp login ».',
      'Session Chatvardage enregistrée (http://api).',
    ]);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('serve (par défaut) : branche le serveur MCP sur le transport', async () => {
    const [cote, serveurCote] = InMemoryTransport.createLinkedPair();
    deps.transport = () => serveurCote;
    await expect(executer([], deps)).resolves.toBe(0);
    const client = new Client({ name: 't', version: '1' });
    await client.connect(cote);
    expect((await client.listTools()).tools).toHaveLength(12);
    expect(ecrit[0]).toContain('Serveur MCP Chatvardage prêt');
    await client.close();
  });

  it('commande inconnue : usage, code 2', async () => {
    await expect(executer(['aide'], deps)).resolves.toBe(2);
    expect(ecrit).toEqual([USAGE]);
  });

  it('dépendances par défaut : stdio, stderr et configuration de l’environnement', () => {
    const ecrire = jest.spyOn(process.stderr, 'write').mockReturnValue(true);
    const defaut = dependancesParDefaut();
    expect(defaut.configuration.apiUrl).toMatch(/^https?:\/\//);
    expect(defaut.fetchFn).toBe(fetch);
    expect(defaut.transport().constructor.name).toBe('StdioServerTransport');
    defaut.ecrire('bonjour');
    expect(ecrire).toHaveBeenCalledWith('bonjour\n');
    const saisieDefaut = defaut.saisie();
    expect(typeof saisieDefaut.demander).toBe('function');
    saisieDefaut.fermer();
    ecrire.mockRestore();
  });
});
