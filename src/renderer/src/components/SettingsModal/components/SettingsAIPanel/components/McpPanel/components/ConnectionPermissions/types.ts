import type { McpTableRef } from '@shared/types/mcp';
import type { prepareSearchText } from '@renderer/utils/searchText';

type SearchText = ReturnType<typeof prepareSearchText>;
export type SearchColumn = { name: string; search: SearchText };
export type SearchTable = McpTableRef & {
  key: string;
  search: SearchText;
  matchingColumns?: SearchColumn[];
};
export type StructureGroup = { schema?: string; tables: SearchTable[]; search: SearchText };
