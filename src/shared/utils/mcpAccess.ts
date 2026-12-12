import type { McpAccessChange, McpConnectionAccess } from '../types/mcp';

export const applyMcpAccessChanges = (
  accessEntries: McpConnectionAccess[],
  changes: McpAccessChange[],
): McpConnectionAccess[] => {
  const current = new Map(accessEntries.map((access) => [access.connectionId, access]));
  const grouped = new Map<string, McpAccessChange[]>();
  for (const change of changes) {
    const group = grouped.get(change.connectionId);
    if (group) group.push(change);
    else grouped.set(change.connectionId, [change]);
  }

  for (const [connectionId, group] of grouped) {
    const access = current.get(connectionId);
    let enabled = access?.enabled ?? false;
    const schemas = new Set(access?.hiddenSchemas);
    const tables = new Map(
      access?.hiddenTables.map((ref) => [JSON.stringify([ref.schema, ref.table]), ref]),
    );
    const columns = new Map(
      access?.hiddenColumns.map((ref) => [
        JSON.stringify([ref.schema, ref.table, ref.column]),
        ref,
      ]),
    );
    for (const change of group) {
      switch (change.kind) {
        case 'connection':
          enabled = change.allowed;
          break;
        case 'schema':
          if (change.allowed) schemas.delete(change.schema);
          else schemas.add(change.schema);
          break;
        case 'table': {
          const { schema, table } = change;
          const key = JSON.stringify([schema, table]);
          if (change.allowed) tables.delete(key);
          else tables.set(key, { schema, table });
          break;
        }
        case 'column': {
          const { schema, table, column } = change;
          const key = JSON.stringify([schema, table, column]);
          if (change.allowed) columns.delete(key);
          else columns.set(key, { schema, table, column });
          break;
        }
      }
    }
    current.set(connectionId, {
      connectionId,
      enabled,
      hiddenSchemas: [...schemas],
      hiddenTables: [...tables.values()],
      hiddenColumns: [...columns.values()],
    });
  }

  return [...current.values()];
};
