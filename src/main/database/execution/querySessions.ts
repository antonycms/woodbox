import { EventEmitter } from 'node:events';
import type { WebContents } from 'electron';
import type { IConnection } from '../types';
import type { FinishQueryTransactionResult, QueryTransactionCommand, QueryTransactionState, QueryTransactionStatus } from '@shared/types/database';
import { createTransactionState, waitForPostgresTransactionStatus } from './transactionState';

type PhysicalSession = {
  connection: IConnection;
  physical: object;
  close: () => Promise<void>;
};

type QuerySession = PhysicalSession & {
  transaction: ReturnType<typeof createTransactionState>;
  lost?: boolean;
};

type SessionEntry = {
  transactionState?: QueryTransactionState;
  opening?: boolean;
  connectionId: string;
  queue: Promise<void>;
  pending: number;
  revision: number;
  session?: QuerySession | null;
  closing?: Promise<void>;
};

const sessions = new Map<string, SessionEntry>();
const sessionOwners = new Map<string, WebContents>();
const rendererSessions = new WeakMap<WebContents, Set<string>>();

export const assertQuerySessionOwner = (sender: WebContents, sessionId?: string) => {
  const owner = sessionId && sessionOwners.get(sessionId);
  if (owner && owner !== sender) throw sessionLost();
};

export const trackQuerySession = (sender: WebContents, sessionId?: string) => {
  if (!sessionId) return;
  assertQuerySessionOwner(sender, sessionId);

  let ids = rendererSessions.get(sender);
  if (!ids) {
    const tracked = new Set<string>();
    ids = tracked;
    rendererSessions.set(sender, tracked);

    const closeRendererSessions = () => {
      for (const id of tracked) void closeQuerySession(id).catch(console.error);
      tracked.clear();
    };
    sender.on('did-start-navigation', ({ isMainFrame, isSameDocument }) => {
      if (isMainFrame && !isSameDocument) closeRendererSessions();
    });
    sender.on('render-process-gone', closeRendererSessions);
    sender.once('destroyed', closeRendererSessions);
  }

  ids.add(sessionId);
  sessionOwners.set(sessionId, sender);
};

const sessionLost = () => new Error(
  'A sessão SQL não está mais disponível. Reconecte o editor para iniciar uma nova sessão.',
);

const isDisposed = ({ physical }: QuerySession) =>
  '__knex__disposed' in physical && !!physical.__knex__disposed;

const isSessionLost = (session: QuerySession) => session.lost || isDisposed(session);

const publishTransaction = (
  sessionId: string, entry: SessionEntry, status: QueryTransactionStatus, activity = true,
) => {
  const previous = entry.transactionState;
  if (status === 'idle' && (!previous || previous.status === 'idle')) return;
  const busy = entry.pending > 0;
  if (previous?.status === status && previous.revision === entry.revision && previous.busy === busy) return;
  if (status === 'lost' && previous?.status === 'lost') return;

  const now = Date.now();
  const active = status === 'open' || status === 'aborted';
  const wasActive = previous?.status === 'open' || previous?.status === 'aborted';
  const state: QueryTransactionState = {
    sessionId,
    status,
    busy,
    revision: entry.revision,
    ...(active ? {
      startedAt: wasActive ? previous.startedAt : now,
      lastActivityAt: activity ? now : previous?.lastActivityAt,
    } : {}),
  };
  entry.transactionState = state;

  const owner = sessionOwners.get(sessionId);
  if (owner && !owner.isDestroyed()) {
    try {
      owner.send('@event:query_transaction', state);
    } catch (error) {
      console.error(error);
    }
  }
};

const observeConnectionLoss = (sessionId: string, entry: SessionEntry, session: QuerySession) => {
  const { physical, close } = session;
  if (!(physical instanceof EventEmitter)) return;

  const markLost = () => {
    session.lost = true;
    publishTransaction(sessionId, entry, 'lost');
  };
  const onError = () => {
    if (isDisposed(session)) markLost();
  };
  physical.on('end', markLost);
  physical.on('error', onError);

  session.close = async () => {
    physical.off('end', markLost);
    physical.off('error', onError);
    await close();
  };
};

const reconcileSqliteAfterError = async (session: QuerySession) => {
  if (session.connection.dialect !== 'sqlite' || session.transaction.getStatus(session.physical) === 'idle') return;

  const { instance } = session.connection;
  // sqlite3 does not expose sqlite3_get_autocommit. A deferred BEGIN is rejected
  // if the original transaction survived; otherwise it starts an empty transaction.
  try {
    await instance.raw('BEGIN DEFERRED').connection(session.physical);
  } catch {
    return;
  }

  try {
    await instance.raw('ROLLBACK').connection(session.physical);
    session.transaction.reset();
  } catch (error) {
    session.lost = true;
    await session.close().catch(console.error);
    session.close = async () => {};
    console.error(error);
  }
};

