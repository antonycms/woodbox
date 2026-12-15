import type { IRunExplainResult } from './databaseExplain';
import type { PrepareStructureDdlRequest, PreparedStructureDdl } from './databaseDdl';
import type * as Connections from './connections';
import type * as Workspace from './workspace';
import type * as Database from './database';
import type { ColumnGridData } from './databaseStructure';
import type * as Imports from './imports';
import type * as AI from './ai';
import type { McpAccessChange, McpConnectionAccess, McpServerSettings, McpStatus, StartMcpRequest } from './mcp';
import type * as Bridge from './reactNativeBridge';
import type * as Compare from './databaseCompare';
import type * as Updates from './updates';
import type { SaveRowChangesResult, RowChangesIntent } from './rowChanges';

export type Unsubscribe = () => void;

type TableFilters = { table: string; schema?: string };

export interface WoodboxApi {
  connections: {
    list: () => Promise<Connections.IConnectionPublic[]>;
    get: (id: string) => Promise<Connections.IConnectionPublic | undefined>;
    add: (data: Connections.IConnectionInput) => Promise<void>;
    edit: (id: string, data: Connections.IConnectionCreateInput) => Promise<void>;
    remove: (id: string) => Promise<void>;
    test: (data: Connections.IConnectionTestInput) => Promise<void>;
    close: (id: string) => Promise<void>;
    getInfo: (id: string) => Promise<Database.IConnectionInfo | null>;
    previewImport: (params: Imports.IImportConnectionsParams) => Promise<Imports.IImportConnectionsPreview>;
    import: (params: Imports.IImportConnectionsParams) => Promise<Imports.IImportConnectionsResult>;
  };
  projects: {
    list: () => Promise<Workspace.IProject[]>;
    add: (data: Workspace.IProject) => Promise<void>;
    edit: (id: string, data: Workspace.IProject) => Promise<void>;
    remove: (id: string) => Promise<void>;
    export: (params: Imports.IExportProjectsParams) => Promise<Imports.IExportProjectsResult>;
  };
  scripts: {
    list: () => Promise<Workspace.IScriptMetadata[]>;
    getContent: (id: string) => Promise<string>;
    add: (data: Workspace.IScriptMetadata) => Promise<void>;
    edit: (id: string, data: Partial<Workspace.IScript>) => Promise<void>;
    remove: (id: string) => Promise<void>;
  };
  snippets: {
    list: () => Promise<Workspace.ISnippet[]>;
    add: (data: Workspace.ISnippet) => Promise<void>;
    edit: (id: string, data: Workspace.ISnippet) => Promise<void>;
    remove: (id: string) => Promise<void>;
  };
  mcp: {
    getStatus(): Promise<McpStatus>;
    onStatusChanged(callback: (running: boolean) => void): () => void;
    getSettings(): Promise<McpServerSettings>;
    start(request: StartMcpRequest): Promise<McpStatus>;
    stop(): Promise<McpStatus>;
    getAccess(): Promise<McpConnectionAccess[]>;
    updateAccess(changes: McpAccessChange[]): Promise<McpConnectionAccess[]>;
  };
  aiProviders: {
    list: () => Promise<AI.IAIProviderPublic[]>;
    add: (data: AI.IAIProviderInput) => Promise<void>;
    edit: (id: string, data: AI.IAIProviderInput) => Promise<void>;
    remove: (id: string) => Promise<void>;
    test: (data: AI.IAIProviderInput) => Promise<boolean>;
  };
  aiChats: {
    list: () => Promise<AI.IAIChat[]>;
    add: (data: AI.IAIChatInput) => Promise<AI.IAIChat>;
    edit: (id: string, data: AI.IAIChatPatch) => Promise<void>;
    remove: (id: string) => Promise<void>;
    appendMessages: (id: string, data: AI.IAIChatAppendMessagesInput) => Promise<void>;
    readImage: (image: Omit<AI.IAIChatImage, 'data'>) => Promise<string>;
    sendMessage: (data: AI.IAIChatRequest) => Promise<AI.IAIChatResponse>;
    cancelMessage: (requestId: string) => Promise<boolean>;
    onActivity: (listener: (event: AI.IAIChatActivityEvent) => void) => Unsubscribe;
  };
  codex: {
    getAccount: () => Promise<AI.ICodexChatGPTAccount>;
    startLogin: () => Promise<AI.ICodexChatGPTLoginStart>;
    logout: () => Promise<void>;
  };
  reactNativeBridge: {
    getStatus: () => Promise<Bridge.ReactNativeBridgeConnectionStatus>;
    getSessions: () => Promise<Bridge.ReactNativeBridgeSessionInfo[]>;
    start: (source?: string, options?: { host?: string; port?: number }) => Promise<Bridge.ReactNativeBridgeConnectionStatus>;
    stop: (source?: string) => Promise<void>;
    onEvent: (listener: (data: Bridge.ReactNativeBridgeEvent) => void) => Unsubscribe;
    onSessionConnected: (listener: (data: Bridge.ReactNativeBridgeSessionInfo[]) => void) => Unsubscribe;
    onSessionDisconnected: (listener: (data: Bridge.ReactNativeBridgeSessionInfo[]) => void) => Unsubscribe;
  };
  database: {
    getDialects: () => Promise<Database.IDatabaseDialectInfo[]>;
    readInitialWhere: (connectionId: string, request: Database.ReadInitialWhereRequest) => Promise<Database.ReadInitialWhereResult>;
    prepareInitialWhere: (connectionId: string, request: Database.PrepareInitialWhereRequest) => Promise<Database.PreparedInitialWhere>;
    getTableData: (connectionId: string, params: Database.IParamsGetTableData) => Promise<Database.IDataTable>;
    getTableRowsCount: (connectionId: string, params: Database.IParamsGetTableRowsCount) => Promise<number>;
    getQueryRowsCount: (connectionId: string, sql: string, sessionId?: string) => Promise<number>;
    getExportPreview: (connectionId: string, params: Pick<Database.IExportDataParams, 'source' | 'querySessionId'>) => Promise<Database.IExportDataPreview>;
    getTableColumns: (connectionId: string, filters: TableFilters) => Promise<Database.IColumnInfo[]>;
    getColumnGridData: (connectionId: string, filters: TableFilters) => Promise<ColumnGridData>;
    prepareInsertDml: (request: Database.PrepareInsertDmlRequest) => Promise<string>;
    prepareStructureDdl: (request: PrepareStructureDdlRequest) => Promise<PreparedStructureDdl>;
    getColumnTypes: (connectionId: string) => Promise<Database.ColumnTypeSuggestionsResult>;
    getTableReferences: (connectionId: string, filters: TableFilters) => Promise<Database.IColumnReferenceInfo[]>;
    getTableUsedAsReference: (connectionId: string, filters: TableFilters) => Promise<Database.IColumnReferenceInfo[]>;
    getTableRestrictions: (connectionId: string, filters: TableFilters) => Promise<Database.IColumnRestrictionsInfo[]>;
    getTableDefinition: (connectionId: string, filters: TableFilters) => Promise<{ definition: string }[]>;
    getTableIndexes: (connectionId: string, filters: TableFilters) => Promise<Database.IIndexInfo[]>;
    getTableTriggers: (connectionId: string, filters: TableFilters) => Promise<Database.ITriggerInfo[]>;
    getFunctionDefinition: (connectionId: string, filters: { schema: string; functionName: string; functionIdentityArguments?: string }) => Promise<{ definition: string }[]>;
    executeObjectCommand: (connectionId: string, command: Database.DatabaseObjectCommand) => Promise<void>;
    runSql: (connectionId: string, sql: string, options?: Database.IOptionsRunSql) => Promise<Database.IRunSqlResult[]>;
    onQueryTransaction: (listener: (state: Database.QueryTransactionState) => void) => Unsubscribe;
    finishQueryTransaction: (sessionId: string, revision: number, command: Database.QueryTransactionCommand) => Promise<Database.FinishQueryTransactionResult>;
    closeQuerySession: (sessionId: string, seal?: boolean) => Promise<void>;
    saveRowChanges: (connectionId: string, intent: RowChangesIntent, sessionId?: string) => Promise<SaveRowChangesResult>;
    runExplainSql: (connectionId: string, sql: string, options?: Pick<Database.IOptionsRunSql, 'queryExecutionId' | 'querySessionId'>) => Promise<IRunExplainResult[]>;
    cancelExport: (connectionId: string, exportId: string) => Promise<boolean>;
    onExportProgress: (listener: (progress: Database.IExportProgress) => void) => Unsubscribe;
    exportData: (connectionId: string, params: Database.IExportDataParams) => Promise<Database.IExportDataResult>;
    cancelImport: (connectionId: string, importId: string) => Promise<boolean>;
    onImportProgress: (listener: (progress: Database.IImportProgress) => void) => Unsubscribe;
    importTableData: (connectionId: string, params: Database.IImportTableDataParams) => Promise<Database.IImportTableDataResult>;
    cancelRunSql: (connectionId: string, queryExecutionId: string) => Promise<boolean>;
    getServerOutput: (connectionId: string) => Promise<Database.IServerOutputMessage[]>;
    clearServerOutput: (connectionId: string) => Promise<void>;
    getProcessList: (connectionId: string) => Promise<Database.IDatabaseProcess[]>;
    cancelProcess: (connectionId: string, pid: string | number) => Promise<boolean>;
    compare: (params: Compare.DatabaseCompareParams) => Promise<Compare.DatabaseCompareResult>;
    onServerOutput: (listener: (data: Database.IServerOutputMessage) => void) => Unsubscribe;
  };
  dialogs: {
    selectSqliteFile: () => Promise<string | null>;
    selectDbeaverExportFile: () => Promise<string | null>;
    selectProjectImportFile: (format: Imports.ProjectImportFormat) => Promise<string | null>;
    selectProjectExportFile: (format: Imports.ProjectExportFormat) => Promise<string | null>;
    selectSslFile: () => Promise<string | null>;
    selectSshKey: () => Promise<string | null>;
  };
  updates: {
    ignore: (version: string) => Promise<void>;
    onIgnored: (listener: (version: string) => void) => Unsubscribe;
    download: () => Promise<void>;
    quitAndInstall: () => Promise<void>;
    onAvailable: (listener: (data: Updates.UpdateAvailablePayload) => void) => Unsubscribe;
    onProgress: (listener: (data: Updates.UpdateProgressPayload) => void) => Unsubscribe;
    onDownloaded: (listener: (data: Updates.UpdateAvailablePayload) => void) => Unsubscribe;
    onError: (listener: (data: { message: string }) => void) => Unsubscribe;
  };
}
