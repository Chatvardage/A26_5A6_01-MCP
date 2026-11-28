import { lireConfiguration } from './config';

describe('lireConfiguration', () => {
  it('par défaut : Gateway local et dossier de session dans ~/.config', () => {
    expect(lireConfiguration({}, '/home/alice')).toEqual({
      apiUrl: 'http://localhost:3000',
      dossierSession: '/home/alice/.config/chatvardage-mcp',
    });
  });

  it('lit les variables et normalise l’origine', () => {
    expect(
      lireConfiguration(
        {
          CHATVARDAGE_API_URL: ' https://api.example.test/ ',
          CHATVARDAGE_MCP_SESSION_DIR: ' /tmp/session ',
        },
        '/home/alice',
      ),
    ).toEqual({
      apiUrl: 'https://api.example.test',
      dossierSession: '/tmp/session',
    });
  });

  it.each([
    'pas une url',
    'ftp://api.example.test',
    'https://user:pass@api.example.test',
    'https://api.example.test/api',
    'https://api.example.test/?x=1',
    'https://api.example.test/#x',
  ])('refuse %s', (url) => {
    expect(() =>
      lireConfiguration({ CHATVARDAGE_API_URL: url }, '/home/alice'),
    ).toThrow('CHATVARDAGE_API_URL doit être une origine http(s)');
  });

  it('utilise le dossier personnel réel sans argument', () => {
    expect(lireConfiguration().dossierSession).toContain('chatvardage-mcp');
  });
});
