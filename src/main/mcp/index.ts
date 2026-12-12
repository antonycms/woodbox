import addListener from '../utils/addListener';
import { emitEvent } from '../utils/emitEvent';
import {
  getConnectionsSaved,
  getMcpAccess,
  mcpServerSettings,
  updateMcpAccess,
} from '../storage/store';
import { getMcpStatus, startMcp, stopMcp } from './service';

addListener('@get:mcp_status', getMcpStatus);
let lifecycle = Promise.resolve();

const serialize = <T>(operation: () => Promise<T>) => {
  const result = lifecycle.then(operation);
  lifecycle = result.then(
    () => {},
    () => {},
  );
  return result;
};

addListener('@post:start_mcp', (request) =>
  serialize(async () => {
    const current = getMcpStatus();
    if (current.running) return current;
    const status = await startMcp(request);
    try {
      mcpServerSettings.save(request);
      emitEvent('@event:mcp_status_changed', true);
      return status;
    } catch (error) {
      await stopMcp();
      throw error;
    }
  }),
);
addListener('@post:stop_mcp', () =>
  serialize(async () => {
    const status = await stopMcp();
    emitEvent('@event:mcp_status_changed', false);
    return status;
  }),
);
addListener('@get:mcp_settings', mcpServerSettings.get);
addListener('@get:mcp_access', getMcpAccess);
addListener('@post:update_mcp_access', (changes) => {
  const saved = new Set(getConnectionsSaved().map(({ id }) => id));
  if (changes.some(({ connectionId }) => !saved.has(connectionId))) {
    throw new Error('Conexão não encontrada.');
  }
  return updateMcpAccess(changes);
});
