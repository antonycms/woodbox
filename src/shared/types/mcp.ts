export interface McpTableRef {
  schema?: string;
  table: string;
}

export interface McpConnectionAccess {
  connectionId: string;
  enabled: boolean;
  hiddenSchemas: string[];
  hiddenTables: McpTableRef[];
  hiddenColumns: (McpTableRef & { column: string })[];
}

export type McpAccessChange =
  | { kind: 'connection'; connectionId: string; allowed: boolean }
  | { kind: 'schema'; connectionId: string; schema: string; allowed: boolean }
  | (McpTableRef & { kind: 'table'; connectionId: string; allowed: boolean })
  | (McpTableRef & { kind: 'column'; connectionId: string; allowed: boolean; column: string });

export interface McpServerSettings {
  port: number;
  token?: string;
}

export type StartMcpRequest = { port: number } & (
  | { auth: 'token'; token: string }
  | { auth: 'none' }
);

export type McpStatus =
  | { running: false }
  | { running: true; port: number; url: string; token?: string };
