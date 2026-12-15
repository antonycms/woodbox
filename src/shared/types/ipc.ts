import type { WoodboxApi } from './api';

export interface IpcRequests {
  '@get:config_connections_saved': WoodboxApi['connections']['list'];
  '@get:config_connection_saved': WoodboxApi['connections']['get'];
  '@post:config_connections_saved': WoodboxApi['connections']['add'];
  '@post:update_config_connection_saved': WoodboxApi['connections']['edit'];
  '@delete:config_connection_saved': WoodboxApi['connections']['remove'];
  '@get:test_connection': WoodboxApi['connections']['test'];
  '@get:close_connection': WoodboxApi['connections']['close'];
  '@get:connection_info': WoodboxApi['connections']['getInfo'];
  '@post:preview_import_connections_from_source': WoodboxApi['connections']['previewImport'];
  '@post:import_connections_from_source': WoodboxApi['connections']['import'];
  '@get:projects': WoodboxApi['projects']['list'];
  '@post:projects': WoodboxApi['projects']['add'];
  '@post:update_project': WoodboxApi['projects']['edit'];
  '@delete:project': WoodboxApi['projects']['remove'];
  '@post:export_projects': WoodboxApi['projects']['export'];
  '@get:scripts_meta': WoodboxApi['scripts']['list'];
  '@get:script_content': WoodboxApi['scripts']['getContent'];
  '@post:scripts': WoodboxApi['scripts']['add'];
  '@post:update_script': WoodboxApi['scripts']['edit'];
  '@delete:script': WoodboxApi['scripts']['remove'];
  '@get:snippets': WoodboxApi['snippets']['list'];
  '@post:snippets': WoodboxApi['snippets']['add'];
  '@post:update_snippet': WoodboxApi['snippets']['edit'];
  '@delete:snippet': WoodboxApi['snippets']['remove'];
  '@get:mcp_settings': WoodboxApi['mcp']['getSettings'];
  '@get:mcp_status': WoodboxApi['mcp']['getStatus'];
  '@post:start_mcp': WoodboxApi['mcp']['start'];
  '@post:stop_mcp': WoodboxApi['mcp']['stop'];
  '@get:mcp_access': WoodboxApi['mcp']['getAccess'];
  '@post:update_mcp_access': WoodboxApi['mcp']['updateAccess'];
  '@get:ai_providers': WoodboxApi['aiProviders']['list'];
  '@post:ai_providers': WoodboxApi['aiProviders']['add'];
  '@post:update_ai_provider': WoodboxApi['aiProviders']['edit'];
  '@delete:ai_provider': WoodboxApi['aiProviders']['remove'];
  '@post:test_ai_provider': WoodboxApi['aiProviders']['test'];
  '@get:ai_chats': WoodboxApi['aiChats']['list'];
  '@post:ai_chats': WoodboxApi['aiChats']['add'];
  '@post:update_ai_chat': WoodboxApi['aiChats']['edit'];
  '@delete:ai_chat': WoodboxApi['aiChats']['remove'];
  '@post:append_ai_chat_messages': WoodboxApi['aiChats']['appendMessages'];
  '@get:ai_chat_image': WoodboxApi['aiChats']['readImage'];
  '@post:ai_chat_message': WoodboxApi['aiChats']['sendMessage'];
  '@post:cancel_ai_chat_message': WoodboxApi['aiChats']['cancelMessage'];
  '@get:codex_chatgpt_account': WoodboxApi['codex']['getAccount'];
  '@post:codex_chatgpt_login': WoodboxApi['codex']['startLogin'];
  '@post:codex_chatgpt_logout': WoodboxApi['codex']['logout'];
  '@get:react_native_bridge_status': WoodboxApi['reactNativeBridge']['getStatus'];
  '@get:react_native_bridge_sessions': WoodboxApi['reactNativeBridge']['getSessions'];
  '@post:react_native_bridge_start_gateway': WoodboxApi['reactNativeBridge']['start'];
  '@post:react_native_bridge_stop_gateway': WoodboxApi['reactNativeBridge']['stop'];
  '@get:dialects': WoodboxApi['database']['getDialects'];
  '@post:read_initial_where': WoodboxApi['database']['readInitialWhere'];
  '@post:prepare_initial_where': WoodboxApi['database']['prepareInitialWhere'];
  '@get:table_data': WoodboxApi['database']['getTableData'];
  '@get:table_rows_count': WoodboxApi['database']['getTableRowsCount'];
  '@get:query_rows_count': WoodboxApi['database']['getQueryRowsCount'];
  '@get:export_data_preview': WoodboxApi['database']['getExportPreview'];
  '@get:table_columns': WoodboxApi['database']['getTableColumns'];
  '@get:column_grid_data': WoodboxApi['database']['getColumnGridData'];
  '@post:prepare_insert_dml': WoodboxApi['database']['prepareInsertDml'];
  '@post:prepare_structure_ddl': WoodboxApi['database']['prepareStructureDdl'];
  '@get:column_types': WoodboxApi['database']['getColumnTypes'];
  '@get:table_references': WoodboxApi['database']['getTableReferences'];
  '@get:table_used_as_reference': WoodboxApi['database']['getTableUsedAsReference'];
  '@get:table_restrictions': WoodboxApi['database']['getTableRestrictions'];
  '@get:table_definition': WoodboxApi['database']['getTableDefinition'];
  '@get:table_indexes': WoodboxApi['database']['getTableIndexes'];
  '@get:table_triggers': WoodboxApi['database']['getTableTriggers'];
  '@get:function_definition': WoodboxApi['database']['getFunctionDefinition'];
  '@post:execute_object_command': WoodboxApi['database']['executeObjectCommand'];
  '@post:finish_query_transaction': WoodboxApi['database']['finishQueryTransaction'];
  '@delete:query_session': WoodboxApi['database']['closeQuerySession'];
  '@post:run_sql': WoodboxApi['database']['runSql'];
  '@post:save_row_changes': WoodboxApi['database']['saveRowChanges'];
  '@post:run_explain_sql': WoodboxApi['database']['runExplainSql'];
  '@post:cancel_export': WoodboxApi['database']['cancelExport'];
  '@post:export_data': WoodboxApi['database']['exportData'];
  '@post:cancel_import': WoodboxApi['database']['cancelImport'];
  '@post:import_table_data': WoodboxApi['database']['importTableData'];
  '@post:cancel_run_sql': WoodboxApi['database']['cancelRunSql'];
  '@get:server_output': WoodboxApi['database']['getServerOutput'];
  '@delete:server_output': WoodboxApi['database']['clearServerOutput'];
  '@get:process_list': WoodboxApi['database']['getProcessList'];
  '@post:cancel_process': WoodboxApi['database']['cancelProcess'];
  '@post:compare_databases': WoodboxApi['database']['compare'];
  '@post:select_sqlite_file': WoodboxApi['dialogs']['selectSqliteFile'];
  '@post:select_dbeaver_export_file': WoodboxApi['dialogs']['selectDbeaverExportFile'];
  '@post:select_project_import_file': WoodboxApi['dialogs']['selectProjectImportFile'];
  '@post:select_project_export_file': WoodboxApi['dialogs']['selectProjectExportFile'];
  '@post:select_ssl_file': WoodboxApi['dialogs']['selectSslFile'];
  '@post:select_ssh_key': WoodboxApi['dialogs']['selectSshKey'];
  '@post:ignore_update': WoodboxApi['updates']['ignore'];
  '@post:download_update': WoodboxApi['updates']['download'];
  '@post:quit_and_install_update': WoodboxApi['updates']['quitAndInstall'];
}

