import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { ErreurSession } from './api/erreurs';

export type Saisie = {
  demander: (question: string, masque: boolean) => Promise<string>;
  fermer: () => void;
};

export function creerSaisie(
  entree: NodeJS.ReadableStream & { isTTY?: boolean },
  sortie: NodeJS.WritableStream,
): Saisie {
  let muet = false;
  let ferme = false;
  const filtre = new Writable({
    write(morceau: Buffer, _encodage, suite) {
      if (!muet) sortie.write(morceau);
      suite();
    },
  });
  const lecteur = createInterface({
    input: entree,
    output: filtre,
    terminal: entree.isTTY === true,
  });
  const lignes: string[] = [];
  const attentes: {
    resoudre: (ligne: string) => void;
    rejeter: (erreur: Error) => void;
  }[] = [];
  lecteur.on('line', (ligne) => {
    const attente = attentes.shift();
    if (attente) attente.resoudre(ligne);
    else lignes.push(ligne);
  });
  lecteur.on('close', () => {
    ferme = true;
    for (const attente of attentes.splice(0)) {
      attente.rejeter(
        new ErreurSession('Saisie interrompue : identifiants non reçus.'),
      );
    }
  });

  const prochaineLigne = () =>
    new Promise<string>((resoudre, rejeter) => {
      const ligne = lignes.shift();
      if (ligne !== undefined) resoudre(ligne);
      else if (ferme)
        rejeter(
          new ErreurSession('Saisie interrompue : identifiants non reçus.'),
        );
      else attentes.push({ resoudre, rejeter });
    });

  return {
    async demander(question, masque) {
      sortie.write(question);
      muet = masque;
      try {
        const ligne = await prochaineLigne();
        return masque ? ligne : ligne.trim();
      } finally {
        muet = false;
        if (masque) sortie.write('\n');
      }
    },
    fermer() {
      lecteur.close();
    },
  };
}
