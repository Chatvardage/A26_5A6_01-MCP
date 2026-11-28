import { chmod, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const FORMAT_JETON = /^[0-9a-f]{64}$/;

export class SessionFichier {
  constructor(private readonly dossier: string) {}

  get fichier(): string {
    return join(this.dossier, 'session.json');
  }

  async lire(): Promise<string | null> {
    try {
      const brut = JSON.parse(await readFile(this.fichier, 'utf8')) as {
        refresh_token?: unknown;
      };
      return typeof brut?.refresh_token === 'string' &&
        FORMAT_JETON.test(brut.refresh_token)
        ? brut.refresh_token
        : null;
    } catch {
      return null;
    }
  }

  async ecrire(refreshToken: string): Promise<void> {
    await mkdir(this.dossier, { recursive: true, mode: 0o700 });
    await chmod(this.dossier, 0o700);
    await writeFile(
      this.fichier,
      JSON.stringify({ refresh_token: refreshToken }),
      { mode: 0o600 },
    );
    await chmod(this.fichier, 0o600);
  }

  async effacer(): Promise<void> {
    await rm(this.fichier, { force: true });
  }

  get fichierRevocations(): string {
    return join(this.dossier, 'revocations.json');
  }

  async lireRevocations(): Promise<string[]> {
    try {
      const brut = JSON.parse(
        await readFile(this.fichierRevocations, 'utf8'),
      ) as unknown;
      return Array.isArray(brut)
        ? brut.filter(
            (jeton): jeton is string =>
              typeof jeton === 'string' && FORMAT_JETON.test(jeton),
          )
        : [];
    } catch {
      return [];
    }
  }

  async ecrireRevocations(jetons: string[]): Promise<void> {
    if (jetons.length === 0) {
      await rm(this.fichierRevocations, { force: true });
      return;
    }
    await mkdir(this.dossier, { recursive: true, mode: 0o700 });
    await chmod(this.dossier, 0o700);
    await writeFile(this.fichierRevocations, JSON.stringify(jetons), {
      mode: 0o600,
    });
    await chmod(this.fichierRevocations, 0o600);
  }
}
