import { timingSafeEqual } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { McpStatus, StartMcpRequest } from '@shared/types/mcp';
import { createMcpServer } from './tools';

const host = '127.0.0.1';
const maxBodyBytes = 32 * 1024;
const maxRequests = 8;
let runtime: { server: Server; port: number; url: string; token?: string } | undefined;
let starting: Promise<McpStatus> | undefined;

export const getMcpStatus = (): McpStatus =>
  runtime?.server.listening
    ? { running: true, port: runtime.port, url: runtime.url, token: runtime.token }
    : { running: false };

export const startMcp = (request: StartMcpRequest): Promise<McpStatus> => {
  if (starting) return starting;
  if (runtime) return Promise.resolve(getMcpStatus());

  const { port } = request;
  const authority = host + ':' + port;
  const token = request.auth === 'token' ? request.token : undefined;
  const expected = token !== undefined ? Buffer.from('Bearer ' + token) : undefined;
  const authorized = () => runtime?.server === server && server.listening;
  let active = 0;

  const server = createServer(
    { requestTimeout: 10_000, headersTimeout: 5_000 },
    async (req, res) => {
      const reject = (status: number) => {
        res.writeHead(status, { Connection: 'close' }).end();
      };
      if (req.headers.host !== authority || req.headers.origin !== undefined) return reject(403);
      if (req.url !== '/mcp') return reject(404);

      const provided = Buffer.from(req.headers.authorization ?? '');
      if (
        !authorized() ||
        (expected && (provided.length !== expected.length || !timingSafeEqual(provided, expected)))
      ) {
        return reject(401);
      }
      if (req.method !== 'POST') {
        res.writeHead(405, { Allow: 'POST', Connection: 'close' }).end();
        return;
      }

      if (active >= maxRequests) return reject(429);
      if (Number(req.headers['content-length']) > maxBodyBytes) return reject(413);
      active++;

      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
        enableJsonResponse: true,
      });
      const mcp = createMcpServer(authorized);
      res.once('close', () => {
        void mcp.close();
      });

      try {
        const chunks: Buffer[] = [];
        let size = 0;
        for await (const chunk of req.iterator({ destroyOnReturn: false })) {
          size += chunk.length;
          if (size > maxBodyBytes) return reject(413);
          chunks.push(chunk);
        }
        let body: unknown;
        try {
          body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        } catch {
          return reject(400);
        }
        if (!authorized()) return reject(401);
        await mcp.connect(transport);
        await transport.handleRequest(req, res, body);
      } catch {
        if (!res.headersSent) reject(500);
        else res.destroy();
      } finally {
        active--;
      }
    },
  );

  runtime = { server, port, token, url: 'http://' + authority + '/mcp' };
  starting = new Promise<McpStatus>((resolve, reject) => {
    server.once('error', () => {
      if (runtime?.server === server) runtime = undefined;
      reject(new Error('Não foi possível iniciar o servidor MCP na porta ' + port + '.'));
    });
    server.listen(port, host, () => resolve(getMcpStatus()));
  }).finally(() => {
    starting = undefined;
  });
  return starting;
};

export const stopMcp = async (): Promise<McpStatus> => {
  if (starting) await starting.catch(() => {});
  const current = runtime;
  runtime = undefined;
  if (current) {
    await new Promise<void>((resolve) => {
      current.server.close(() => resolve());
      current.server.closeAllConnections();
    });
  }
  return getMcpStatus();
};
