import React from 'react';
import { applyMcpAccessChanges } from '@shared/utils/mcpAccess';
import { getErrorMessage } from '@shared/utils/error';
import type { McpAccessChange, McpConnectionAccess } from '@shared/types/mcp';
import { Row } from '@renderer/components/Grid';
import { Checkbox } from '@renderer/components/Checkbox';
import { Button } from '@renderer/components/Button';
import { Input } from '@renderer/components/Input';
import WholeWordIcon from '@renderer/assets/icons/whole-word.svg?react';
import { useThemeStore } from '@renderer/stores/Theme';
import { prepareQualifiedSearch, prepareSearchText } from '@renderer/utils/searchText';
import { useAIStore } from '@renderer/stores/AI';
import { useI18nStore } from '@renderer/stores/I18n';
import { useToastStore } from '@renderer/stores/Toast';
import { useWorkspaceStore } from '@renderer/stores/Workspace';
import { AccessActions } from './components/AccessActions';
import { StructureAccess } from './components/StructureAccess';
import type { SearchColumn } from './types';
import { filterStructure, indexStructure } from './utils';
import styles from './styles.module.css';

export const ConnectionPermissions = () => {
  const t = useI18nStore((state) => state.t);
  const toast = useToastStore((state) => state.showToast);
  const colors = useThemeStore((state) => state.activeTheme.modal);
  const connections = useWorkspaceStore((state) => state.connections);
  const connectionsInfo = useWorkspaceStore((state) => state.connectionsInfo);
  const loadConnectionInfo = useWorkspaceStore((state) => state.loadConnectionInfo);
  const [access, setAccess] = React.useState<McpConnectionAccess[]>();
  const [pendingChanges, setPendingChanges] = React.useState<McpAccessChange[][]>([]);
  const [failed, setFailed] = React.useState(false);
  const [expanded, setExpanded] = React.useState<Set<string>>(() => new Set());
  const [structureErrors, setStructureErrors] = React.useState<Set<string>>(() => new Set());
  const [columnsByConnection, setColumnsByConnection] = React.useState<
    Map<string, Map<string, SearchColumn[]>>
  >(() => new Map());
  const [search, setSearch] = React.useState('');
  const [exact, setExact] = React.useState(false);
  const saves = React.useRef(Promise.resolve());
  const term = React.useDeferredValue(search.trim());
  const filtering = !!term;
  const filterPending = term !== search.trim();

  const indexed = React.useMemo(
    () =>
      connections.map((connection) => {
        const info = connectionsInfo.get(connection.id);
        return {
          connection,
          search: prepareSearchText(connection.description),
          groups: info && indexStructure(info),
        };
      }),
    [connections, connectionsInfo],
  );

  const entries = React.useMemo(() => {
    const matches = prepareQualifiedSearch(term, exact);
    return indexed.map(({ connection, search, groups }) => {
      if (!filtering) return { connection, groups, visible: true };
      const filtered =
        groups && filterStructure(groups, columnsByConnection.get(connection.id), matches);
      const visible = !!filtered?.length || matches(connection.description, undefined, search);
      return { connection, groups: visible ? filtered : groups, visible };
    });
  }, [columnsByConnection, exact, filtering, indexed, term]);
  const visible = entries.filter((entry) => entry.visible);

  const rememberColumns = React.useCallback((id: string, key: string, columns: SearchColumn[]) => {
    setColumnsByConnection((previous) =>
      new Map(previous).set(id, new Map(previous.get(id)).set(key, columns)),
    );
  }, []);

  const loadStructure = async (id: string) => {
    setStructureErrors((previous) => {
      const next = new Set(previous);
      next.delete(id);
      return next;
    });
    try {
      await loadConnectionInfo(id);
    } catch {
      setStructureErrors((previous) => new Set(previous).add(id));
    }
  };

  const toggleStructure = (id: string) => {
    const open = !expanded.has(id);
    setExpanded((previous) => {
      const next = new Set(previous);
      if (open) next.add(id);
      else next.delete(id);
      return next;
    });
    if (open && !connectionsInfo.has(id)) void loadStructure(id);
  };

  const reportError = React.useCallback(
    (error: unknown) => {
      toast({
        type: 'error',
        title: t('settings.mcp.error'),
        description: getErrorMessage(error, t('common.unknownError')),
      });
    },
    [t, toast],
  );

  const load = React.useCallback(async () => {
    setFailed(false);
    const api = useAIStore.getState();
    try {
      setAccess(await api.getMcpAccess());
    } catch (error) {
      setFailed(true);
      reportError(error);
    }
  }, [reportError]);

  const setAllowed = (change: McpAccessChange | McpAccessChange[]) => {
    const changes = Array.isArray(change) ? change : [change];
    if (!changes.length) return Promise.resolve();
    setPendingChanges((previous) => [...previous, changes]);

    const save = saves.current.then(async () => {
      try {
        setAccess(await useAIStore.getState().updateMcpAccess(changes));
      } catch (error) {
        reportError(error);
      } finally {
        setPendingChanges((previous) => previous.filter((batch) => batch !== changes));
      }
    });
    saves.current = save;
    return save;
  };

  React.useEffect(() => {
    void load();
  }, [load]);

  if (failed)
    return (
      <Button width="auto" text color={colors.color} onClick={load}>
        {t('settings.mcp.retry')}
      </Button>
    );
  if (!access) return <p>{t('common.loading')}</p>;

  const visibleAccess = pendingChanges.length
    ? applyMcpAccessChanges(access, pendingChanges.flat())
    : access;
  const accessByConnection = new Map(visibleAccess.map((policy) => [policy.connectionId, policy]));
  const allowedConnections = visible.filter(
    ({ connection }) => accessByConnection.get(connection.id)?.enabled,
  ).length;

  return (
    <section className={styles.permissions}>
      <Row className={styles.accessHeading}>
        <h3>{t('settings.mcp.connections')}</h3>
        {!!visible.length && (
          <AccessActions
            label={t('settings.mcp.connections')}
            allAllowed={allowedConnections === visible.length}
            anyAllowed={allowedConnections > 0}
            disabled={filterPending}
            filtered={filtering}
            onChange={(allowed) =>
              setAllowed(
                visible
                  .filter(
                    ({ connection }) =>
                      !!accessByConnection.get(connection.id)?.enabled !== allowed,
                  )
                  .map(({ connection: { id: connectionId } }) => ({
                    kind: 'connection',
                    connectionId,
                    allowed,
                  })),
              )
            }
          />
        )}
      </Row>
      <p>
        {t('settings.mcp.permissionsHelp')} {t('settings.mcp.externalHelp')}
      </p>
      {!!connections.length && (
        <Input
          placeholder={t('settings.mcp.searchStructure')}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          color={colors.fieldColor}
          backgroundColor={colors.fieldBackgroundColor}
          placeholderColor={colors.fieldLabelColor}
        >
          <button
            type="button"
            className={styles.exact}
            title={t('common.exactWord')}
            aria-label={t('common.exactWord')}
            aria-pressed={exact}
            onClick={() => setExact(!exact)}
          >
            <WholeWordIcon />
          </button>
        </Input>
      )}
      {!connections.length && <p>{t('settings.mcp.emptyConnections')}</p>}
      {!!connections.length && !visible.length && <p>{t('settings.mcp.noResults')}</p>}
      {!!entries.length && (
        <div className={styles.connections} hidden={!visible.length}>
          {entries.map(({ connection: { id, description }, groups, visible }) => {
            if (!visible && !expanded.has(id)) return null;
            const policy = accessByConnection.get(id);
            const autoExpanded = visible && filtering && !!groups?.length;
            const open = autoExpanded || expanded.has(id);
            return (
              <div key={id} className={styles.connection} hidden={!visible}>
                <Row className={styles.row}>
                  <Checkbox
                    label={description}
                    labelPosition="after"
                    checked={!!policy?.enabled}
                    onChecked={(allowed) =>
                      setAllowed({
                        kind: 'connection',
                        connectionId: id,
                        allowed,
                      })
                    }
                  />
                  {policy?.enabled && (
                    <Button
                      width="auto"
                      className={styles.restrictionToggle}
                      text
                      color={colors.color}
                      disabled={autoExpanded}
                      aria-expanded={open}
                      onClick={() => toggleStructure(id)}
                    >
                      {t(open ? 'settings.mcp.closeRestrictions' : 'settings.mcp.restrict')}
                    </Button>
                  )}
                </Row>
                {policy?.enabled &&
                  open &&
                  (groups ? (
                    <StructureAccess
                      access={policy}
                      filterPending={filterPending}
                      filtering={visible && filtering}
                      groups={groups}
                      loadedColumns={columnsByConnection.get(id)}
                      onLoadColumns={rememberColumns}
                      onChange={setAllowed}
                    />
                  ) : structureErrors.has(id) ? (
                    <div className={styles.restrictions}>
                      <p>{t('settings.mcp.structureError')}</p>
                      <Button
                        width="auto"
                        text
                        color={colors.color}
                        onClick={() => loadStructure(id)}
                      >
                        {t('settings.mcp.retry')}
                      </Button>
                    </div>
                  ) : (
                    <p>{t('common.loading')}</p>
                  ))}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
