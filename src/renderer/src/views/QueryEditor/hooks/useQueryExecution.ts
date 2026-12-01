import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { IEditorRef } from '@renderer/components/Editor';
import type { ISortDirection } from '@renderer/components/Table/dtos';
import type { Dialect } from '@shared/types/connections';
import { generateHash } from '@shared/utils/string';
import { useAppTabStore } from '@renderer/stores/AppTab';
import { useDatabaseStore } from '@renderer/stores/Database';
import { useI18nStore } from '@renderer/stores/I18n';
import { getNextSort } from '@renderer/utils/tableSort';
import { hasSqlTransactionCommand, hasUnsafeSqlMutation, splitQuerySql } from '@renderer/utils/sql';
import { prepareQueryVariables } from '../utils/queryVariables';
import {
  formatQueryErrorMessage,
  formatQueryExecutionErrorMessage,
  getQueryErrorOffset,
  makeQueryErrorMarker,
  makeCanceledQueryResult,
} from '../utils/queryResult';
import type { IExecuteQueryParams, IQueryResult, IDataUpdateabResult } from '../dtos';
import { useQueryCancellation } from './useQueryCancellation';
import type { useQueryResults } from './useQueryResults';

interface QueryExecutionOptions {
  tabId: string;
  id_connection: string;
  dialect: Dialect;
  refEditor: React.RefObject<IEditorRef>;
  results: Pick<
    ReturnType<typeof useQueryResults>,
    'resultActiveTabId' | 'querysResultData' | 'beginResultExecution' | 'getResultExecution'
  >;
}

