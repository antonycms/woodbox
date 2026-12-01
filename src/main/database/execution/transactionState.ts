import { EventEmitter } from 'node:events';
import type { Dialect } from '@shared/types/connections';
import { readTransactionCommand } from '../utils/sql';

export const createTransactionState = (dialect: Dialect) => {
  let explicit = false;
  let savepoints: string[] = [];

  const getStatus = (physical: object) => {
    if (dialect === 'postgres' && 'getTransactionStatus' in physical &&
      typeof physical.getTransactionStatus === 'function') {
      const status: unknown = physical.getTransactionStatus();
      if (status === 'E') return 'aborted';
      if (status === 'T') return 'open';
      if (status === 'I') return 'idle';
    }
    return explicit || savepoints.length > 0 ? 'open' : 'idle';
  };

  return {
    getStatus,
    reset() {
      explicit = false;
      savepoints = [];
    },
    record: (sql: string, raw: unknown) => {
      if (dialect === 'mysql' && Array.isArray(raw)) {
        const [result] = raw;
        if (result && typeof result === 'object' && 'serverStatus' in result &&
          typeof result.serverStatus === 'number') {
          explicit = (result.serverStatus & 1) !== 0; // SERVER_STATUS_IN_TRANS
          return;
        }
      }

      const command = readTransactionCommand(sql, dialect);
      if (!command) return;
      switch (command.type) {
        case 'begin':
        case 'end':
          explicit = command.type === 'begin';
          savepoints = [];
          break;
        case 'savepoint':
          savepoints.push(command.name);
          break;
        case 'to':
        case 'release': {
          const index = savepoints.lastIndexOf(command.name);
          if (index >= 0) savepoints.length = index + Number(command.type === 'to');
          break;
        }
      }
    },
  };
};

// pg reports a SQL error before ReadyForQuery supplies the actual transaction state.
export const waitForPostgresTransactionStatus = async (physical: object) => {
  if (!('readyForQuery' in physical) || physical.readyForQuery !== false ||
    !('connection' in physical) || !(physical.connection instanceof EventEmitter)) return;

  const protocol = physical.connection;
  await new Promise<void>((resolve) => {
    const finish = () => {
      clearTimeout(timeout);
      protocol.off('readyForQuery', finish);
      protocol.off('end', finish);
      resolve();
    };
    const timeout = setTimeout(finish, 1000);
    protocol.on('readyForQuery', finish);
    protocol.on('end', finish);
  });
};
