import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

export type Decision = 'confirme' | 'refuse' | 'requis';

export async function demanderConfirmation(
  mcp: McpServer,
  message: string,
  confirmeDansAppel: boolean | undefined,
): Promise<Decision> {
  if (mcp.server.getClientCapabilities()?.elicitation) {
    const reponse = await mcp.server.elicitInput({
      message,
      requestedSchema: {
        type: 'object',
        properties: {
          confirmer: {
            type: 'boolean',
            title: 'Confirmer',
            description: message,
          },
        },
        required: ['confirmer'],
      },
    });
    return reponse.action === 'accept' && reponse.content?.confirmer === true
      ? 'confirme'
      : 'refuse';
  }
  return confirmeDansAppel === true ? 'confirme' : 'requis';
}