export interface IpcEvents {
  '@event:mcp_status_changed': boolean;
  '@event:ai_chat_activity': Parameters<Parameters<WoodboxApi['aiChats']['onActivity']>[0]>[0];
  '@event:import_progress': Parameters<Parameters<WoodboxApi['database']['onImportProgress']>[0]>[0];
  '@event:export_progress': Parameters<Parameters<WoodboxApi['database']['onExportProgress']>[0]>[0];
  '@event:update_ignored': string;
  '@event:query_transaction': Parameters<Parameters<WoodboxApi['database']['onQueryTransaction']>[0]>[0];
  '@event:server_output': Parameters<Parameters<WoodboxApi['database']['onServerOutput']>[0]>[0];
  '@event:update_available': Parameters<Parameters<WoodboxApi['updates']['onAvailable']>[0]>[0];
  '@event:update_download_progress': Parameters<Parameters<WoodboxApi['updates']['onProgress']>[0]>[0];
  '@event:update_downloaded': Parameters<Parameters<WoodboxApi['updates']['onDownloaded']>[0]>[0];
  '@event:update_error': Parameters<Parameters<WoodboxApi['updates']['onError']>[0]>[0];
  '@event:react_native_bridge_event': Parameters<Parameters<WoodboxApi['reactNativeBridge']['onEvent']>[0]>[0];
  '@event:react_native_bridge_session_connected': Parameters<Parameters<WoodboxApi['reactNativeBridge']['onSessionConnected']>[0]>[0];
  '@event:react_native_bridge_session_disconnected': Parameters<Parameters<WoodboxApi['reactNativeBridge']['onSessionDisconnected']>[0]>[0];
}

export type IpcChannel = keyof IpcRequests;
export type IpcArgs<C extends IpcChannel> = Parameters<IpcRequests[C]>;
export type IpcData<C extends IpcChannel> = Awaited<ReturnType<IpcRequests[C]>>;

export interface IpcError {
  message: string;
  position?: string;
  code?: string;
}

export type IpcResponse<T> =
  | { data: T; error: null }
  | { data: null; error: IpcError };