const stopSession = (entry: SessionEntry) => {
  entry.closing ??= entry.queue.then(async () => {
    const session = entry.session;
    entry.session = undefined;
    await session?.close();
  });
  return entry.closing;
};

export const closeQuerySession = async (sessionId: string, seal = false) => {
  const entry = sessions.get(sessionId);
  try {
    if (entry) {
      await stopSession(entry);
      if (seal) publishTransaction(sessionId, entry, 'idle');
    }
  } catch (error) {
    if (seal && entry) publishTransaction(sessionId, entry, 'lost');
    throw error;
  } finally {
    if (!seal) {
      sessions.delete(sessionId);
      const owner = sessionOwners.get(sessionId);
      if (owner) rendererSessions.get(owner)?.delete(sessionId);
      sessionOwners.delete(sessionId);
    }
  }
};

export const invalidateQuerySessions = async (connectionId?: string) => {
  await Promise.allSettled(
    [...sessions.entries()]
      .filter(([, entry]) => !connectionId || (entry.connectionId === connectionId && (entry.session || entry.opening)))
      .map(([id, entry]) => {
        if (!connectionId) return closeQuerySession(id);
        publishTransaction(id, entry, 'lost');
        return stopSession(entry);
      }),
  );
};

export const withQuerySession = async <T>(
  sessionId: string,
  connectionId: string,
  open: () => Promise<PhysicalSession | undefined>,
  execute: (session?: QuerySession) => Promise<T>,
) => {
  let entry = sessions.get(sessionId);
  if (!entry) {
    entry = { connectionId, queue: Promise.resolve(), pending: 0, revision: 0 };
    sessions.set(sessionId, entry);
  }
  const current = entry;
  if (current.closing || current.connectionId !== connectionId) throw sessionLost();

  current.pending += 1;
  if (current.transactionState?.status === 'open' || current.transactionState?.status === 'aborted') {
    publishTransaction(sessionId, current, current.transactionState.status, false);
  }

  const execution = current.queue.then(async () => {
    if (current.closing) throw sessionLost();

    if (current.session === undefined) {
      current.opening = true;
      try {
        const physicalSession = await open();
        if (physicalSession) {
          current.session = {
            ...physicalSession,
            transaction: createTransactionState(physicalSession.connection.dialect),
          };
          observeConnectionLoss(sessionId, current, current.session);
        } else {
          current.session = null;
        }
      } finally {
        current.opening = false;
      }
    }
    if (current.closing) throw sessionLost();

    if (current.session && isSessionLost(current.session)) {
      publishTransaction(sessionId, current, 'lost');
      throw sessionLost();
    }
    try {
      return await execute(current.session ?? undefined);
    } catch (error) {
      if (current.session && !isSessionLost(current.session)) await reconcileSqliteAfterError(current.session);
      if (current.session && isSessionLost(current.session)) throw sessionLost();
      throw error;
    } finally {
      const session = current.session;
      if (session && !current.closing) {
        if (!isSessionLost(session) && session.connection.dialect === 'postgres') {
          await waitForPostgresTransactionStatus(session.physical);
        }
      }
    }
  }).finally(() => {
    current.pending -= 1;
    current.revision += 1;
    const session = current.session;
    if (session && !current.closing) {
      publishTransaction(sessionId, current,
        isSessionLost(session) ? 'lost' : session.transaction.getStatus(session.physical),
      );
    }
  });
  current.queue = execution.then(() => {}, () => {});
  return execution;
};

export const finishQuerySessionTransaction = async (
  sessionId: string,
  revision: number,
  command: QueryTransactionCommand,
  execute: (session: QuerySession) => Promise<void>,
): Promise<FinishQueryTransactionResult> => {
  const entry = sessions.get(sessionId);
  const session = entry?.session;
  if (!entry || !session || entry.closing) return 'stale';
  if (entry.pending > 0) return 'busy';
  if (isSessionLost(session)) {
    publishTransaction(sessionId, entry, 'lost');
    return 'stale';
  }
  if (session.connection.dialect === 'postgres' && 'readyForQuery' in session.physical &&
    session.physical.readyForQuery === false) return 'busy';

  const status = session.transaction.getStatus(session.physical);
  if (entry.revision !== revision || entry.transactionState?.status !== status ||
    (status !== 'open' && !(status === 'aborted' && command === 'ROLLBACK'))) return 'stale';

  // Reserve the empty queue synchronously after validating the displayed revision.
  await withQuerySession(sessionId, entry.connectionId, async () => undefined, async () => execute(session));
  return 'finished';
};
