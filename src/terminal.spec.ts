import { PassThrough } from 'node:stream';
import { ErreurSession } from './api/erreurs';
import { creerSaisie } from './terminal';

function terminal(tty: boolean) {
  const entree = Object.assign(new PassThrough(), { isTTY: tty });
  const sortie = new PassThrough();
  let affiche = '';
  sortie.on('data', (morceau: Buffer) => (affiche += morceau.toString()));
  return { entree, sortie, affiche: () => affiche };
}

describe('creerSaisie', () => {
  it('entrée redirigée : les deux lignes arrivent d’un coup, rien n’est répété, le mot de passe garde ses espaces', async () => {
    const t = terminal(false);
    const saisie = creerSaisie(t.entree, t.sortie);
    t.entree.write('  alice  \n secret-123 \n');
    await expect(saisie.demander('Pseudo : ', false)).resolves.toBe('alice');
    await expect(saisie.demander('Mot de passe : ', true)).resolves.toBe(
      ' secret-123 ',
    );
    saisie.fermer();
    expect(t.affiche()).toBe('Pseudo : Mot de passe : \n');
  });

  it('terminal : la saisie du mot de passe n’est jamais affichée', async () => {
    const t = terminal(true);
    const saisie = creerSaisie(t.entree, t.sortie);
    const pseudo = saisie.demander('Pseudo : ', false);
    t.entree.write('alice\r');
    await expect(pseudo).resolves.toBe('alice');
    const motDePasse = saisie.demander('Mot de passe : ', true);
    t.entree.write('secret-123\r');
    await expect(motDePasse).resolves.toBe('secret-123');
    saisie.fermer();
    expect(t.affiche()).toContain('alice');
    expect(t.affiche()).not.toContain('secret');
  });

  it('entrée fermée avant la réponse : erreur de session', async () => {
    const t = terminal(false);
    const saisie = creerSaisie(t.entree, t.sortie);
    const attente = saisie.demander('Pseudo : ', false);
    t.entree.end();
    await expect(attente).rejects.toBeInstanceOf(ErreurSession);
    await expect(saisie.demander('Mot de passe : ', true)).rejects.toThrow(
      'Saisie interrompue',
    );
  });
});
