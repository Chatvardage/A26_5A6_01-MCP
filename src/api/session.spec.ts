import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SessionFichier } from './session';

const JETON = 'a'.repeat(64);

describe('SessionFichier', () => {
  let racine: string;
  beforeEach(async () => {
    racine = await mkdtemp(join(tmpdir(), 'cv-mcp-'));
  });
  afterEach(() => rm(racine, { recursive: true, force: true }));

  it('écrit le jeton de rafraîchissement seul, en 0600 dans un dossier 0700', async () => {
    const session = new SessionFichier(join(racine, 'sous', 'dossier'));
    await session.ecrire(JETON);
    expect(JSON.parse(await readFile(session.fichier, 'utf8'))).toEqual({
      refresh_token: JETON,
    });
    expect((await stat(session.fichier)).mode & 0o777).toBe(0o600);
    expect((await stat(join(racine, 'sous', 'dossier'))).mode & 0o777).toBe(
      0o700,
    );
    await expect(session.lire()).resolves.toBe(JETON);
  });

  it('fichier absent, illisible ou jeton mal formé : aucune session', async () => {
    const session = new SessionFichier(racine);
    await expect(session.lire()).resolves.toBeNull();
    await writeFile(session.fichier, '{pas du json');
    await expect(session.lire()).resolves.toBeNull();
    await writeFile(
      session.fichier,
      JSON.stringify({ refresh_token: 'court' }),
    );
    await expect(session.lire()).resolves.toBeNull();
    await writeFile(session.fichier, 'null');
    await expect(session.lire()).resolves.toBeNull();
  });

  it('effacer est idempotent', async () => {
    const session = new SessionFichier(racine);
    await session.ecrire(JETON);
    await session.effacer();
    await session.effacer();
    await expect(session.lire()).resolves.toBeNull();
  });

  it('garde les révocations en attente en 0600 et ignore un fichier invalide', async () => {
    const session = new SessionFichier(join(racine, 'neuf'));
    await expect(session.lireRevocations()).resolves.toEqual([]);
    await session.ecrireRevocations([JETON, 'court']);
    await expect(session.lireRevocations()).resolves.toEqual([JETON]);
    expect((await stat(session.fichierRevocations)).mode & 0o777).toBe(0o600);
    await writeFile(session.fichierRevocations, '{}');
    await expect(session.lireRevocations()).resolves.toEqual([]);
    await session.ecrireRevocations([]);
    await expect(stat(session.fichierRevocations)).rejects.toThrow();
  });
});
