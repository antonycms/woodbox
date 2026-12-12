import React from 'react';
import styles from './styles.module.css';

const overscan = 3;

interface Props {
  itemCount: number;
  itemSize: number;
  rowKeys: string[];
  getDepth(index: number): number;
  children(index: number, tabIndex: number): React.ReactNode;
}

// Virtualize against the modal viewport, without giving the tree a scrollbar of its own.
export const StructureList = ({ itemCount, itemSize, rowKeys, getDepth, children }: Props) => {
  const listRef = React.useRef<HTMLDivElement>(null);
  const [activeKey, setActiveKey] = React.useState<string>();
  const [focusRequest, setFocusRequest] = React.useState<string>();
  const activeIndex = React.useMemo(
    () => Math.max(0, activeKey ? rowKeys.indexOf(activeKey) : 0),
    [activeKey, rowKeys],
  );
  const [{ start, end }, setRange] = React.useState({ start: 0, end: 0 });

  React.useLayoutEffect(() => {
    const list = listRef.current;
    const viewport = list?.closest<HTMLElement>('[data-settings-scroll]');
    if (!list || !viewport) return;

    let frame = 0;
    const measure = () => {
      const viewportTop = viewport.getBoundingClientRect().top + viewport.clientTop;
      const offset = viewportTop - list.getBoundingClientRect().top;
      const start = Math.max(0, Math.floor(offset / itemSize) - overscan);
      const end = Math.min(
        itemCount,
        Math.ceil((offset + viewport.clientHeight) / itemSize) + overscan,
      );
      setRange((previous) =>
        previous.start === start && previous.end === end ? previous : { start, end },
      );
    };
    const schedule = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        measure();
      });
    };

    const observer = new ResizeObserver(schedule);
    for (let element: HTMLElement | null = list; element; element = element.parentElement) {
      observer.observe(element);
      if (element === viewport) break;
    }
    viewport.addEventListener('scroll', schedule, { passive: true });
    measure();

    return () => {
      observer.disconnect();
      viewport.removeEventListener('scroll', schedule);
      cancelAnimationFrame(frame);
    };
  }, [itemCount, itemSize]);

  React.useLayoutEffect(() => {
    if (focusRequest === undefined) return;
    const row = listRef.current?.querySelector<HTMLElement>(
      `[data-structure-index="${activeIndex}"]`,
    );
    row?.focus();
    setFocusRequest(undefined);
  }, [activeIndex, focusRequest]);

  const handleKey = (event: React.KeyboardEvent<HTMLDivElement>, index: number) => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const row = event.currentTarget;
    const toggle = row.querySelector<HTMLButtonElement>('[data-tree-toggle]');
    const expanded = toggle?.getAttribute('aria-expanded') === 'true';
    const depth = getDepth(index);
    let next = index;

    switch (event.key) {
      case 'ArrowUp':
        next--;
        break;
      case 'ArrowDown':
        next++;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = itemCount - 1;
        break;
      case 'ArrowRight':
        if (!expanded && toggle && !toggle.disabled) toggle.click();
        else if (expanded && index + 1 < itemCount && getDepth(index + 1) > depth) next++;
        break;
      case 'ArrowLeft':
        if (expanded && toggle && !toggle.disabled) toggle.click();
        else {
          for (let parent = index - 1; parent >= 0; parent--) {
            if (getDepth(parent) < depth) {
              next = parent;
              break;
            }
          }
        }
        break;
      case ' ':
        if (event.target !== row) return;
        row.querySelector<HTMLInputElement>('input[type="checkbox"]')?.click();
        break;
      default:
        return;
    }

    event.preventDefault();
    const key = rowKeys[next];
    if (next !== index && key) {
      setActiveKey(key);
      setFocusRequest(key);
    }
  };

  const visibleRows = new Set<number>();
  if (itemCount) visibleRows.add(activeIndex);
  for (let index = start; index < Math.min(end, itemCount); index++) visibleRows.add(index);

  const items = [...visibleRows]
    .sort((a, b) => a - b)
    .map((index) => (
      <div
        key={rowKeys[index]}
        className={styles.virtualRow}
        data-structure-index={index}
        style={{ top: index * itemSize }}
        tabIndex={index === activeIndex ? 0 : -1}
        onFocus={() => setActiveKey(rowKeys[index])}
        onKeyDown={(event) => handleKey(event, index)}
      >
        {children(index, index === activeIndex ? 0 : -1)}
      </div>
    ));

  return (
    <div ref={listRef} className={styles.structureList} style={{ height: itemCount * itemSize }}>
      {items}
    </div>
  );
};
