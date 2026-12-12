import type { IConnectionInfo } from '@shared/types/database';
import type { McpTableRef } from '@shared/types/mcp';
import { prepareQualifiedSearch, prepareSearchText } from '@renderer/utils/searchText';

import type { SearchColumn, SearchTable, StructureGroup } from './types';

export const tableKey = ({ schema, table }: McpTableRef) => JSON.stringify([schema, table]);

export const indexStructure = (info: IConnectionInfo): StructureGroup[] => {
  const groups = new Map<string | undefined, SearchTable[]>();
  if (info.supports_schemas) {
    for (const schema of info.schemas ?? []) groups.set(schema, []);
  }
  for (const { table_name: table, table_schema, object_type } of info.tables) {
    if (object_type && object_type !== 'table') continue;
    const schema = info.supports_schemas ? table_schema || undefined : undefined;
    const ref = {
      table,
      schema,
      key: tableKey({ table, schema }),
      search: prepareSearchText(table),
    };
    const group = groups.get(schema);
    if (group) group.push(ref);
    else groups.set(schema, [ref]);
  }
  return [...groups].map(([schema, tables]) => ({
    schema,
    tables,
    search: prepareSearchText(schema ?? ''),
  }));
};

export const filterStructure = (
  groups: StructureGroup[],
  columnsByTable: ReadonlyMap<string, SearchColumn[]> | undefined,
  matches: ReturnType<typeof prepareQualifiedSearch>,
) =>
  groups.flatMap(({ schema, search, tables }) => {
    const matching = tables.flatMap((table) => {
      const matchingColumns = columnsByTable
        ?.get(table.key)
        ?.filter((column) => matches(column.name, schema, column.search, search.normalized));
      if (
        !matchingColumns?.length &&
        !matches(table.table, schema, table.search, search.normalized)
      )
        return [];
      return [matchingColumns?.length ? { ...table, matchingColumns } : table];
    });
    return matching.length || (schema && matches(schema, undefined, search))
      ? [{ schema, search, tables: matching }]
      : [];
  });
