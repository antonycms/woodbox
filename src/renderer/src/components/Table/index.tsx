import { useI18nStore } from '@renderer/stores/I18n';
import React from 'react';
import useResize from '@renderer/hooks/useResize';
import { calculateTextHtmlWidth } from '@renderer/utils/methods';
import { MultiplesBarLoading } from '@renderer/components/Loaders';
import styles from './styles.module.css';
import TableAnalysisView from './components/TableAnalysisView';
import TableDefaultView from './components/TableDefaultView';
import TableSearchBar from './components/TableSearchBar';
import { useThemeStore } from '@renderer/stores/Theme';
import { isPrimaryShortcutPressed } from '@renderer/utils/keyboard';
import type {
  IColumn,
  ISortDirection,
  ITableSort,
  TableCellEditValue,
  TableCellEdit,
  TableEditBatch,
  TableSerializedRow,
  TableCellPosition,
  TableSearchOccurrence,
} from './dtos';
import { useTableLayout } from './hooks/useTableLayout';
import { useTableColumnResize } from './hooks/useTableColumnResize';
import { useAnalysisColumnsLayout } from './hooks/useAnalysisColumnsLayout';
import { useTableAnalysisModeEffects } from './hooks/useTableAnalysisModeEffects';
import { useTableCellDragEnd } from './hooks/useTableCellDragEnd';
import { useTableClipboardPaste } from './hooks/useTableClipboardPaste';
import { useTableColumnSizing } from './hooks/useTableColumnSizing';
import { useTableKeyboardEvents } from './hooks/useTableKeyboardEvents';
import { useTableSearchEffects } from './hooks/useTableSearchEffects';
import { useTableScrollController } from './hooks/useTableScrollController';
import { useTableSearchController } from './hooks/useTableSearchController';
import { useTableSelectionController } from './hooks/useTableSelectionController';
import {
  cellKey,
  captureTableCellEdit,
  findSearchIndex,
  replaceSearchValue,
  serializeTableCopyValue,
  serializeTableValue,
} from './utils';

const TABLE_SEARCH_CLOSE_ANIMATION_MS = 120;

export interface ITableContextMenuCellData<Row = Record<string, unknown>> {
  row: TableSerializedRow<Row>;
  column: IColumn<Row>;
  rowIndex: number;
  colIndex: number;
}

export interface ITableContextMenuData<Row = Record<string, unknown>> {
  getCellsText(): string;
  getRowsText(): string;
  getRowsJson(): string;
  getRows(): Record<string, unknown>[];
  getSelectedCellRows(): Record<string, unknown>[];
  getSelectedCells(): ITableContextMenuCellData<Row>[];
}

export interface ITableSelectedCellData<Row = Record<string, unknown>> {
  row: TableSerializedRow<Row>;
  column: IColumn<Row>;
  value: unknown;
  rowIndex: number;
  colIndex: number;
}

const emptySelectedCells: [] = [];

interface ITableProps<Row = Record<string, unknown>> {
  rowKeyExtractor?(rowData: Row, index: number): React.Key;
  onContextMenu?(
    event: React.MouseEvent<HTMLDivElement, MouseEvent>,
    data: ITableContextMenuData<Row>,
  ): void;
  onScrollEnd?(): void;
  onEditRow?(indexRow: number, attribute: string, value: unknown, rowKey?: React.Key): void;
  onEditNewRow?(rowKey: React.Key, attribute: string, value: unknown): void;
  onEditBatch?(batch: TableEditBatch): void;
  editedRows?: Map<React.Key, Partial<Row>>;
  newRows?: Map<React.Key, Partial<Row>>;
  newRowsPosition?: 'start' | 'end';
  removedRows?: Set<React.Key>;
  rows: Row[];
  columns: IColumn<Row>[];
  sort?: ITableSort[];
  onSort?(column: IColumn<Row>, sortType?: ISortDirection | null): void;
  loading?: boolean;
  onSelectRow?(selectedRows: Row[]): void;
  onSelectCellsData?(data: ITableSelectedCellData<Row>[]): void;
  onSelectCellData?(data: ITableSelectedCellData<Row>): void;
  onCellLinkClick?(attribute: string, value: unknown): void;
  onCellLinkPreviewClick?(attribute: string, value: unknown): void;
  cellLinkClickMode?: 'ctrl' | 'single';
  cellLinkTooltip?: string;
  initialAnalysisMode?: boolean;
  columnVisibilityEnabled?: boolean;
}

const rowKeyExtractorDefault = (_: unknown, index: number): React.Key => index;

