import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { McpConnectionAccess, McpTableRef } from '@shared/types/mcp';
import { getConnectionInfo, getTableColumns } from '../database/core';
import { getConnectionsSaved, getMcpAccess } from '../storage/store';

const identifier = z.string().min(1).max(512);
const denied = () => new Error('Recurso indisponível.');
const matchesTable = (a: McpTableRef, b: McpTableRef) =>
  a.table === b.table && a.schema === b.schema;

const isTableVisible = (access: McpConnectionAccess, ref: McpTableRef) =>
  (!ref.schema || !access.hiddenSchemas.includes(ref.schema)) &&
  !access.hiddenTables.some((hidden) => matchesTable(hidden, ref));

const page = (items: unknown[], offset: number) => ({
  items: items.slice(offset, offset + 100),
  nextOffset: items.length > offset + 100 ? offset + 100 : null,
});

export const createMcpServer = (isAuthorized: () => boolean) => {
  const server = new McpServer({ name: 'woodbox', version: '1.0.0' });
  const accessFor = (connectionId: string) => {
    if (!isAuthorized()) throw denied();
    const access = getMcpAccess().find((entry) => entry.connectionId === connectionId);
    if (access?.enabled !== true || !getConnectionsSaved().some(({ id }) => id === connectionId)) {
      throw denied();
    }
    return access;
  };

  const result = async (read: () => unknown | Promise<unknown>) => {
    try {
      const data = await read();
      if (!isAuthorized()) throw denied();
      return { content: [{ type: 'text' as const, text: JSON.stringify(data) }] };
    } catch {
      return {
        isError: true,
        content: [{ type: 'text' as const, text: 'Recurso indisponível.' }],
      };
    }
  };

  const annotations = { readOnlyHint: true };
  const offset = z
    .number()
    .int()
    .nonnegative()
    .max(Number.MAX_SAFE_INTEGER - 100)
    .optional();

  server.registerTool(
    'list_connections',
    {
      description: 'Lista conexões autorizadas pelo usuário, sem credenciais.',
      inputSchema: { offset },
      annotations,
    },
    ({ offset = 0 }) =>
      result(() => {
        const enabled = new Set(
          getMcpAccess()
            .filter((entry) => entry.enabled === true)
            .map((entry) => entry.connectionId),
        );
        return page(
          getConnectionsSaved()
            .filter(({ id }) => enabled.has(id))
            .map(({ id, description, dialect }) => ({ id, name: description, dialect })),
          offset,
        );
      }),
  );

  server.registerTool(
    'list_tables',
    {
      description: 'Lista tabelas visíveis em uma conexão autorizada.',
      inputSchema: { connectionId: identifier, offset },
      annotations,
    },
    ({ connectionId, offset = 0 }) =>
      result(async () => {
        accessFor(connectionId);
        const { tables } = await getConnectionInfo(connectionId);
        const access = accessFor(connectionId);
        return page(
          tables
            .filter(({ object_type }) => !object_type || object_type === 'table')
            .map(({ table_name: table, table_schema }) => ({
              table,
              schema: table_schema || undefined,
            }))
            .filter((ref) => isTableVisible(access, ref)),
          offset,
        );
      }),
  );

  server.registerTool(
    'get_table_schema',
    {
      description: 'Lista nomes e tipos das colunas visíveis em uma tabela autorizada.',
      inputSchema: {
        connectionId: identifier,
        schema: identifier.optional(),
        table: identifier,
        offset,
      },
      annotations,
    },
    ({ connectionId, schema, table, offset = 0 }) =>
      result(async () => {
        const ref = { schema, table };
        const visible = () => {
          const access = accessFor(connectionId);
          if (!isTableVisible(access, ref)) throw denied();
          return access;
        };
        visible();
        const { tables } = await getConnectionInfo(connectionId);
        if (
          !tables.some(
            ({ table_name, table_schema, object_type }) =>
              (!object_type || object_type === 'table') &&
              table_name === table &&
              (table_schema || undefined) === schema,
          )
        )
          throw denied();

        visible();
        const columns = await getTableColumns(connectionId, ref);
        const { hiddenColumns } = visible();
        const hidden = new Set(
          hiddenColumns.filter((entry) => matchesTable(entry, ref)).map((entry) => entry.column),
        );
        return page(
          columns
            .filter(({ column_name }) => !hidden.has(column_name))
            .map(({ column_name: name, data_type: type }) => ({ name, type })),
          offset,
        );
      }),
  );

  return server;
};
