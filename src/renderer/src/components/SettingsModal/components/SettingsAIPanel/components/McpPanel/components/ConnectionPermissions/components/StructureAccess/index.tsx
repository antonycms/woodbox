import React from 'react';
import IconArrowDown from '~icons/mdi/keyboard-arrow-down';
import IconArrowRight from '~icons/mdi/keyboard-arrow-right';
import type { McpAccessChange, McpConnectionAccess, McpTableRef } from '@shared/types/mcp';
import { useDatabaseStore } from '@renderer/stores/Database';
import { useI18nStore } from '@renderer/stores/I18n';
import { prepareSearchText } from '@renderer/utils/searchText';
import { Checkbox } from '@renderer/components/Checkbox';
import { Button } from '@renderer/components/Button';
import { useThemeStore } from '@renderer/stores/Theme';
import { Row } from '@renderer/components/Grid';
import { AccessActions } from '../AccessActions';
import { StructureList } from './components/StructureList';
import type { SearchColumn, StructureGroup } from '../../types';
import { tableKey } from '../../utils';
import styles from './styles.module.css';

interface Props {
  access: McpConnectionAccess;
  filterPending: boolean;
  filtering: boolean;
  groups: StructureGroup[];
  loadedColumns?: ReadonlyMap<string, SearchColumn[]>;
  onLoadColumns(connectionId: string, key: string, columns: SearchColumn[]): void;
  onChange(change: McpAccessChange | McpAccessChange[]): Promise<void>;
}

type StructureRow =
  | { kind: 'schema'; schema: string; open: boolean; hidden: boolean }
  | { kind: 'table'; ref: McpTableRef; expanded: boolean; autoExpanded: boolean; hidden: boolean }
  | { kind: 'column'; ref: McpTableRef; column: string }
  | { kind: 'loading' | 'error'; ref: McpTableRef };

const rowHeight = 32;
const columnKey = (ref: McpTableRef, column: string) =>
  JSON.stringify([ref.schema, ref.table, column]);

