import React from 'react';
import { Button } from '@renderer/components/Button';
import Editor, { type IEditorProps } from '@renderer/components/Editor';
import type { ITableSelectedCellData } from '@renderer/components/Table';
import type { IColumn } from '@renderer/components/Table/dtos';
import { useI18nStore } from '@renderer/stores/I18n';
import { useThemeStore } from '@renderer/stores/Theme';
import { LoadingPlaceholder } from '@renderer/components/Loaders/LoadingPlaceholder';
import { getSpatialPreviewData, serializePreviewValue, type ISpatialMapItem } from './spatial';
import styles from './styles.module.css';

import IconMdiCodeJson from '~icons/mdi/code-json';
import IconMdiMap from '~icons/mdi/map';

const SpatialMap = React.lazy(() => import('./components/SpatialMap'));

interface IReferenceValuePreviewProps {
  column?: Pick<IColumn, 'label' | 'attribute' | 'info'>;
  selectedCells?: ITableSelectedCellData[];
  readonly?: boolean;
  value: unknown;
  language?: IEditorProps['language'];
  onChange?(value: string): void;
}

const ReferenceValuePreview = ({
  column,
  selectedCells,
  readonly,
  value,
  onChange,
  language = 'json',
}: IReferenceValuePreviewProps) => {
  const {
    tableInfo: { data: theme },
  } = useThemeStore((state) => state.activeTheme);
  const t = useI18nStore((state) => state.t);
  const [preferredViewMode, setPreferredViewMode] = React.useState<'editor' | 'map'>('map');

  const previewValue = React.useMemo(() => serializePreviewValue(value), [value]);
  const mapItems = React.useMemo<ISpatialMapItem[]>(() => {
    if (selectedCells) {
      return selectedCells.flatMap((cell) => {
        const geoJson = getSpatialPreviewData(cell.value, cell.column);
        if (!geoJson) return [];
        const row = t('table.rowNumber', { number: cell.row.__index_row + 1 });
        return [{ geoJson, label: `${cell.column.label} · ${row}` }];
      });
    }

    const geoJson = getSpatialPreviewData(value, column);
    return geoJson ? [{ geoJson, label: column?.label || t('tabs.value') }] : [];
  }, [column, selectedCells, t, value]);
  const hasMap = mapItems.length > 0;
  const viewMode = hasMap ? preferredViewMode : 'editor';

  return (
    <div className={styles.container}>
      {hasMap && (
        <div
          className={styles.toolbar}
          style={
            {
              backgroundColor: theme.bar.backgroundColor,
              '--reference-border-color': theme.bar.borderColor,
            } as React.CSSProperties
          }
        >
          <div className={styles.title} style={{ color: theme.bar.color }}>
            {column?.label || t('tabs.value')}
          </div>

          <Button
            text
            smallIcon
            title={viewMode === 'map' ? t('tooltip.viewJson') : t('tooltip.viewMap')}
            color={theme.bar.color}
            onClick={() => setPreferredViewMode(viewMode === 'map' ? 'editor' : 'map')}
          >
            {viewMode === 'map' ? <IconMdiCodeJson width={16} /> : <IconMdiMap width={16} />}
          </Button>
        </div>
      )}

      <div className={styles.content}>
        {viewMode === 'map' ? (
          <React.Suspense fallback={<LoadingPlaceholder />}>
            <SpatialMap items={mapItems} />
          </React.Suspense>
        ) : (
          <Editor
            language={language}
            readonly={readonly}
            hidePreview
            value={previewValue}
            onChange={onChange}
          />
        )}
      </div>
    </div>
  );
};

export default ReferenceValuePreview;
