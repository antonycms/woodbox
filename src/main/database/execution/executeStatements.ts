import type { Knex } from 'knex';
import type { Dialect } from '@shared/types/connections';
import { prepareUserSqlStatement } from '../utils/sql';

interface IExecuteStatementHooks {
  checkCanceled: () => void;
  onStatement?: (sql: string, raw: unknown) => void;
}

export const executeStatements = async (
  instance: Knex,
  dbConnection: object,
  dialect: Dialect,
  statements: string[],
  hooks: IExecuteStatementHooks,
) => {
  const results: { raw: unknown; statement: string }[] = [];
  for (const statement of statements) {
    hooks.checkCanceled();
    const raw: unknown = await instance.raw(prepareUserSqlStatement(dialect, statement)).connection(dbConnection);
    hooks.onStatement?.(statement, raw);
    results.push({ raw, statement });
  }
  hooks.checkCanceled();
  return results;
};