export const StructureAccess = ({
  access,
  filterPending,
  filtering,
  groups,
  loadedColumns,
  onLoadColumns,
  onChange,
}: Props) => {
  const { connectionId, hiddenSchemas, hiddenTables, hiddenColumns } = access;
  const t = useI18nStore((state) => state.t);
  const color = useThemeStore((state) => state.activeTheme.modal.color);
  const getTableColumns = useDatabaseStore((state) => state.getTableColumns);
  const [expandedSchemas, setExpandedSchemas] = React.useState<Set<string>>(() => new Set());
  const [selected, setSelected] = React.useState<McpTableRef>();
  const [columnsFailed, setColumnsFailed] = React.useState(false);
  const selectedKey = selected && tableKey(selected);
  const selectedColumns = selectedKey ? loadedColumns?.get(selectedKey) : undefined;

  const select = (ref: McpTableRef) => {
    setColumnsFailed(false);
    setSelected({ schema: ref.schema, table: ref.table });
  };

  const blockedColumns = React.useMemo(
    () => new Set(hiddenColumns.map((ref) => columnKey(ref, ref.column))),
    [hiddenColumns],
  );
  const blockedTables = React.useMemo(() => new Set(hiddenTables.map(tableKey)), [hiddenTables]);
  const blockedSchemas = React.useMemo(() => new Set(hiddenSchemas), [hiddenSchemas]);

  const { rows, schemas, tablesBySchema, columnsByTable } = React.useMemo(() => {
    const result: StructureRow[] = [];
    const schemas: string[] = [];
    const tablesBySchema = new Map<string | undefined, McpTableRef[]>();
    const columnsByTable = new Map<string, SearchColumn[]>();

    for (const { schema, tables } of groups) {
      const schemaHidden = schema !== undefined && blockedSchemas.has(schema);
      const open =
        schema === undefined || (!schemaHidden && (expandedSchemas.has(schema) || filtering));
      if (schema !== undefined) {
        schemas.push(schema);
        result.push({ kind: 'schema', schema, open, hidden: schemaHidden });
      }
      if (!open) continue;

      const matchingTables: McpTableRef[] = [];
      for (const ref of tables) {
        const columns = loadedColumns?.get(ref.key);
        const matchingColumns = ref.matchingColumns;
        const autoExpanded = !!matchingColumns?.length;
        matchingTables.push({ schema: ref.schema, table: ref.table });

        const hidden = blockedTables.has(ref.key);
        const expanded = !hidden && (autoExpanded || ref.key === selectedKey);
        result.push({ kind: 'table', ref, expanded, autoExpanded, hidden });
        if (!expanded) continue;

        const shownColumns = autoExpanded ? matchingColumns : columns;
        if (shownColumns) {
          if (shownColumns.length && (!filtering || autoExpanded))
            columnsByTable.set(ref.key, shownColumns);
          for (const { name: column } of shownColumns) result.push({ kind: 'column', ref, column });
        } else {
          result.push({ kind: columnsFailed ? 'error' : 'loading', ref });
        }
      }

      if (matchingTables.length) tablesBySchema.set(schema, matchingTables);
    }
    return { rows: result, schemas, tablesBySchema, columnsByTable };
  }, [
    filtering,
    selectedKey,
    blockedSchemas,
    blockedTables,
    groups,
    expandedSchemas,
    loadedColumns,
    columnsFailed,
  ]);

  const rowKeys = React.useMemo(
    () =>
      rows.map((row) => {
        if (row.kind === 'schema') return JSON.stringify(['schema', row.schema]);
        return JSON.stringify([
          row.kind,
          row.ref.schema,
          row.ref.table,
          row.kind === 'column' ? row.column : null,
        ]);
      }),
    [rows],
  );

  React.useEffect(() => {
    if (!selected || !selectedKey || selectedColumns) return;
    let active = true;
    getTableColumns(connectionId, selected).then(
      (items) => {
        if (!active) return;
        const indexed = items.map(({ column_name: name }) => ({
          name,
          search: prepareSearchText(name),
        }));
        onLoadColumns(connectionId, selectedKey, indexed);
      },
      () => {
        if (active) setColumnsFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [connectionId, getTableColumns, selected, selectedColumns, selectedKey, onLoadColumns]);

  const tableActions = (schema?: string, tabIndex?: number) => {
    const tables = tablesBySchema.get(schema);
    if (!tables?.length) return null;
    return (
      <AccessActions
        label={t('settings.mcp.tableActions')}
        className={schema ? styles.rowActions : undefined}
        tabIndex={tabIndex}
        allAllowed={tables.every((ref) => !blockedTables.has(tableKey(ref)))}
        anyAllowed={tables.some((ref) => !blockedTables.has(tableKey(ref)))}
        disabled={filterPending}
        filtered={filtering}
        onChange={(allowed) =>
          onChange(
            tables
              .filter((ref) => blockedTables.has(tableKey(ref)) === allowed)
              .map((ref) => ({ kind: 'table', connectionId, ...ref, allowed })),
          )
        }
      />
    );
  };

  return (
    <div className={styles.restrictions}>
      <Row className={styles.accessHeading}>
        {!!schemas.length && (
          <AccessActions
            label={t('settings.mcp.schemaActions')}
            allAllowed={schemas.every((schema) => !blockedSchemas.has(schema))}
            anyAllowed={schemas.some((schema) => !blockedSchemas.has(schema))}
            disabled={filterPending}
            filtered={filtering}
            onChange={(allowed) =>
              onChange(
                schemas
                  .filter((schema) => blockedSchemas.has(schema) === allowed)
                  .map((schema) => ({
                    kind: 'schema',
                    connectionId,
                    schema,
                    allowed,
                  })),
              )
            }
          />
        )}
        {tableActions()}
      </Row>
      {!rows.length ? (
        <p>{t('settings.mcp.noTables')}</p>
      ) : (
        <StructureList
          itemCount={rows.length}
          itemSize={rowHeight}
          rowKeys={rowKeys}
          getDepth={(index) => {
            const row = rows[index];
            if (row.kind === 'schema') return 0;
            return Number(!!row.ref.schema) + Number(row.kind !== 'table');
          }}
        >
          {(index, tabIndex) => {
            const row = rows[index];
            if (row.kind === 'schema')
              return (
                <Row className={styles.schemaRow} key={row.schema}>
                  <button
                    type="button"
                    className={styles.treeToggle}
                    tabIndex={tabIndex}
                    data-tree-toggle
                    aria-expanded={row.open}
                    aria-label={t(
                      row.open ? 'settings.mcp.collapseSchema' : 'settings.mcp.expandSchema',
                      { schema: row.schema },
                    )}
                    disabled={row.hidden || filtering}
                    onClick={() =>
                      setExpandedSchemas((previous) => {
                        const next = new Set(previous);
                        if (!next.delete(row.schema)) next.add(row.schema);
                        return next;
                      })
                    }
                  >
                    {row.open ? (
                      <IconArrowDown aria-hidden="true" />
                    ) : (
                      <IconArrowRight aria-hidden="true" />
                    )}
                  </button>
                  <Checkbox
                    label={row.schema}
                    labelPosition="after"
                    title={row.schema}
                    tabIndex={tabIndex}
                    checked={!row.hidden}
                    onChecked={(allowed) =>
                      onChange({
                        kind: 'schema',
                        connectionId,
                        schema: row.schema,
                        allowed,
                      })
                    }
                  />
                  {row.open && tableActions(row.schema, tabIndex)}
                </Row>
              );

            const { ref } = row;
            const indent = ref.schema ? styles.nestedTable : undefined;
            if (row.kind === 'table') {
              const columns = columnsByTable.get(tableKey(ref));
              return (
                <Row
                  className={[styles.structureRow, styles.tableRow, indent]
                    .filter(Boolean)
                    .join(' ')}
                  key={tableKey(ref)}
                >
                  {row.hidden ? (
                    <span className={styles.treeToggleSpacer} aria-hidden="true" />
                  ) : (
                    <button
                      type="button"
                      className={styles.treeToggle}
                      tabIndex={tabIndex}
                      data-tree-toggle
                      aria-expanded={row.expanded}
                      aria-label={t(
                        row.expanded ? 'settings.mcp.hideColumns' : 'settings.mcp.showColumns',
                        { table: ref.table },
                      )}
                      disabled={row.autoExpanded}
                      onClick={() => (row.expanded ? setSelected(undefined) : select(ref))}
                    >
                      {row.expanded ? (
                        <IconArrowDown aria-hidden="true" />
                      ) : (
                        <IconArrowRight aria-hidden="true" />
                      )}
                    </button>
                  )}
                  <Checkbox
                    label={ref.table}
                    labelPosition="after"
                    title={ref.table}
                    tabIndex={tabIndex}
                    checked={!row.hidden}
                    onChecked={(allowed) =>
                      onChange({
                        kind: 'table',
                        connectionId,
                        schema: ref.schema,
                        table: ref.table,
                        allowed,
                      })
                    }
                  />
                  {columns && (
                    <AccessActions
                      label={t('settings.mcp.columnActions')}
                      className={styles.rowActions}
                      tabIndex={tabIndex}
                      allAllowed={columns.every(
                        ({ name }) => !blockedColumns.has(columnKey(ref, name)),
                      )}
                      anyAllowed={columns.some(
                        ({ name }) => !blockedColumns.has(columnKey(ref, name)),
                      )}
                      disabled={filterPending}
                      filtered={filtering}
                      onChange={(allowed) =>
                        onChange(
                          columns
                            .filter(
                              ({ name }) => blockedColumns.has(columnKey(ref, name)) === allowed,
                            )
                            .map(({ name: column }) => ({
                              kind: 'column',
                              connectionId,
                              schema: ref.schema,
                              table: ref.table,
                              column,
                              allowed,
                            })),
                        )
                      }
                    />
                  )}
                </Row>
              );
            }

            return (
              <Row
                className={[styles.structureRow, styles.columnRow, indent]
                  .filter(Boolean)
                  .join(' ')}
                key={tableKey(ref) + ':' + (row.kind === 'column' ? row.column : row.kind)}
              >
                {row.kind === 'column' ? (
                  <Checkbox
                    label={row.column}
                    labelPosition="after"
                    title={row.column}
                    className={styles.columnCheckbox}
                    tabIndex={tabIndex}
                    checked={!blockedColumns.has(columnKey(ref, row.column))}
                    onChecked={(allowed) =>
                      onChange({
                        kind: 'column',
                        connectionId,
                        schema: ref.schema,
                        table: ref.table,
                        column: row.column,
                        allowed,
                      })
                    }
                  />
                ) : row.kind === 'error' ? (
                  <>
                    <p>{t('settings.mcp.structureError')}</p>
                    <Button
                      width="auto"
                      text
                      color={color}
                      tabIndex={tabIndex}
                      onClick={() => select(ref)}
                    >
                      {t('settings.mcp.retry')}
                    </Button>
                  </>
                ) : (
                  <p>{t('common.loading')}</p>
                )}
              </Row>
            );
          }}
        </StructureList>
      )}
    </div>
  );
};
