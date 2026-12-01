import type { Knex } from 'knex';
import type { DatabaseObjectCommand, IOptionsRunSql, QueryTransactionCommand, QueryTransactionStatus } from '@shared/types/database';
import type { Dialect } from '@shared/types/connections';
import type { IConnection } from '../types';
import { getConnection, openQuerySession } from '../connections';
import { getDialectAdapter } from '../dialects';
import { serializeOrderBy } from '../utils/orderBy';
import { restrictQueryColumnSources } from '../utils/querySources';
import { buildObjectCommandSql } from '../structure/objectCommands';
import {
  hasSqlStatementSeparator,
  isReadOnlySelectQuery,
  normalizeSqlForKeywordSearch,
  sanitizeAutoPaginatedError,
} from '../utils/sql';
import { executeStatements } from './executeStatements';
import { analyzeExplainResult } from './explain';
import { finishQuerySessionTransaction, withQuerySession } from './querySessions';

type StatementObserver = (sql: string, raw: unknown) => void;
type ExecuteOnConnection<T> = (
  connection: IConnection,
  physical?: object,
  observe?: StatementObserver,
  status?: QueryTransactionStatus,
) => Promise<T>;

type ActiveQuery = {
  connectionId: string;
  instance: Knex;
  dbConnection: object;
  dialect: Dialect;
  cancellation?: Promise<boolean>;
};

const activeRunSqlQueries = new Map<string, ActiveQuery>();
const queuedRunSqlQueries = new Map<string, { connectionId: string; canceled: boolean }>();

export const cancelRunSql = async (connectionId: string, queryExecutionId: string) => {
  const queuedQuery = queuedRunSqlQueries.get(queryExecutionId);
  if (queuedQuery?.connectionId === connectionId) {
    queuedQuery.canceled = true;
    return true;
  }

  const activeQuery = activeRunSqlQueries.get(queryExecutionId);

  if (!activeQuery || activeQuery.connectionId !== connectionId) return false;

  const adapter = getDialectAdapter(activeQuery.dialect);

  if (!adapter.cancelQuery) return false;

  activeQuery.cancellation ??= adapter.cancelQuery({
    instance: activeQuery.instance,
    dbConnection: activeQuery.dbConnection,
  });
  return activeQuery.cancellation;
};

export const withExecutionConnection = async <T>(
  connectionId: string,
  sessionId: string | undefined,
  execute: ExecuteOnConnection<T>,
) => {
  if (!sessionId) return execute(await getConnection(connectionId));

  return withQuerySession(
    sessionId,
    connectionId,
    () => openQuerySession(connectionId),
    async (session) => session
      ? execute(
        session.connection, session.physical, session.transaction.record,
        session.transaction.getStatus(session.physical),
      )
      : execute(await getConnection(connectionId)),
  );
};

type QueryConnectionOptions = Pick<IOptionsRunSql, 'queryExecutionId' | 'querySessionId'>;

const withRunSqlConnection = async <T>(
  connectionId: string,
  options: QueryConnectionOptions | undefined,
  execute: ExecuteOnConnection<T>,
) => {
  const { queryExecutionId, querySessionId } = options ?? {};
  if (!queryExecutionId || !querySessionId) {
    return withExecutionConnection(connectionId, querySessionId, execute);
  }

  const queued = { connectionId, canceled: false };
  queuedRunSqlQueries.set(queryExecutionId, queued);
  try {
    return await withExecutionConnection(connectionId, querySessionId, (connection, physical, observe) => {
      queuedRunSqlQueries.delete(queryExecutionId);
      if (queued.canceled) throw new Error('Execução SQL cancelada.');
      return execute(connection, physical, observe);
    });
  } finally {
    if (queuedRunSqlQueries.get(queryExecutionId) === queued) {
      queuedRunSqlQueries.delete(queryExecutionId);
    }
  }
};

export const runSql = async (
  connectionId: string,
  sql: string,
  options?: IOptionsRunSql,
) => withRunSqlConnection(connectionId, options, (connection, physical, observe) =>
  runSqlOnConnection(connection, sql, options, physical, observe),
);

