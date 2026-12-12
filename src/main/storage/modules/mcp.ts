import Store from 'electron-store';
import type { McpAccessChange, McpConnectionAccess } from '@shared/types/mcp';

import { applyMcpAccessChanges } from '@shared/utils/mcpAccess';

export const initialValue = { type: 'array', default: [] } as const;

export const getModule = (store: Store<Record<string, unknown>>) => {
  const get = () => {
    const saved = store.get('mcp_access') as (Omit<McpConnectionAccess, 'hiddenSchemas'> & {
      hiddenSchemas?: string[];
    })[];
    return saved.map((entry) => ({ ...entry, hiddenSchemas: entry.hiddenSchemas ?? [] }));
  };

  const update = (changes: McpAccessChange[]) => {
    const updated = applyMcpAccessChanges(get(), changes);
    store.set('mcp_access', updated);
    return updated;
  };

  return { get, update };
};
