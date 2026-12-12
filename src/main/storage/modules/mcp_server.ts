import type Store from 'electron-store';
import type { McpServerSettings, StartMcpRequest } from '@shared/types/mcp';
import { decodeSecret, encodeSecret } from '../secret';

const key = 'mcp_server';
const defaults: SavedSettings = { port: 37148 };
type SavedSettings = { port: number; encryptedToken?: string };

export const initialValue = {
  type: 'object',
  default: defaults,
  properties: {
    port: { type: 'integer', minimum: 1, maximum: 65535 },
    // Accept settings written before the start form replaced the authentication selector.
    auth: { enum: ['generated', 'custom', 'none'] },
    encryptedToken: { type: 'string' },
  },
  required: ['port'],
  additionalProperties: false,
} as const;

export const getModule = (store: Store<Record<string, unknown>>) => ({
  get(): McpServerSettings {
    const { port, encryptedToken } = (store.get(key) as SavedSettings | undefined) ?? defaults;
    return { port, token: encryptedToken ? decodeSecret(store, encryptedToken) : undefined };
  },
  save(request: StartMcpRequest) {
    const { port } = request;
    const encryptedToken =
      request.auth === 'token' ? encodeSecret(store, request.token) : undefined;
    store.set(key, encryptedToken ? { port, encryptedToken } : { port });
  },
});