function Table<Row = Record<string, unknown>>(props: ITableProps<Row>) {
  const {
    columns = [],
    rows = [],
    loading,
    rowKeyExtractor = rowKeyExtractorDefault,
    onContextMenu,
    onScrollEnd,
    editedRows,
    newRows,
    newRowsPosition = 'start',
    removedRows,
    onEditRow,
    onEditNewRow,
    onEditBatch,
    sort,
    onSort,
    onSelectRow,
    onSelectCellData,
    onSelectCellsData,
    onCellLinkClick,
    onCellLinkPreviewClick,
    cellLinkClickMode = 'ctrl',
    cellLinkTooltip,
    initialAnalysisMode,
    columnVisibilityEnabled,
  } = props;

  const t = useI18nStore((state) => state.t);
  const { table: theme } = useThemeStore((state) => state.activeTheme);
  const refScrollContainer = React.useRef<HTMLDivElement>(null);
  const refAnalysisScrollContainer = React.useRef<HTMLDivElement>(null);
  const [cellEditingKey, setCellEditingKey] = React.useState<string>();
  const [cellEditInitialValue, setCellEditInitialValue] = React.useState<string | number>();
  const [analysisMode, setAnalysisMode] = React.useState(false);
  const [analysisRows, setAnalysisRows] = React.useState<TableSerializedRow<Row>[]>([]);
  const [analysisColumnsSize, setAnalysisColumnsSize] = React.useState<number[]>([]);
  const [analysisMinColumnsSize, setAnalysisMinColumnsSize] = React.useState<number[]>([]);
  const { height: heightBodyContainer, width: widthBodyContainer } = useResize({
    HTMLElement: refScrollContainer.current,
    ignoreZeroValue: true,
  });
  const {
    searchClosing,
    setSearchClosing,
    searchState,
    setSearchState,
    searchOverlayPosition,
    setSearchOverlayPosition,
    searchCloseTimeoutRef,
  } = useTableSearchController();
  const {
    scroll,
    setScroll,
    defaultScrollRef,
    captureDefaultScroll,
    restoreDefaultScroll,
    onScroll,
  } = useTableScrollController({
    scrollContainerRef: refScrollContainer,
    onScrollEnd,
  });
  const { columnsSize, minColumnsSize, setColumnsSize } = useTableColumnSizing({ columns });

  const cellEditingKeyRef = React.useRef(cellEditingKey);
  cellEditingKeyRef.current = cellEditingKey;
  const analysisModeRef = React.useRef(analysisMode);
  analysisModeRef.current = analysisMode;
  const columnsRef = React.useRef(columns);
  columnsRef.current = columns;
  const columnsSizeRef = React.useRef(columnsSize);
  columnsSizeRef.current = columnsSize;

  const serializedRows = React.useMemo<TableSerializedRow<Row>[]>(() => {
    const newRowsLength = newRows?.size ?? 0;
    const newRowsStartIndex = newRowsPosition === 'end' ? rows.length : 0;
    const rowsStartIndex = newRowsPosition === 'end' ? 0 : newRowsLength;

    const serializedNewRows = [...(newRows?.entries() ?? [])].map(([keyRow, row], index) => ({
      ...(row as Row),
      __index_row: newRowsStartIndex + index,
      __row_index: index,
      __key_row: keyRow,
      __is_new_row: true,
    }));

    const serializedRows = rows.map((row, index) => {
      const keyRow = rowKeyExtractor(row, index);
      const isRemoved = removedRows?.has(keyRow);

      return {
        ...row,
        __index_row: rowsStartIndex + index,
        __row_index: index,
        __key_row: keyRow,
        __is_removed: isRemoved,
      };
    });

    return newRowsPosition === 'end'
      ? [...serializedRows, ...serializedNewRows]
      : [...serializedNewRows, ...serializedRows];
  }, [rows, newRows, newRowsPosition, removedRows, rowKeyExtractor]);

  const serializedRowsRef = React.useRef(serializedRows);
  serializedRowsRef.current = serializedRows;

  const {
    analysisSelectedCells,
    setAnalysisSelectedCells,
    selectedCells,
    setSelectedCells,
    selectedRows,
    selectedRowsRef,
    selectedCellsRef,
    analysisSelectedCellsRef,
    analysisRowsRef,
    lastSelectedCellRef,
    lastAnalysisSelectedCellRef,
    dragSelectionRef,
    ignoreNextClickRef,
    analysisArrowCursorRef,
    arrowCursorRef,
  } = useTableSelectionController({ serializedRows, analysisRows });
  const analysisColumnsSizeRef = React.useRef(analysisColumnsSize);
  const analysisModeEnterRef = React.useRef(analysisMode);
  analysisModeEnterRef.current = analysisMode;

  const {
    rowHeight,
    maxColumnSize,
    defaultColumnSize,
    rowNumberColumnWidth,
    columnsDetails,
    rowsDetails,
    cssVars,
  } = useTableLayout({
    theme,
    columnsLength: columns.length,
    columnsSize,
    scroll,
    widthBodyContainer,
    heightBodyContainer,
    serializedRowsLength: serializedRows.length,
    analysisRowsLength: analysisRows.length,
  });
  const containerStyle = React.useMemo(
    () =>
      ({
        ...cssVars,
        '--tableSearchTop': `${searchOverlayPosition.top}px`,
        '--tableSearchRight': `${searchOverlayPosition.right}px`,
        '--backgroundColorRowNew': theme.backgroundColorRowNew,
        '--backgroundColorRowRemoved': theme.backgroundColorRowRemoved,
      }) as React.CSSProperties,
    [
      theme.backgroundColorRowNew,
      theme.backgroundColorRowRemoved,
      cssVars,
      searchOverlayPosition.right,
      searchOverlayPosition.top,
    ],
  );

  const {
    visibleColumnsSize: visibleAnalysisColumnsSize,
    visibleMinColumnsSize: visibleAnalysisMinColumnsSize,
  } = useAnalysisColumnsLayout({
    columnsSize: analysisColumnsSize,
    minColumnsSize: analysisMinColumnsSize,
    widthBodyContainer,
  });

  analysisColumnsSizeRef.current = visibleAnalysisColumnsSize;

  const { onResize, onResizeAnalysisColumn } = useTableColumnResize({
    maxColumnSize,
    minColumnsSize,
    analysisMinColumnsSize: visibleAnalysisMinColumnsSize,
    setColumnsSize,
    setAnalysisColumnsSize,
  });

  const columnsSignature = React.useMemo(
    () => columns.map((column) => String(column.attribute)).join('\0'),
    [columns],
  );

  const previousColumnsSignature = React.useRef(columnsSignature);

  const getResolvedCellValue = React.useCallback(
    (row: TableSerializedRow<Row>, column?: IColumn<Row>) => {
      if (!row || !column) return undefined;

      const editedRow = editedRows?.get(row.__key_row);
      const newRow = newRows?.get(row.__key_row);
      const editedValue = editedRow?.[column.attribute];
      const newValue = newRow?.[column.attribute];
      const hasNewValue = newValue !== undefined;
      const isEdited = editedValue !== undefined;

      return hasNewValue ? newValue : isEdited ? editedValue : row[column.attribute];
    },
    [editedRows, newRows],
  );

  const searchOccurrences = React.useMemo<TableSearchOccurrence[]>(() => {
    const query = searchState.query;
    if (!query) return [];

    const searchableRows = analysisMode ? analysisRows : serializedRows;
    const options = {
      matchCase: searchState.matchCase,
      wholeWord: searchState.wholeWord,
    };
    const occurrences: TableSearchOccurrence[] = [];

    searchableRows.forEach((row) => {
      columns.forEach((column, colIndex) => {
        const value = getResolvedCellValue(row, column);
        const serializedValue = serializeTableValue(value, column.type, { nullAsEmpty: true });
        const canReplace =
          !!column.editable &&
          column.type !== 'autocomplete' &&
          column.type !== 'autocomplete-multi' &&
          !row.__is_removed && (!!onEditBatch || (row.__is_new_row ? !!onEditNewRow : !!onEditRow));

        if (findSearchIndex(serializedValue, query, options) !== -1) {
          occurrences.push({
            rowIndex: row.__index_row,
            colIndex,
            key: cellKey(row.__index_row, colIndex),
            canReplace,
          });
        }
      });
    });

    return occurrences;
  }, [
    analysisMode,
    analysisRows,
    columns,
    getResolvedCellValue,
    onEditNewRow,
    onEditBatch,
    onEditRow,
    searchState.matchCase,
    searchState.query,
    searchState.wholeWord,
    serializedRows,
  ]);
  const activeSearchIndex =
    searchOccurrences.length && searchState.activeIndex < searchOccurrences.length
      ? searchState.activeIndex
      : 0;
  const activeSearchOccurrence = searchOccurrences[activeSearchIndex];
  const activeSearchCellKey = searchState.open ? activeSearchOccurrence?.key : undefined;
  const canReplaceCurrent = !!activeSearchOccurrence?.canReplace;
  const canReplaceAll = searchOccurrences.some((occurrence) => occurrence.canReplace);
  const searchMatchKeys = React.useMemo(() => {
    if (!searchState.open) return new Set<string>();

    return new Set(searchOccurrences.map((occurrence) => occurrence.key));
  }, [searchOccurrences, searchState.open]);
  const initialAnalysisModeAppliedRef = React.useRef(false);

  const getSortState = React.useCallback(
    (column: IColumn<Row>) => {
      const sortIndex = sort?.findIndex((item) => item.columnName === column.attribute) ?? -1;
      if (sortIndex === -1) return undefined;

      return {
        sortType: sort[sortIndex].sortType,
        order: sort.length > 1 ? sortIndex + 1 : undefined,
      };
    },
    [sort],
  );

  const scrollDefaultCellIntoView = React.useCallback(
    (rowIndex: number, colIndex: number) => {
      const container = refScrollContainer.current;
      if (!container) return;

      const cellTop = (rowIndex + 1) * rowHeight;
      const cellBottom = cellTop + rowHeight;
      const visibleTop = container.scrollTop + rowHeight;
      const visibleBottom = container.scrollTop + container.clientHeight;
      let top = container.scrollTop;

      if (cellTop < visibleTop) {
        top = Math.max(0, cellTop - rowHeight);
      } else if (cellBottom > visibleBottom) {
        top = cellBottom - container.clientHeight;
      }

      const sizes = columnsSizeRef.current;
      let cellLeft = rowNumberColumnWidth;
      for (let i = 0; i < colIndex; i++) cellLeft += sizes[i] || 0;

      const cellRight = cellLeft + (sizes[colIndex] || 0);
      const visibleLeft = container.scrollLeft + rowNumberColumnWidth;
      const visibleRight = container.scrollLeft + container.clientWidth;
      let left = container.scrollLeft;

      if (cellLeft < visibleLeft) {
        left = Math.max(0, cellLeft - rowNumberColumnWidth);
      } else if (cellRight > visibleRight) {
        left = cellRight - container.clientWidth;
      }

      const nextScroll = { left, top };
      container.scrollLeft = nextScroll.left;
      container.scrollTop = nextScroll.top;
      defaultScrollRef.current = nextScroll;
      setScroll(nextScroll);
    },
    [rowHeight, rowNumberColumnWidth],
  );

  const scrollAnalysisCellIntoView = React.useCallback(
    (rowIndex: number, colIndex: number) => {
      const container = refAnalysisScrollContainer.current;
      if (!container) return;

      const cellTop = (colIndex + 1) * rowHeight;
      const cellBottom = cellTop + rowHeight;
      const visibleTop = container.scrollTop + rowHeight;
      const visibleBottom = container.scrollTop + container.clientHeight - rowHeight;
      let top = container.scrollTop;

      if (cellTop < visibleTop) {
        top = Math.max(0, cellTop - rowHeight);
      } else if (cellBottom > visibleBottom) {
        top = cellBottom - container.clientHeight + rowHeight;
      }

      const rowPosition = analysisRowsRef.current.findIndex((row) => row.__index_row === rowIndex);
      if (rowPosition === -1) return;

      const sizes = analysisColumnsSizeRef.current;
      const pinnedWidth = rowNumberColumnWidth + (sizes[0] || 0);
      let cellLeft = pinnedWidth;
      for (let i = 1; i <= rowPosition; i++) cellLeft += sizes[i] || 0;

      const cellRight = cellLeft + (sizes[rowPosition + 1] || 0);
      let left = container.scrollLeft;

      if (cellLeft < container.scrollLeft + pinnedWidth) {
        left = Math.max(0, cellLeft - pinnedWidth);
      } else if (cellRight > container.scrollLeft + container.clientWidth) {
        left = cellRight - container.clientWidth;
      }

      container.scrollLeft = left;
      container.scrollTop = top;
    },
    [rowHeight, rowNumberColumnWidth],
  );

  const scrollCellIntoView = React.useCallback(
    (rowIndex: number, colIndex: number) => {
      if (analysisModeRef.current) {
        scrollAnalysisCellIntoView(rowIndex, colIndex);
        return;
      }

      scrollDefaultCellIntoView(rowIndex, colIndex);
    },
    [scrollAnalysisCellIntoView, scrollDefaultCellIntoView],
  );

  const updateSearchOverlayPosition = React.useCallback(() => {
    const container = refScrollContainer.current;
    const rect = container?.getBoundingClientRect();
    if (!rect) return;

    setSearchOverlayPosition({
      top: rect.top + 8,
      right: window.innerWidth - rect.right + 8,
    });
  }, []);

  const handleOpenTableSearch = React.useCallback(() => {
    if (searchCloseTimeoutRef.current) {
      window.clearTimeout(searchCloseTimeoutRef.current);
      searchCloseTimeoutRef.current = undefined;
    }

    updateSearchOverlayPosition();
    setSearchClosing(false);
    setSearchState((prevState) => ({ ...prevState, open: true }));

    window.requestAnimationFrame(() => {
      const input = refScrollContainer.current?.querySelector(
        `.${styles.table_search_input}`,
      ) as HTMLInputElement | null;

      input?.focus();
      input?.select();
    });
  }, [updateSearchOverlayPosition]);

  const handleCloseTableSearch = React.useCallback(() => {
    if (searchCloseTimeoutRef.current) {
      window.clearTimeout(searchCloseTimeoutRef.current);
    }

    setSearchClosing(true);
    refScrollContainer.current?.focus();

    searchCloseTimeoutRef.current = window.setTimeout(() => {
      setSearchState({
        open: false,
        replaceOpen: false,
        query: '',
        replace: '',
        matchCase: false,
        wholeWord: false,
        activeIndex: 0,
      });
      setSearchClosing(false);
      searchCloseTimeoutRef.current = undefined;
    }, TABLE_SEARCH_CLOSE_ANIMATION_MS);
  }, []);

  const handleSearchQueryChange = React.useCallback((query: string) => {
    setSearchState((prevState) => ({ ...prevState, query, activeIndex: 0 }));
  }, []);

  const handleReplaceChange = React.useCallback((replace: string) => {
    setSearchState((prevState) => ({ ...prevState, replace }));
  }, []);

  const handleReplaceOpenChange = React.useCallback((replaceOpen: boolean) => {
    setSearchState((prevState) => ({ ...prevState, replaceOpen }));
  }, []);

  const handleToggleMatchCase = React.useCallback(() => {
    setSearchState((prevState) => ({
      ...prevState,
      matchCase: !prevState.matchCase,
      activeIndex: 0,
    }));
  }, []);

  const handleToggleWholeWord = React.useCallback(() => {
    setSearchState((prevState) => ({
      ...prevState,
      wholeWord: !prevState.wholeWord,
      activeIndex: 0,
    }));
  }, []);

  const handleSearchMove = React.useCallback(
    (step: number) => {
      if (!searchOccurrences.length) return;

      setSearchState((prevState) => ({
        ...prevState,
        activeIndex:
          (prevState.activeIndex + step + searchOccurrences.length) % searchOccurrences.length,
      }));
    },
    [searchOccurrences.length],
  );

  const handleSearchNext = React.useCallback(() => {
    handleSearchMove(1);
  }, [handleSearchMove]);

  const handleSearchPrevious = React.useCallback(() => {
    handleSearchMove(-1);
  }, [handleSearchMove]);

  const onSaveCell = React.useCallback(
    (
      indexRow: number,
      rowColumnKey: string,
      newValue: TableCellEditValue,
      keepEditing?: boolean,
      replicateSelectedCells = true,
    ) => {
      if (!keepEditing) {
        setCellEditingKey(null);
        setCellEditInitialValue(undefined);
        refScrollContainer.current?.focus();
        window.requestAnimationFrame(() => refScrollContainer.current?.focus());
      }

      const edits: TableCellEdit[] = [];
      const dispatchBatch = () => {
        if (onEditBatch && edits.length) onEditBatch({ source: 'edit', edits });
      };
      const saveCell = (rowIndex: number, attribute: string) => {
        const row = serializedRowsRef.current[rowIndex];

        if (!row || row.__is_removed) return;

        if (onEditBatch) {
          edits.push(captureTableCellEdit(row, rowIndex, attribute, newValue));
          return;
        }

        if (row.__is_new_row) {
          onEditNewRow?.(row.__key_row, attribute, newValue);
          return;
        }

        onEditRow?.(row?.__row_index ?? rowIndex, attribute, newValue, row?.__key_row);
      };

      const columnIndex = columnsRef.current.findIndex(
        (column) => String(column.attribute) === rowColumnKey,
      );
      const selectedCells = analysisModeRef.current
        ? analysisSelectedCellsRef.current
        : selectedCellsRef.current;
      const editedCellKey = columnIndex === -1 ? null : cellKey(indexRow, columnIndex);
      const shouldReplicate =
        replicateSelectedCells &&
        selectedCells.size > 1 &&
        editedCellKey !== null &&
        selectedCells.has(editedCellKey);

      if (!shouldReplicate) {
        saveCell(indexRow, rowColumnKey);
        dispatchBatch();
        return;
      }

      selectedCells.forEach((key) => {
        const [rowIndex, colIndex] = key.split(':').map(Number);
        const row = serializedRowsRef.current[rowIndex];
        const column = columnsRef.current[colIndex];

        if (!row || row.__is_removed || !column?.editable) return;
        if (column.type === 'autocomplete') {
          if (Array.isArray(newValue) || !column.dataAutocomplete?.includes(String(newValue))) {
            return;
          }
        }
        if (!onEditBatch && (row.__is_new_row ? !onEditNewRow : !onEditRow)) return;

        saveCell(rowIndex, String(column.attribute));
      });
      dispatchBatch();
    },
    [onEditBatch, onEditNewRow, onEditRow],
  );

  const replaceSearchOccurrence = React.useCallback(
    (occurrence: TableSearchOccurrence, replaceAll: boolean, collectedEdits?: TableCellEdit[]) => {
      if (!occurrence.canReplace || !searchState.query) return false;

      const row = serializedRowsRef.current[occurrence.rowIndex];
      const column = columnsRef.current[occurrence.colIndex];
      if (!row || row.__is_removed || !column?.editable) return false;
      if (column.type === 'autocomplete' || column.type === 'autocomplete-multi') return false;

      const value = getResolvedCellValue(row, column);
      const serializedValue = serializeTableValue(value, column.type, { nullAsEmpty: true });
      const nextValue = replaceSearchValue(
        serializedValue,
        searchState.query,
        searchState.replace,
        {
          matchCase: searchState.matchCase,
          wholeWord: searchState.wholeWord,
        },
        replaceAll,
      );

      if (nextValue === serializedValue) return false;

      if (onEditBatch) {
        const edit = captureTableCellEdit(row, row.__index_row, String(column.attribute), nextValue);
        if (collectedEdits) collectedEdits.push(edit);
        else onEditBatch({ source: 'replace-current', edits: [edit] });
      } else {
        onSaveCell(row.__index_row, String(column.attribute), nextValue, true, false);
      }

      return true;
    },
    [
      getResolvedCellValue,
      onSaveCell,
      onEditBatch,
      searchState.matchCase,
      searchState.query,
      searchState.replace,
      searchState.wholeWord,
    ],
  );

  const handleReplaceCurrent = React.useCallback(() => {
    if (!activeSearchOccurrence) return;

    replaceSearchOccurrence(activeSearchOccurrence, false);
  }, [activeSearchOccurrence, replaceSearchOccurrence]);

  const handleReplaceAll = React.useCallback(() => {
    const edits: TableCellEdit[] = [];
    searchOccurrences.forEach((occurrence) => replaceSearchOccurrence(occurrence, true, onEditBatch ? edits : undefined));
    if (onEditBatch && edits.length) onEditBatch({ source: 'replace-all', edits });
    setSearchState((prevState) => ({ ...prevState, activeIndex: 0 }));
  }, [onEditBatch, replaceSearchOccurrence, searchOccurrences]);

  const onBlurCell = React.useCallback(() => {
    setCellEditingKey(null);
    setCellEditInitialValue(undefined);
    refScrollContainer.current?.focus();
  }, []);

  const handleDoubleClickCell = React.useCallback(
    (rowColumnKey: string) => {
      const [keyRow, attribute] = rowColumnKey.split(':');
      const columnIndex = columnsRef.current.findIndex(
        (item) => String(item.attribute) === attribute,
      );
      const row = serializedRowsRef.current.find((item) => String(item.__key_row) === keyRow);
      const column = columnsRef.current[columnIndex];

      if (!row || row.__is_removed || !column?.editable) return;

      scrollCellIntoView(row.__index_row, columnIndex);
      setCellEditInitialValue(undefined);
      setCellEditingKey(rowColumnKey);
    },
    [scrollCellIntoView],
  );

  const notifySelectedCell = React.useCallback(
    (rowIndex: number, colIndex: number) => {
      const row = serializedRowsRef.current[rowIndex];
      const column = columnsRef.current[colIndex];

      if (!row || !column) return;

      const value = getResolvedCellValue(row, column);

      onSelectCellData?.({
        row,
        column,
        value,
        rowIndex,
        colIndex,
      });
    },
    [getResolvedCellValue, onSelectCellData],
  );

  const selectDefaultRange = React.useCallback(
    (anchor: TableCellPosition, target: TableCellPosition) => {
      const minRow = Math.min(anchor.rowIndex, target.rowIndex);
      const maxRow = Math.max(anchor.rowIndex, target.rowIndex);
      const minCol = Math.min(anchor.colIndex, target.colIndex);
      const maxCol = Math.max(anchor.colIndex, target.colIndex);

      setSelectedCells(() => {
        const next = new Set<string>();
        for (let rowIndex = minRow; rowIndex <= maxRow; rowIndex++)
          for (let colIndex = minCol; colIndex <= maxCol; colIndex++)
            next.add(cellKey(rowIndex, colIndex));
        return next;
      });
    },
    [],
  );

  const handleSelectCell = React.useCallback(
    (rowIndex: number, colIndex: number) => {
      if (ignoreNextClickRef.current) {
        ignoreNextClickRef.current = false;
        return;
      }

      refScrollContainer.current?.focus();
      notifySelectedCell(rowIndex, colIndex);

      if (!window.shiftPressed || !lastSelectedCellRef.current) {
        lastSelectedCellRef.current = { rowIndex, colIndex };
      }
      arrowCursorRef.current = { rowIndex, colIndex };

      if (isPrimaryShortcutPressed()) {
        setSelectedCells((prev) => {
          const next = new Set(prev);
          const key = cellKey(rowIndex, colIndex);
          next.has(key) ? next.delete(key) : next.add(key);
          return next;
        });
      } else if (window.shiftPressed && lastSelectedCellRef.current) {
        const anchor = lastSelectedCellRef.current;
        selectDefaultRange(anchor, { rowIndex, colIndex });
      } else {
        setSelectedCells(new Set([cellKey(rowIndex, colIndex)]));
      }
    },
    [notifySelectedCell, selectDefaultRange],
  );

  const handleSelectColumn = React.useCallback(
    (colIndex: number, event: React.MouseEvent<HTMLElement, MouseEvent>) => {
      const rows = serializedRowsRef.current;
      if (!rows.length) return;

      const anchor = lastSelectedCellRef.current;
      const shouldAppend = isPrimaryShortcutPressed(event);
      const shouldSelectRange = event.shiftKey && !shouldAppend && anchor;

      if (!shouldSelectRange) {
        lastSelectedCellRef.current = { rowIndex: 0, colIndex };
      }

      arrowCursorRef.current = { rowIndex: 0, colIndex };
      notifySelectedCell(0, colIndex);

      setSelectedCells((prev) => {
        const next = shouldAppend ? new Set(prev) : new Set<string>();
        const minCol = shouldSelectRange ? Math.min(anchor.colIndex, colIndex) : colIndex;
        const maxCol = shouldSelectRange ? Math.max(anchor.colIndex, colIndex) : colIndex;

        rows.forEach((_, rowIndex) => {
          for (let columnIndex = minCol; columnIndex <= maxCol; columnIndex++) {
            next.add(cellKey(rowIndex, columnIndex));
          }
        });

        return next;
      });
    },
    [notifySelectedCell],
  );

  const selectAnalysisRange = React.useCallback(
    (
      anchor: { rowIndex: number; colIndex: number },
      target: { rowIndex: number; colIndex: number },
    ) => {
      const rowsToAnalyze = analysisRowsRef.current;
      const anchorRowPosition = rowsToAnalyze.findIndex(
        (row) => row.__index_row === anchor.rowIndex,
      );
      const targetRowPosition = rowsToAnalyze.findIndex(
        (row) => row.__index_row === target.rowIndex,
      );

      if (anchorRowPosition === -1 || targetRowPosition === -1) return;

      const minField = Math.min(anchor.colIndex, target.colIndex);
      const maxField = Math.max(anchor.colIndex, target.colIndex);
      const minRowPosition = Math.min(anchorRowPosition, targetRowPosition);
      const maxRowPosition = Math.max(anchorRowPosition, targetRowPosition);

      setAnalysisSelectedCells(() => {
        const next = new Set<string>();
        for (let rowPosition = minRowPosition; rowPosition <= maxRowPosition; rowPosition++) {
          const rowIndex = rowsToAnalyze[rowPosition]?.__index_row;
          if (rowIndex === undefined) continue;
          for (let fieldIndex = minField; fieldIndex <= maxField; fieldIndex++) {
            next.add(cellKey(rowIndex, fieldIndex));
          }
        }
        return next;
      });
    },
    [],
  );

  const handleSelectAnalysisCell = React.useCallback(
    (rowIndex: number, colIndex: number) => {
      if (ignoreNextClickRef.current) {
        ignoreNextClickRef.current = false;
        return;
      }

      refScrollContainer.current?.focus();
      notifySelectedCell(rowIndex, colIndex);

      if (!window.shiftPressed || !lastAnalysisSelectedCellRef.current) {
        lastAnalysisSelectedCellRef.current = { rowIndex, colIndex };
      }
      analysisArrowCursorRef.current = { rowIndex, colIndex };

      if (isPrimaryShortcutPressed()) {
        setAnalysisSelectedCells((prev) => {
          const next = new Set(prev);
          const key = cellKey(rowIndex, colIndex);
          next.has(key) ? next.delete(key) : next.add(key);
          return next;
        });
      } else if (window.shiftPressed && lastAnalysisSelectedCellRef.current) {
        selectAnalysisRange(lastAnalysisSelectedCellRef.current, { rowIndex, colIndex });
      } else {
        setAnalysisSelectedCells(new Set([cellKey(rowIndex, colIndex)]));
      }
    },
    [notifySelectedCell, selectAnalysisRange],
  );

  const handleStartCellDrag = React.useCallback(
    (rowIndex: number, colIndex: number, event: React.MouseEvent<HTMLElement, MouseEvent>) => {
      if (event.button !== 0 || isPrimaryShortcutPressed(event) || event.shiftKey) return;
      if (cellEditingKeyRef.current) return;

      event.preventDefault();

      const anchor = { rowIndex, colIndex };
      dragSelectionRef.current = { mode: 'default', anchor, hasMoved: false };
      lastSelectedCellRef.current = anchor;
      arrowCursorRef.current = anchor;
      refScrollContainer.current?.focus();
      notifySelectedCell(rowIndex, colIndex);
      setSelectedCells(new Set([cellKey(rowIndex, colIndex)]));
    },
    [notifySelectedCell],
  );

  const handleMoveCellDrag = React.useCallback(
    (rowIndex: number, colIndex: number) => {
      const dragSelection = dragSelectionRef.current;
      if (!dragSelection || dragSelection.mode !== 'default') return;

      const target = { rowIndex, colIndex };
      if (
        target.rowIndex === dragSelection.anchor.rowIndex &&
        target.colIndex === dragSelection.anchor.colIndex
      ) {
        return;
      }

      dragSelection.hasMoved = true;
      arrowCursorRef.current = target;
      selectDefaultRange(dragSelection.anchor, target);
      notifySelectedCell(rowIndex, colIndex);
    },
    [notifySelectedCell, selectDefaultRange],
  );

  const handleStartAnalysisCellDrag = React.useCallback(
    (rowIndex: number, colIndex: number, event: React.MouseEvent<HTMLElement, MouseEvent>) => {
      if (event.button !== 0 || isPrimaryShortcutPressed(event) || event.shiftKey) return;
      if (cellEditingKeyRef.current) return;

      event.preventDefault();

      const anchor = { rowIndex, colIndex };
      dragSelectionRef.current = { mode: 'analysis', anchor, hasMoved: false };
      lastAnalysisSelectedCellRef.current = anchor;
      analysisArrowCursorRef.current = anchor;
      refScrollContainer.current?.focus();
      notifySelectedCell(rowIndex, colIndex);
      setAnalysisSelectedCells(new Set([cellKey(rowIndex, colIndex)]));
    },
    [notifySelectedCell],
  );

  const handleMoveAnalysisCellDrag = React.useCallback(
    (rowIndex: number, colIndex: number) => {
      const dragSelection = dragSelectionRef.current;
      if (!dragSelection || dragSelection.mode !== 'analysis') return;

      const target = { rowIndex, colIndex };
      if (
        target.rowIndex === dragSelection.anchor.rowIndex &&
        target.colIndex === dragSelection.anchor.colIndex
      ) {
        return;
      }

      dragSelection.hasMoved = true;
      analysisArrowCursorRef.current = target;
      selectAnalysisRange(dragSelection.anchor, target);
      notifySelectedCell(rowIndex, colIndex);
    },
    [notifySelectedCell, selectAnalysisRange],
  );

  const handleSelectAllCells = React.useCallback(() => {
    const totalColumns = columnsRef.current.length;
    if (!totalColumns) return false;

    if (analysisModeRef.current) {
      const rowsToAnalyze = analysisRowsRef.current;
      if (!rowsToAnalyze.length) return false;

      const next = new Set<string>();
      rowsToAnalyze.forEach((row) => {
        for (let colIndex = 0; colIndex < totalColumns; colIndex++) {
          next.add(cellKey(row.__index_row, colIndex));
        }
      });

      const firstCell = { rowIndex: rowsToAnalyze[0].__index_row, colIndex: 0 };
      lastAnalysisSelectedCellRef.current = firstCell;
      analysisArrowCursorRef.current = firstCell;
      setAnalysisSelectedCells(next);
      notifySelectedCell(firstCell.rowIndex, firstCell.colIndex);

      return true;
    }

    const rows = serializedRowsRef.current;
    if (!rows.length) return false;

    const next = new Set<string>();
    rows.forEach((_, rowIndex) => {
      for (let colIndex = 0; colIndex < totalColumns; colIndex++) {
        next.add(cellKey(rowIndex, colIndex));
      }
    });

    const firstCell = { rowIndex: 0, colIndex: 0 };
    lastSelectedCellRef.current = firstCell;
    arrowCursorRef.current = firstCell;
    setSelectedCells(next);
    notifySelectedCell(firstCell.rowIndex, firstCell.colIndex);

    return true;
  }, [notifySelectedCell]);

  const handleContextMenu = (event: React.MouseEvent<HTMLDivElement, MouseEvent>) => {
    if (!onContextMenu) return;

    type SelectedRowEntry = [rowIndex: number, colIndices: number[]];

    const cellKeys = [...(analysisMode ? analysisSelectedCellsRef.current : selectedCellsRef.current)];
    const rows = serializedRowsRef.current;
    const currentColumns = columnsRef.current;

    let selectedRowEntriesCache: SelectedRowEntry[] | undefined;
    let cellsTextCache: string | undefined;
    let rowsTextCache: string | undefined;
    let rowsJsonCache: string | undefined;
    let rowsCache: Record<string, unknown>[] | undefined;
    let selectedCellRowsCache: Record<string, unknown>[] | undefined;
    let selectedCellsCache: ITableContextMenuCellData<Row>[] | undefined;

    const getCellValue = (rowIndex: number, column?: IColumn<Row>) => {
      return getResolvedCellValue(rows[rowIndex], column);
    };

    const buildRowObject = (rowIndex: number, columnsToUse: IColumn<Row>[]) => {
      return Object.fromEntries(
        columnsToUse.map((column) => [column.attribute, getCellValue(rowIndex, column) ?? null]),
      );
    };

    const getSelectedRowEntries = () => {
      if (selectedRowEntriesCache !== undefined) return selectedRowEntriesCache;

      const rowMap = new Map<number, number[]>();

      cellKeys.forEach((key) => {
        const [rowIndex, colIndex] = key.split(':').map(Number);

        if (!rowMap.has(rowIndex)) rowMap.set(rowIndex, []);
        rowMap.get(rowIndex)!.push(colIndex);
      });

      selectedRowEntriesCache = [...rowMap.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([rowIndex, colIndices]) => [
          rowIndex,
          [...colIndices].sort((a, b) => a - b),
        ]);

      return selectedRowEntriesCache;
    };

    const getRows = () => {
      if (rowsCache !== undefined) return rowsCache;

      rowsCache = getSelectedRowEntries().map(([rowIndex]) => {
        return buildRowObject(rowIndex, currentColumns);
      });

      return rowsCache;
    };

    const getSelectedCellRows = () => {
      if (selectedCellRowsCache !== undefined) return selectedCellRowsCache;

      selectedCellRowsCache = getSelectedRowEntries().map(([rowIndex, colIndices]) => {
        const selectedColumns = colIndices
          .map((colIndex) => currentColumns[colIndex])
          .filter((column): column is IColumn<Row> => !!column);

        return buildRowObject(rowIndex, selectedColumns);
      });

      return selectedCellRowsCache;
    };

    const getSelectedCells = () => {
      if (selectedCellsCache !== undefined) return selectedCellsCache;

      const selectedCells: ITableContextMenuCellData<Row>[] = [];

      getSelectedRowEntries().forEach(([rowIndex, colIndices]) => {
        const row = rows[rowIndex];
        if (!row) return;

        colIndices.forEach((colIndex) => {
          const column = currentColumns[colIndex];
          if (!column) return;

          selectedCells.push({ row, column, rowIndex, colIndex });
        });
      });

      selectedCellsCache = selectedCells;
      return selectedCellsCache;
    };

    const getCellsText = () => {
      if (cellsTextCache !== undefined) return cellsTextCache;

      cellsTextCache = getSelectedRowEntries()
        .map(([rowIndex, colIndices]) => {
          return colIndices
            .map((colIndex) => serializeTableCopyValue(getCellValue(rowIndex, currentColumns[colIndex])))
            .join(', ');
        })
        .join('\n');

      return cellsTextCache;
    };

    const getRowsText = () => {
      if (rowsTextCache !== undefined) return rowsTextCache;

      rowsTextCache = getSelectedRowEntries()
        .map(([rowIndex]) => {
          return currentColumns
            .map((column) => serializeTableCopyValue(getCellValue(rowIndex, column)))
            .join(', ');
        })
        .join('\n');

      return rowsTextCache;
    };

    const getRowsJson = () => {
      if (rowsJsonCache !== undefined) return rowsJsonCache;

      const rowObjects = getRows();

      rowsJsonCache =
        rowObjects.length === 1
          ? JSON.stringify(rowObjects[0], null, 2)
          : JSON.stringify(rowObjects, null, 2);

      return rowsJsonCache;
    };

    onContextMenu(event, {
      getCellsText,
      getRowsText,
      getRowsJson,
      getRows,
      getSelectedCellRows,
      getSelectedCells,
    });
  };

  const enterAnalysisMode = React.useCallback(
    (
      rowsToAnalyze: TableSerializedRow<Row>[],
      selectedCells: Set<string>,
      anchor?: TableCellPosition | null,
    ) => {
      if (!rowsToAnalyze.length) return;

      const firstColumnMinSize = Math.ceil(
        Math.max(
          0,
          ...columnsRef.current.map((column) =>
            calculateTextHtmlWidth(`${column.label} ${column.info ?? ''}`),
          ),
        ) +
          40,
      );
      const rowColumnsMinSize = rowsToAnalyze.map((row) =>
        Math.ceil(calculateTextHtmlWidth(t('table.rowNumber', { number: Number(row.__index_row) + 1 })) + 40),
      );
      const minSizes = [firstColumnMinSize, ...rowColumnsMinSize];
      const sizes = minSizes.map((size) => {
        const defaultSize = size > defaultColumnSize ? size : defaultColumnSize;
        return defaultSize > maxColumnSize ? maxColumnSize : defaultSize;
      });
      const fallbackCell = selectedCells.size
        ? (() => {
            const [rowIndex, colIndex] = [...selectedCells][0].split(':').map(Number);
            return { rowIndex, colIndex };
          })()
        : { rowIndex: rowsToAnalyze[0].__index_row, colIndex: 0 };

      setAnalysisRows(rowsToAnalyze);
      setAnalysisMinColumnsSize(minSizes);
      setAnalysisColumnsSize(sizes);
      setAnalysisSelectedCells(
        selectedCells.size
          ? new Set(selectedCells)
          : new Set([cellKey(fallbackCell.rowIndex, fallbackCell.colIndex)]),
      );
      lastAnalysisSelectedCellRef.current = anchor ?? fallbackCell;
      analysisArrowCursorRef.current = anchor ?? fallbackCell;
      captureDefaultScroll();
      setAnalysisMode(true);
    },
    [captureDefaultScroll, defaultColumnSize, maxColumnSize, t],
  );

  const resetAnalysisMode = React.useCallback(() => {
    setAnalysisMode(false);
    setAnalysisRows([]);
    setAnalysisColumnsSize([]);
    setAnalysisMinColumnsSize([]);
    setAnalysisSelectedCells(new Set());
    lastAnalysisSelectedCellRef.current = null;
    analysisArrowCursorRef.current = null;
  }, []);

  useTableCellDragEnd({
    dragSelectionRef,
    ignoreNextClickRef,
  });

  useTableKeyboardEvents<Row>({
    scrollContainerRef: refScrollContainer,
    searchOpen: searchState.open,
    analysisMode,
    analysisModeRef,
    analysisModeEnterRef,
    cellEditingKeyRef,
    selectedCellsRef,
    analysisSelectedCellsRef,
    selectedRowsRef,
    serializedRowsRef,
    analysisRowsRef,
    columnsRef,
    lastSelectedCellRef,
    lastAnalysisSelectedCellRef,
    arrowCursorRef,
    analysisArrowCursorRef,
    handleCloseTableSearch,
    handleOpenTableSearch,
    handleSelectAllCells,
    enterAnalysisMode,
    getResolvedCellValue,
    notifySelectedCell,
    scrollCellIntoView,
    scrollDefaultCellIntoView,
    scrollAnalysisCellIntoView,
    selectDefaultRange,
    selectAnalysisRange,
    setAnalysisMode,
    setCellEditInitialValue,
    setCellEditingKey,
    setSelectedCells,
    setAnalysisSelectedCells,
  });

  useTableClipboardPaste<Row>({
    scrollContainerRef: refScrollContainer,
    analysisModeRef,
    cellEditingKeyRef,
    selectedCellsRef,
    analysisSelectedCellsRef,
    serializedRowsRef,
    columnsRef,
    onEditRow,
    onEditNewRow,
    onEditBatch,
    onSaveCell,
  });

  useTableSearchEffects({
    activeIndex: searchState.activeIndex,
    activeOccurrence: activeSearchOccurrence,
    heightBodyContainer,
    occurrencesLength: searchOccurrences.length,
    open: searchState.open,
    searchCloseTimeoutRef,
    widthBodyContainer,
    scrollCellIntoView,
    setSearchState,
    updateSearchOverlayPosition,
  });

  useTableAnalysisModeEffects<Row>({
    analysisMode,
    analysisModeRef,
    analysisRowsRef,
    columnsLength: columns.length,
    columnsSignature,
    preserveAnalysisOnColumnChange: columnVisibilityEnabled,
    initialAnalysisMode,
    initialAnalysisModeAppliedRef,
    serializedRows,
    serializedRowsRef,
    enterAnalysisMode,
    resetAnalysisMode,
    setAnalysisRows,
  });

  React.useLayoutEffect(() => {
    if (previousColumnsSignature.current === columnsSignature) return;
    previousColumnsSignature.current = columnsSignature;
    if (!columnVisibilityEnabled) return;

    setSelectedCells(new Set());
    setAnalysisSelectedCells(new Set());
    lastSelectedCellRef.current = null;
    lastAnalysisSelectedCellRef.current = null;
    arrowCursorRef.current = null;
    analysisArrowCursorRef.current = null;
    dragSelectionRef.current = null;
    ignoreNextClickRef.current = false;
    setCellEditingKey(undefined);
    setCellEditInitialValue(undefined);
  }, [
    columnsSignature,
    columnVisibilityEnabled,
    setSelectedCells,
    setAnalysisSelectedCells,
    lastSelectedCellRef,
    lastAnalysisSelectedCellRef,
    arrowCursorRef,
    analysisArrowCursorRef,
    dragSelectionRef,
    ignoreNextClickRef,
  ]);

  React.useEffect(() => {
    onSelectRow?.([...selectedRows.values()]);
  }, [selectedRows]);

  React.useEffect(() => {
    if (!onSelectCellsData) return;

    const selection = analysisMode ? analysisSelectedCells : selectedCells;
    if (!selection.size) {
      onSelectCellsData(emptySelectedCells);
      return;
    }

    const analysisRowsByIndex = analysisMode
      ? new Map(analysisRows.map((row) => [row.__index_row, row]))
      : undefined;
    const cells: ITableSelectedCellData<Row>[] = [];
    for (const key of selection) {
      const [rowIndex, colIndex] = key.split(':').map(Number);
      const row = analysisRowsByIndex ? analysisRowsByIndex.get(rowIndex) : serializedRows[rowIndex];
      const column = columns[colIndex];
      if (!row || !column || row.__is_removed) continue;
      cells.push({ row, column, rowIndex, colIndex, value: getResolvedCellValue(row, column) });
    }
    onSelectCellsData(cells.length ? cells : emptySelectedCells);
  }, [analysisMode, analysisRows, analysisSelectedCells, columns, getResolvedCellValue,
    onSelectCellsData, selectedCells, serializedRows]);

  React.useLayoutEffect(() => {
    if (analysisMode) return;

    restoreDefaultScroll();
  }, [analysisMode, restoreDefaultScroll]);

  const noVisibleColumns = columnVisibilityEnabled && !columns.length;

  return (
    <div
      ref={refScrollContainer}
      onScroll={analysisMode || noVisibleColumns ? undefined : onScroll}
      className={styles.table_outside_container}
      onContextMenu={noVisibleColumns ? undefined : handleContextMenu}
      style={containerStyle}
      tabIndex={noVisibleColumns ? undefined : 0}
    >
      {!!loading && <MultiplesBarLoading zIndex={7} />}

      {searchState.open && !noVisibleColumns && (
        <TableSearchBar
          query={searchState.query}
          replace={searchState.replace}
          replaceOpen={searchState.replaceOpen}
          matchCase={searchState.matchCase}
          wholeWord={searchState.wholeWord}
          activeIndex={activeSearchIndex}
          total={searchOccurrences.length}
          canReplaceCurrent={canReplaceCurrent}
          canReplaceAll={canReplaceAll}
          closing={searchClosing}
          onQueryChange={handleSearchQueryChange}
          onReplaceChange={handleReplaceChange}
          onReplaceOpenChange={handleReplaceOpenChange}
          onToggleMatchCase={handleToggleMatchCase}
          onToggleWholeWord={handleToggleWholeWord}
          onReplaceCurrent={handleReplaceCurrent}
          onReplaceAll={handleReplaceAll}
          onNext={handleSearchNext}
          onPrevious={handleSearchPrevious}
          onClose={handleCloseTableSearch}
        />
      )}

      {noVisibleColumns ? (
        <div className={styles.no_visible_columns} role="status">
          {t('table.noVisibleColumns')}
        </div>
      ) : analysisMode ? (
        <TableAnalysisView
          columns={columns}
          rows={analysisRows}
          rowHeight={rowHeight}
          columnsSize={visibleAnalysisColumnsSize}
          minColumnsSize={visibleAnalysisMinColumnsSize}
          editedRows={editedRows}
          newRows={newRows}
          cellEditingKey={cellEditingKey}
          cellEditInitialValue={cellEditInitialValue}
          scrollContainerRef={refAnalysisScrollContainer}
          selectedCells={analysisSelectedCells}
          searchMatches={searchMatchKeys}
          activeSearchCellKey={activeSearchCellKey}
          onResizeColumn={onResizeAnalysisColumn}
          onDoubleClick={handleDoubleClickCell}
          onEditCell={onSaveCell}
          onBlurCell={onBlurCell}
          onSelectCell={handleSelectAnalysisCell}
          onStartCellDrag={handleStartAnalysisCellDrag}
          onMoveCellDrag={handleMoveAnalysisCellDrag}
          onCellLinkClick={onCellLinkClick}
          onCellLinkPreviewClick={onCellLinkPreviewClick}
          cellLinkClickMode={cellLinkClickMode}
          cellLinkTooltip={cellLinkTooltip}
        />
      ) : (
        <TableDefaultView
          columns={columns}
          rows={serializedRows}
          rowHeight={rowHeight}
          columnsSize={columnsSize}
          minColumnsSize={minColumnsSize}
          editedRows={editedRows}
          newRows={newRows}
          cellEditingKey={cellEditingKey}
          cellEditInitialValue={cellEditInitialValue}
          selectedCells={selectedCells}
          searchMatches={searchMatchKeys}
          activeSearchCellKey={activeSearchCellKey}
          selectedRows={selectedRows}
          columnsIndexToRender={columnsDetails.columnsIndexToRender}
          firstRowIndex={rowsDetails.first}
          lastRowIndex={rowsDetails.last}
          getSortState={getSortState}
          onResizeColumn={onResize}
          onSort={onSort}
          onDoubleClick={handleDoubleClickCell}
          onEditCell={onSaveCell}
          onBlurCell={onBlurCell}
          onSelectCell={handleSelectCell}
          onStartCellDrag={handleStartCellDrag}
          onMoveCellDrag={handleMoveCellDrag}
          onSelectColumn={handleSelectColumn}
          onCellLinkClick={onCellLinkClick}
          onCellLinkPreviewClick={onCellLinkPreviewClick}
          cellLinkClickMode={cellLinkClickMode}
          cellLinkTooltip={cellLinkTooltip}
        />
      )}
    </div>
  );
}

export default Table;