const runSqlOnConnection = async (
  connection: IConnection,
  sql: string,
  options?: IOptionsRunSql,
  sessionConnection?: object,
  observe?: StatementObserver,
) => {
  const { id: connectionId, instance, dialect } = connection;
  const adapter = getDialectAdapter(dialect);

  const sql_original = sql.trim();
  let sql_final = sql_original;

  const isSelectQuery = isReadOnlySelectQuery(sql_final) &&
    !hasSqlStatementSeparator(sql_final.replace(/;+\s*$/, ''));
  const normalized = normalizeSqlForKeywordSearch(sql_final);
  let auto_paginated = false;

  // adiciona limit e offset em consultas SELECT para realizar paginacao.
  if (isSelectQuery) {
    const hasLimit = /\blimit\b/.test(normalized);
    const hasOffset = /\boffset\b/.test(normalized);

    const limit = options?.limit ?? 200;
    const page = options?.page ?? 1;

    if (sql_final.endsWith(';')) sql_final = sql_final.slice(0, -1);

    if (!hasLimit && !hasOffset && Number(limit) > 0 && Number(page) >= 0) {
      auto_paginated = true;
      const orderByQuery = serializeOrderBy(options?.orderBy, adapter.quoteIdentifier);

      sql_final = `
        SELECT *
        FROM (${sql_final}) AS __base_query
        ${orderByQuery}
        LIMIT ${limit} OFFSET ${(page - 1) * limit};
      `;
    }
  }

  const dbConnection = sessionConnection ?? await instance.client.acquireConnection();

  const activeQuery: ActiveQuery = {
    connectionId, instance, dbConnection, dialect,
  };
  try {
    if (options?.queryExecutionId) activeRunSqlQueries.set(options.queryExecutionId, activeQuery);

    const t0 = Date.now();
    const statements =
      !isSelectQuery && adapter.splitStatements ? adapter.splitStatements(sql_final) : [sql_final];
    let results: { raw: unknown; statement: string }[];

    try {
      results = await executeStatements(instance, dbConnection, dialect, statements, {
        checkCanceled: () => {
          if (activeQuery.cancellation) throw new Error('Execução SQL cancelada.');
        },
        onStatement: observe,
      });
    } catch (error) {
      if (auto_paginated) throw sanitizeAutoPaginatedError(error, sql_final, sql_original);
      throw error;
    }

    const execution_time_ms = Date.now() - t0;

    let serializedResults = results.flatMap(({ raw, statement }) =>
      adapter.serializeRunSqlResult(raw, { auto_paginated, execution_time_ms, statement }),
    );

    if (adapter.resolveRunSqlColumnsInfo) {
      try {
        serializedResults = await adapter.resolveRunSqlColumnsInfo({
          instance,
          dbConnection,
          sql: sql_original,
          results: serializedResults,
          columnTypes: options?.columnTypes,
        });
      } catch {
        // Metadata failures must never enable editing through inferred origins.
      }
    }
    return serializedResults.map((result) => restrictQueryColumnSources(sql_original, result, adapter.queryIdentifierRules));
  } finally {
    if (options?.queryExecutionId) activeRunSqlQueries.delete(options.queryExecutionId);
    // A cancel request targets the physical connection, not a specific statement.
    await activeQuery.cancellation?.catch(() => {});
    if (!sessionConnection) await instance.client.releaseConnection(dbConnection);
  }
};

export const finishQueryTransaction = (sessionId: string, revision: number, command: QueryTransactionCommand) =>
  finishQuerySessionTransaction(sessionId, revision, command, async ({ connection, physical, transaction }) => {
    await runSqlOnConnection(connection, command, undefined, physical, transaction.record);
  });

export const executeObjectCommand = async (connectionId: string, command: DatabaseObjectCommand): Promise<void> => {
  const connection = await getConnection(connectionId);
  const sql = buildObjectCommandSql(getDialectAdapter(connection.dialect), command);
  await runSqlOnConnection(connection, sql);
};

export const runExplainSql = async (
  connectionId: string,
  sql: string,
  options?: QueryConnectionOptions,
) => {
  const sqlFinal = sql.trim().replace(/;+\s*$/, '');

  if (!isReadOnlySelectQuery(sqlFinal)) {
    throw new Error('EXPLAIN só está disponível para consultas SELECT.');
  }

  if (hasSqlStatementSeparator(sqlFinal)) {
    throw new Error('EXPLAIN analisa uma instrução SQL por vez.');
  }

  return withRunSqlConnection(connectionId, options, async (connection, physical) => {
    const { dialect } = connection;
    const adapter = getDialectAdapter(dialect);
    const results = await runSqlOnConnection(connection, adapter.getExplainSql(sqlFinal), options, physical);
    return results.map((result) => ({ ...result, explainAnalysis: analyzeExplainResult(dialect, result) }));
  });
};
