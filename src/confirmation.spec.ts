import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { demanderConfirmation } from './confirmation';

const mcp = (elicitation: boolean, reponse?: unknown) =>
  ({
    server: {
      getClientCapabilities: () =>
        elicitation ? { elicitation: {} } : undefined,
      elicitInput: jest.fn().mockResolvedValue(reponse),
    },
  }) as unknown as McpServer;

describe('demanderConfirmation', () => {
  it('client avec elicitation : demande à l’utilisateur et ignore confirm', async () => {
    const serveur = mcp(true, {
      action: 'accept',
      content: { confirmer: true },
    });
    await expect(
      demanderConfirmation(serveur, 'Supprimer ?', false),
    ).resolves.toBe('confirme');
    expect(serveur.server.elicitInput).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Supprimer ?' }),
    );
    await expect(
      demanderConfirmation(
        mcp(true, { action: 'accept', content: { confirmer: false } }),
        'm',
        true,
      ),
    ).resolves.toBe('refuse');
    await expect(
      demanderConfirmation(mcp(true, { action: 'decline' }), 'm', true),
    ).resolves.toBe('refuse');
  });

  it('client sans elicitation : exige confirm: true', async () => {
    await expect(demanderConfirmation(mcp(false), 'm', true)).resolves.toBe(
      'confirme',
    );
    await expect(
      demanderConfirmation(mcp(false), 'm', undefined),
    ).resolves.toBe('requis');
  });
});
