import type { IAIChatResponse } from '@shared/types/ai';
import type { Dialect, IConnectionPublic as IConnection } from '@shared/types/connections';
import { formatDialect, mysql, postgresql, sqlite } from 'sql-formatter';

const sqlFormatterDialects = {
  postgres: postgresql,
  mysql,
  sqlite,
  'react-native-sqlite': sqlite,
};

// Keep token boundaries and quoted text unchanged when formatting executable SQL.
const getSqlLayoutKey = (sql: string) => {
  const trimmed = sql.trim();
  return trimmed.replace(
    /'(?:''|[^'])*'|"(?:""|[^"])*"|`(?:``|[^`])*`|\[[^\]]*\]|(,)[ \t\r\n]*|([ \t\r\n]+)/g,
    (text, comma: string | undefined, whitespace: string | undefined, offset: number) => {
      if (comma) return ',';
      if (!whitespace) return text;
      // PostgreSQL uses a newline to concatenate adjacent string literals.
      if (trimmed[offset - 1] === "'" && trimmed[offset + text.length] === "'") {
        return text.includes('\n') ? '\n' : ' ';
      }
      return ' ';
    },
  );
};

export const formatQueryApprovalSql = (sql: string, dialect: Dialect) => {
  const formatterDialect = sqlFormatterDialects[dialect];
  // Leave comments and dialect-specific quoting outside the layout check alone.
  if (!formatterDialect || /--|\/\*|#|\\|\$/.test(sql)) return sql;

  try {
    const formatted = formatDialect(sql, {
      dialect: {
        ...formatterDialect,
        formatOptions: {
          ...formatterDialect.formatOptions,
          onelineClauses: [...formatterDialect.formatOptions.onelineClauses, 'FROM', 'WHERE'],
        },
      },
    });
    return getSqlLayoutKey(formatted) === getSqlLayoutKey(sql) ? formatted : sql;
  } catch {
    return sql;
  }
};

export const normalizeSqlForComparison = (sql: string) =>
  sql.trim().replace(/;+\s*$/, '').replace(/\s+/g, ' ').toLowerCase();

export const getResponseQueryApprovals = (
  response: IAIChatResponse,
  connectionIds: string[],
  _connections: IConnection[],
) => {
  const allowedConnectionIds = new Set(connectionIds.filter(Boolean));
  const structuredQueryApprovals = (response.queryApprovals || []).filter((approval) => {
    if (!allowedConnectionIds.size) return true;

    return allowedConnectionIds.has(approval.connectionId);
  });

  return structuredQueryApprovals;
};

export const isReadOnlySelectQuery = (sql: string) => {
  const normalizedSql = normalizeSqlForComparison(sql);
  const unsafeKeywordPattern =
    /\b(alter|analyze|call|copy|create|delete|drop|execute|grant|insert|merge|reindex|revoke|truncate|update|vacuum)\b/;

  if (normalizedSql.includes(';') || unsafeKeywordPattern.test(normalizedSql)) return false;

  return normalizedSql.startsWith('select ') || normalizedSql.startsWith('with ');
};
