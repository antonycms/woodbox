import React from 'react';
import { editor } from '@renderer/components/Editor/monaco';
import { useThemeStore } from '@renderer/stores/Theme';
import styles from '../../styles.module.css';

let sqlTokenizerReady: Promise<string> | undefined;

interface ISqlPreviewProps {
  sql: string;
  mirrorRef?: React.Ref<HTMLPreElement>;
}

export const SqlPreview = ({ sql, mirrorRef }: ISqlPreviewProps) => {
  const theme = useThemeStore((state) => state.activeTheme.editor);
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    sqlTokenizerReady ??= editor.colorize('', 'sql', {});
    sqlTokenizerReady.then(() => {
      if (active) setReady(true);
    }).catch(() => {
      sqlTokenizerReady = undefined;
    });
    return () => { active = false; };
  }, []);

  const highlightedLines = React.useMemo(
    () => ready ? editor.tokenize(sql, 'sql') : undefined,
    [ready, sql],
  );

  const colors: Partial<Record<string, string>> = {
    keyword: theme.keywordColor,
    identifier: theme.identifierColor,
    type: theme.stringColor,
    predefined: theme.stringColor,
    string: theme.stringColor,
    number: theme.numberColor,
    delimiter: theme.delimiterColor,
  };

  return (
    <pre
      ref={mirrorRef}
      aria-hidden={mirrorRef ? true : undefined}
      className={mirrorRef
        ? `${styles.queryApprovalPreview} ${styles.queryApprovalMirror}`
        : styles.queryApprovalPreview}
    >
      <code>{highlightedLines ? sql.split(/\r\n|\r|\n/).map((line, index) => (
        <React.Fragment key={index}>
          {index > 0 && '\n'}
          {highlightedLines[index]?.map((token, tokenIndex, tokens) => {
            const value = line.slice(token.offset, tokens[tokenIndex + 1]?.offset);
            const color = colors[token.type.split('.')[0]];
            return <span key={token.offset} style={color ? { color } : undefined}>{value}</span>;
          }) ?? line}
        </React.Fragment>
      )) : sql}</code>
    </pre>
  );
};
