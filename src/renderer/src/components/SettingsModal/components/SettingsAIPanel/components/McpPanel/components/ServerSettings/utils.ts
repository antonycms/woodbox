import type { McpClient } from './types';

export function createClientConfig(client: McpClient, url: string, token?: string) {
  const authorization = token ? 'Bearer ' + token : undefined;
  if (client === 'codex') {
    return [
      '[mcp_servers.woodbox]',
      'url = ' + JSON.stringify(url),
      ...(authorization
        ? ['http_headers = { Authorization = ' + JSON.stringify(authorization) + ' }']
        : []),
    ].join('\n');
  }

  const server = {
    type: 'http',
    url,
    ...(authorization && { headers: { Authorization: authorization } }),
  };

  const config =
    client === 'http'
      ? server
      : client === 'vscode'
        ? { servers: { woodbox: server } }
        : { mcpServers: { woodbox: server } };
  return JSON.stringify(config, null, 2);
}

export const generateToken = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