export const useQueryExecution = ({
  tabId,
  id_connection,
  dialect,
  refEditor,
  results,
}: QueryExecutionOptions) => {
  const t = useI18nStore((state) => state.t);
  const { runSql, cancelRunSql, runExplainSql, closeQuerySession, onQueryTransaction } = useDatabaseStore(
    useShallow((state) => ({
      runSql: state.runSql,
      closeQuerySession: state.closeQuerySession,
      onQueryTransaction: state.onQueryTransaction,
      cancelRunSql: state.cancelRunSql,
      runExplainSql: state.runExplainSql,
    })),
  );
  const { resultActiveTabId: activeTabId, querysResultData, beginResultExecution, getResultExecution } = results;
  const setQueryTransaction = useAppTabStore((state) => state.setQueryTransaction);
  const [sessionVersion, setSessionVersion] = React.useState(0);
  const pendingQueryIdsRef = React.useRef(new Set<string>());
  const editorExecutionRef = React.useRef<object | undefined>(undefined);
  const {
    cancelingQueryIds,
    forgetCanceledQuery,
    markQueryCanceling,
    removeCancelingQueryId,
    wasQueryCanceled,
  } = useQueryCancellation();

  const session = React.useMemo(
    () => ({ id: globalThis.crypto.randomUUID(), closed: false }),
    [id_connection, sessionVersion],
  );

  const endSession = React.useCallback(() => {
    if (session.closed) return;
    session.closed = true;
    void closeQuerySession(session.id).catch(console.error);
  }, [closeQuerySession, session]);

  const reconnectSession = React.useCallback(() => {
    endSession();
    setSessionVersion((version) => version + 1);
  }, [endSession]);

  React.useEffect(() => {
    session.closed = false;
    const unsubscribe = onQueryTransaction((state) => {
      if (!session.closed && state.sessionId === session.id) setQueryTransaction(tabId, state);
    });
    return () => {
      unsubscribe();
      setQueryTransaction(tabId);
      endSession();
    };
  }, [endSession, onQueryTransaction, session, setQueryTransaction, tabId]);

  const sessionOptions = () => {
    if (session.closed) throw new Error(t('queryEditor.sessionClosed'));
    return { querySessionId: session.id };
  };

  type BatchExecution = {
    sql: string;
    results: IQueryResult[];
    execution?: ReturnType<typeof beginResultExecution>;
  };

  const executeQuery = async (params: IExecuteQueryParams) => {
    const statements = splitQuerySql(params.query, dialect);
    const group: BatchExecution | undefined = statements.length > 1 && statements.some(({ sql }) => hasUnsafeSqlMutation(sql))
      ? { sql: params.query, results: [] } : undefined;
    // Transactions stay in a single request so BEGIN/COMMIT use the same connection.
    if (hasSqlTransactionCommand(statements)) {
      await executeStatement(params, group);
      return;
    }

    for (const [index, statement] of statements.entries()) {
      const completed = await executeStatement({
        ...params,
        query: statement.sql,
        editorOffset: (params.editorOffset ?? 0) + statement.start,
        openNewTab: index > 0 || params.openNewTab,
      }, group);
      if (!completed || session.closed) break;
    }
  };

  const executeStatement = async (params: IExecuteQueryParams, group?: BatchExecution) => {
    if (group?.execution && !group.execution.isCurrent()) return false;
    const { query, openNewTab, forceNewTab, markErrors, variableValues } = params;
    const preparedQuery = prepareQueryVariables(query, variableValues);
    const previous = activeTabId ? querysResultData.get(activeTabId) : undefined;
    const columnTypes = !forceNewTab && !openNewTab && getResultExecution(activeTabId)?.isCurrent() && previous?.type === 'SELECT' &&
      prepareQueryVariables(previous.query, previous.variableValues) === preparedQuery
      ? previous.columns_info?.map(({ name, type }) => ({ name, type })) : undefined;
    const queryExecutionId = group?.execution?.queryExecutionId ?? generateHash();

    const execution = group?.execution ?? beginResultExecution(
      !group && !forceNewTab && !openNewTab && activeTabId
        ? { idTab: activeTabId, queryExecutionId }
        : { queryExecutionId, data: {
            query,
            variableValues,
            type: 'SELECT',
            date_run: new Date().toISOString(),
          } },
    );
    if (!execution) return;
    if (group) group.execution = execution;
    const updateTabResultData = (params: IDataUpdateabResult) => {
      if (params.type === 'ERROR') {
        execution.update({ ...params, executionResults: undefined });
        return;
      }
      if (!group) {
        execution.update(params);
        return;
      }
      if (!params.loading && params.type) {
        group.results.push({ ...params, type: params.type, query: params.query ?? query });
      }
      execution.update({
        type: group.results.length ? 'EXECUTION' : 'SELECT',
        query: group.sql,
        executionResults: [...group.results],
        loading: params.loading ?? false,
        queryExecutionId: params.queryExecutionId,
        date_run: params.date_run ?? new Date().toISOString(),
        resultRevision: queryExecutionId,
      });
    };
    const editorExecution = {};
    editorExecutionRef.current = editorExecution;
    const editor = refEditor.current;
    const editorValue = editor?.getValue?.();
    pendingQueryIdsRef.current.add(queryExecutionId);

    updateTabResultData({
      type: 'SELECT',
      executionResults: undefined,
      query,
      variableValues,
      loading: true,
      queryExecutionId,
      resultRevision: queryExecutionId,
      date_run: new Date().toISOString(),
    });

    try {
      editor?.setMarkers([]);

      const statements = splitQuerySql(query, dialect);
      const batch = statements.length > 1;
      const sqlResults = await runSql(id_connection, preparedQuery, {
        ...sessionOptions(),
        queryExecutionId,
        ...(group || batch ? { limit: 0 } : {}),
        ...(columnTypes?.length ? { columnTypes } : {}),
      });

      const canceled = wasQueryCanceled(queryExecutionId);
      if (!execution.isCurrent()) return false;
      if (canceled) {
        updateTabResultData(
          makeCanceledQueryResult(t('toast.queryCanceled'), { query, variableValues }),
        );
        return false;
      }

      if (!sqlResults.length) {
        updateTabResultData({ loading: false, queryExecutionId: undefined });
      }

      for (const [index, result] of sqlResults.entries()) {
        const resultQuery = batch ? statements[index]?.sql ?? query : query;
        if (!group && sqlResults.length > 1) {
          group = { sql: query, results: [], execution };
        }
        updateTabResultData({
          ...result,
          columns: result.columns,
          rows: result.rows,
          columns_info: result.columns_info,
          column_sources_resolved: result.column_sources_resolved,
          supports_row_management: result.supports_row_management,
          row_management_table: result.row_management_table,
          affected_rows: result.affected_rows,
          auto_paginated: result.auto_paginated,
          execution_time_ms: result.execution_time_ms,
          page: 1,
          query: resultQuery,
          variableValues,
          loading: false,
          queryExecutionId: undefined,
          resultRevision: queryExecutionId,
          date_run: new Date().toISOString(),
        });
      }
      return true;
    } catch (error) {
      const canceled = wasQueryCanceled(queryExecutionId);
      if (!execution.isCurrent()) return;
      if (canceled) {
        updateTabResultData(
          makeCanceledQueryResult(t('toast.queryCanceled'), { query, variableValues }),
        );
        return;
      }

      const message = formatQueryExecutionErrorMessage(error, t('common.unknownErrorNoDot'), markErrors);

      updateTabResultData({
        type: 'ERROR',
        query,
        variableValues,
        message,
        loading: false,
        queryExecutionId: undefined,
      });

      if (editorExecutionRef.current !== editorExecution || !editor ||
        refEditor.current !== editor || editor.getValue?.() !== editorValue) return;

      const errorOffset = getQueryErrorOffset(error);

      if (errorOffset === undefined) return;

      const editorQueryStartOffset = params.editorOffset || 0;
      const errorPosition = editor.getPositionAt(editorQueryStartOffset + errorOffset);
      const endPosition = editor.getPositionAt(editorQueryStartOffset + query.length);

      if (!errorPosition || !endPosition) return;

      editor.setMarkers([makeQueryErrorMarker(message, errorPosition, endPosition)]);
      editor.setPosition(errorPosition);
    } finally {
      pendingQueryIdsRef.current.delete(queryExecutionId);
      forgetCanceledQuery(queryExecutionId);
    }
  };

  const executeExplainQuery = async (params: IExecuteQueryParams) => {
    const { query, variableValues } = params;
    const preparedQuery = prepareQueryVariables(query, variableValues);
    const dialectId = dialect;
    const queryExecutionId = generateHash();

    const execution = beginResultExecution({ queryExecutionId, data: {
      query,
      variableValues,
      type: 'EXPLAIN',
      title: t('query.explainTabTitle'),
      date_run: new Date().toISOString(),
      explain: {
        dialect: dialectId,
        originalQuery: query,
      },
    } });
    if (!execution) return;
    const updateTabResultData = execution.update;
    editorExecutionRef.current = {};
    pendingQueryIdsRef.current.add(queryExecutionId);

    updateTabResultData({
      type: 'EXPLAIN',
      loading: true,
      queryExecutionId,
      resultRevision: queryExecutionId,
      date_run: new Date().toISOString(),
    });

    try {
      const [result] = await runExplainSql(id_connection, preparedQuery, {
        ...sessionOptions(),
        queryExecutionId,
      });

      const canceled = wasQueryCanceled(queryExecutionId);
      if (!execution.isCurrent()) return;
      if (canceled) {
        updateTabResultData(
          makeCanceledQueryResult(t('toast.queryCanceled'), { query, variableValues }),
        );
        return;
      }

      const { explainAnalysis, ...resultData } = result;
      updateTabResultData({
        ...resultData,
        type: 'EXPLAIN',
        query,
        variableValues,
        loading: false,
        queryExecutionId: undefined,
        explain: {
          dialect: dialectId,
          originalQuery: query,
          analysis: explainAnalysis,
        },
      });
    } catch (error) {
      const canceled = wasQueryCanceled(queryExecutionId);
      if (!execution.isCurrent()) return;
      if (canceled) {
        updateTabResultData(
          makeCanceledQueryResult(t('toast.queryCanceled'), { query, variableValues }),
        );
        return;
      }

      updateTabResultData({
        type: 'ERROR',
        query,
        variableValues,
        message: formatQueryExecutionErrorMessage(error, t('common.unknownErrorNoDot')),
        loading: false,
        queryExecutionId: undefined,
      });
    } finally {
      pendingQueryIdsRef.current.delete(queryExecutionId);
      forgetCanceledQuery(queryExecutionId);
    }
  };

  const cancelResultQuery = async (idTab: string) => {
    const tab = querysResultData.get(idTab);

    if (!tab?.loading || !tab.queryExecutionId) return;

    const execution = getResultExecution(idTab, tab.queryExecutionId);
    if (!execution || !pendingQueryIdsRef.current.has(tab.queryExecutionId)) return;
    markQueryCanceling(tab.queryExecutionId);

    let canceled = false;

    try {
      canceled = await cancelRunSql(id_connection, tab.queryExecutionId);

      if (canceled && execution.isCurrent()) {
        execution.update({
          ...makeCanceledQueryResult(t('toast.queryCanceled'), tab),
          executionResults: undefined,
        });
      }
    } finally {
      if (!canceled || !pendingQueryIdsRef.current.has(tab.queryExecutionId)) forgetCanceledQuery(tab.queryExecutionId);
      removeCancelingQueryId(tab.queryExecutionId);
    }
  };

  const refreshResultSqlTab = async (idTab: string) => {
    const tab = querysResultData.get(idTab);
    if (!tab) return;
    const preparedQuery = prepareQueryVariables(tab.query, tab.variableValues);
    const queryExecutionId = generateHash();
    const execution = beginResultExecution({ idTab, queryExecutionId });
    if (!execution) return;
    const updateTabResultData = execution.update;
    pendingQueryIdsRef.current.add(queryExecutionId);

    updateTabResultData({
      loading: true,
      queryExecutionId,
      resultRevision: queryExecutionId,
      date_run: new Date().toISOString(),
    });

    try {
      const [
        { type, rows, columns, columns_info, column_sources_resolved, supports_row_management, row_management_table, affected_rows, auto_paginated, execution_time_ms },
      ] = await runSql(id_connection, preparedQuery, {
        ...sessionOptions(),
        orderBy: tab.orderBy,
        queryExecutionId,
      });

      const canceled = wasQueryCanceled(queryExecutionId);
      if (!execution.isCurrent()) return;
      if (canceled) {
        updateTabResultData(makeCanceledQueryResult(t('toast.queryCanceled'), tab));
        return;
      }

      updateTabResultData({
        page: 1,
        columns,
        columns_info,
        column_sources_resolved,
        supports_row_management,
        row_management_table,
        rows,
        type,
        query: tab.query,
        variableValues: tab.variableValues,
        affected_rows,
        auto_paginated,
        execution_time_ms,
        loading: false,
        orderBy: tab.orderBy,
        queryExecutionId: undefined,
        captureRows: true,
      });
    } catch (error) {
      const canceled = wasQueryCanceled(queryExecutionId);
      if (!execution.isCurrent()) return;
      if (canceled) {
        updateTabResultData(makeCanceledQueryResult(t('toast.queryCanceled'), tab));
        return;
      }

      const message = formatQueryErrorMessage(error, t('common.unknownErrorNoDot'));
      updateTabResultData({
        type: 'ERROR',
        message,
        query: tab.query,
        variableValues: tab.variableValues,
        loading: false,
        queryExecutionId: undefined,
      });
    } finally {
      pendingQueryIdsRef.current.delete(queryExecutionId);
      forgetCanceledQuery(queryExecutionId);
    }
  };

  const onScrollEnd = async (idTab: string) => {
    const lastTabResult = querysResultData.get(idTab);

    if (!lastTabResult || lastTabResult.loading || !lastTabResult.auto_paginated) return;

    const query = lastTabResult.query;
    const preparedQuery = prepareQueryVariables(query, lastTabResult.variableValues);
    const newPage = (lastTabResult.page || 1) + 1;
    const columnTypes = getResultExecution(idTab)?.isCurrent() ? lastTabResult.columns_info?.map(({ name, type }) => ({ name, type })) : undefined;
    const queryExecutionId = generateHash();
    const execution = beginResultExecution({ idTab, queryExecutionId });
    if (!execution) return;
    const updateTabResultData = execution.update;
    pendingQueryIdsRef.current.add(queryExecutionId);

    updateTabResultData({
      loading: true,
      queryExecutionId,
      date_run: new Date().toISOString(),
    });

    try {
      const [
        { type, rows, columns, columns_info, column_sources_resolved, supports_row_management, row_management_table, affected_rows, auto_paginated, execution_time_ms },
      ] = await runSql(id_connection, preparedQuery, {
        ...sessionOptions(),
        page: newPage,
        orderBy: lastTabResult.orderBy,
        columnTypes,
        queryExecutionId,
      });

      const canceled = wasQueryCanceled(queryExecutionId);
      if (!execution.isCurrent()) return;
      if (canceled) {
        updateTabResultData(
          makeCanceledQueryResult(t('toast.queryCanceled'), {
            query,
            variableValues: lastTabResult.variableValues,
          }),
        );
        return;
      }

      updateTabResultData({
        page: newPage,
        columns,
        columns_info,
        column_sources_resolved,
        supports_row_management,
        row_management_table,
        rows: [...lastTabResult.rows, ...rows],
        type,
        query,
        variableValues: lastTabResult.variableValues,
        affected_rows,
        auto_paginated,
        loading: false,
        execution_time_ms,
        queryExecutionId: undefined,
      });
    } catch (error) {
      const canceled = wasQueryCanceled(queryExecutionId);
      if (!execution.isCurrent()) return;
      if (canceled) {
        updateTabResultData(
          makeCanceledQueryResult(t('toast.queryCanceled'), {
            query,
            variableValues: lastTabResult.variableValues,
          }),
        );
        return;
      }

      const message = formatQueryErrorMessage(error, t('common.unknownErrorNoDot'));
      updateTabResultData({
        type: 'ERROR',
        query,
        variableValues: lastTabResult.variableValues,
        message,
        loading: false,
        queryExecutionId: undefined,
      });
    } finally {
      pendingQueryIdsRef.current.delete(queryExecutionId);
      forgetCanceledQuery(queryExecutionId);
    }
  };

  const handleSortQueryResult = async (
    idTab: string,
    columnName: string,
    sortType?: ISortDirection | null,
  ) => {
    const tab = querysResultData.get(idTab);
    if (!tab || tab.loading) return;

    const orderBy = getNextSort(tab.orderBy, columnName, sortType);
    const preparedQuery = prepareQueryVariables(tab.query, tab.variableValues);
    const columnTypes = getResultExecution(idTab)?.isCurrent() ? tab.columns_info?.map(({ name, type }) => ({ name, type })) : undefined;
    const queryExecutionId = generateHash();
    const execution = beginResultExecution({ idTab, queryExecutionId });
    if (!execution) return;
    const updateTabResultData = execution.update;
    pendingQueryIdsRef.current.add(queryExecutionId);

    updateTabResultData({
      loading: true,
      orderBy,
      queryExecutionId,
      resultRevision: queryExecutionId,
      date_run: new Date().toISOString(),
    });

    try {
      const [
        { type, rows, columns, columns_info, column_sources_resolved, supports_row_management, row_management_table, affected_rows, auto_paginated, execution_time_ms },
      ] = await runSql(id_connection, preparedQuery, {
        ...sessionOptions(),
        page: 1,
        orderBy,
        columnTypes,
        queryExecutionId,
      });

      const canceled = wasQueryCanceled(queryExecutionId);
      if (!execution.isCurrent()) return;
      if (canceled) {
        updateTabResultData(makeCanceledQueryResult(t('toast.queryCanceled'), tab));
        return;
      }

      updateTabResultData({
        page: 1,
        columns,
        columns_info,
        column_sources_resolved,
        supports_row_management,
        row_management_table,
        rows,
        type,
        query: tab.query,
        variableValues: tab.variableValues,
        affected_rows,
        auto_paginated,
        execution_time_ms,
        loading: false,
        orderBy,
        queryExecutionId: undefined,
      });
    } catch (error) {
      const canceled = wasQueryCanceled(queryExecutionId);
      if (!execution.isCurrent()) return;
      if (canceled) {
        updateTabResultData(makeCanceledQueryResult(t('toast.queryCanceled'), tab));
        return;
      }

      const message = formatQueryErrorMessage(error, t('common.unknownErrorNoDot'));
      updateTabResultData({ type: 'ERROR', message, loading: false, queryExecutionId: undefined });
    } finally {
      pendingQueryIdsRef.current.delete(queryExecutionId);
      forgetCanceledQuery(queryExecutionId);
    }
  };

  return {
    cancelingQueryIds,
    reconnectSession,
    querySessionId: session.id,
    executeQuery,
    executeExplainQuery,
    cancelResultQuery,
    refreshResultSqlTab,
    onScrollEnd,
    handleSortQueryResult,
  };
};
