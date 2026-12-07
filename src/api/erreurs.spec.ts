import {
  ErreurApi,
  ErreurResolution,
  ErreurSession,
  messageDepuisCorps,
  messageErreur,
  messageHttp,
} from './erreurs';

describe('erreurs', () => {
  it('lit message ou erreur dans le corps', () => {
    expect(messageDepuisCorps({ message: 'Rôle introuvable' })).toBe(
      'Rôle introuvable',
    );
    expect(messageDepuisCorps({ erreur: 'compte suspendu' })).toBe(
      'compte suspendu',
    );
    expect(messageDepuisCorps({ message: ['a', 'b'] })).toBe('a ; b');
    expect(messageDepuisCorps({ message: [] })).toBeNull();
    expect(messageDepuisCorps({ message: [1] })).toBeNull();
    expect(messageDepuisCorps({ message: '  ' })).toBeNull();
    expect(messageDepuisCorps('texte')).toBeNull();
    expect(messageDepuisCorps(null)).toBeNull();
  });

  it('message HTTP : jamais le détail d’une erreur serveur', () => {
    expect(messageHttp(500, { message: 'stack interne' })).toBe(
      'Chatvardage a rencontré une erreur. Réessaie plus tard.',
    );
    expect(messageHttp(429, null)).toContain('Trop de requêtes');
    expect(
      messageHttp(403, { message: 'Ce rôle est au-dessus du vôtre' }),
    ).toBe('Ce rôle est au-dessus du vôtre');
    expect(messageHttp(404, null)).toBe('Élément introuvable.');
    expect(messageHttp(418, null)).toBe('Requête refusée (HTTP 418).');
  });

  it('messageErreur selon le type', () => {
    expect(messageErreur(new ErreurApi(429, 'Trop', '30'))).toBe(
      'Trop (réessayer dans 30 s)',
    );
    expect(messageErreur(new ErreurApi(403, 'Refusé'))).toBe('Refusé');
    expect(messageErreur(new ErreurSession())).toContain(
      'chatvardage-mcp login',
    );
    expect(messageErreur(new ErreurResolution('Introuvable'))).toBe(
      'Introuvable',
    );
    expect(messageErreur(new Error('secret interne'))).toBe(
      'Erreur inattendue du serveur MCP.',
    );
  });

  it('noms des classes', () => {
    expect(new ErreurApi(400, 'x').name).toBe('ErreurApi');
    expect(new ErreurSession('y').name).toBe('ErreurSession');
    expect(new ErreurResolution('z').name).toBe('ErreurResolution');
  });
});
