import React from 'react';
import { useI18nStore } from '@renderer/stores/I18n';
import type { IAIQueryApproval } from '@shared/types/ai';
import { CopyIcon } from '@renderer/styles/icons';
import { formatQueryApprovalSql, isReadOnlySelectQuery } from '../../utils/queryApprovals';
import styles from '../../styles.module.css';
import { SqlPreview } from './SqlPreview';

export interface IQueryApprovalApproveOptions {
  allowUnsafe?: boolean;
  sql?: string;
}

interface IQueryApprovalCardsProps {
  approvals?: IAIQueryApproval[];
  onApprove(approval: IAIQueryApproval, options?: IQueryApprovalApproveOptions): void;
  onCopy?(approval: IAIQueryApproval): void;
  onReject(approval: IAIQueryApproval): void;
}

interface IQueryApprovalCardProps {
  approval: IAIQueryApproval;
  onApprove(approval: IAIQueryApproval, options?: IQueryApprovalApproveOptions): void;
  onCopy?(approval: IAIQueryApproval): void;
  onReject(approval: IAIQueryApproval): void;
}

export const QueryApprovalCard = React.memo(
  ({ approval, onApprove, onCopy, onReject }: IQueryApprovalCardProps) => {
    const t = useI18nStore((state) => state.t);
    const [editing, setEditing] = React.useState(false);
    const [editedSql, setEditedSql] = React.useState('');
    const [unsafeConfirming, setUnsafeConfirming] = React.useState(false);
    const mirrorRef = React.useRef<HTMLPreElement>(null);
    const formattedSql = React.useMemo(
      () => formatQueryApprovalSql(approval.sql, approval.dialect),
      [approval.sql, approval.dialect],
    );
    const status = approval.status || 'pending';
    const isPending = status === 'pending';
    const executableSql = editing ? editedSql.trim() : formattedSql;
    const isUnsafe = !isReadOnlySelectQuery(executableSql);
    const canApprove = !!executableSql;

    const handleApproveClick = () => {
      if (!canApprove) return;

      if (isUnsafe && !unsafeConfirming) {
        setUnsafeConfirming(true);
        return;
      }

      onApprove(approval, { allowUnsafe: isUnsafe, sql: executableSql });
    };

    const handleEditClick = () => {
      setEditedSql(formattedSql);
      setUnsafeConfirming(false);
      setEditing(true);
    };

    const handleCancelEdit = () => {
      setEditedSql(formattedSql);
      setUnsafeConfirming(false);
      setEditing(false);
    };

    return (
      <div
        className={[
          styles.queryApprovalCard,
          styles[`queryApprovalCard_${status}`],
          isPending && isUnsafe && styles.queryApprovalCard_unsafe,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <div className={styles.queryApprovalHeader}>
          <strong>
            {t('aiChat.queryApprovalTitle')}
            {isPending && isUnsafe && <span>{t('aiChat.queryApprovalUnsafeBadge')}</span>}
          </strong>
          <span>{t(`aiChat.queryApprovalStatus.${status}`)}</span>
        </div>

        <div className={styles.queryApprovalMeta}>
          {[approval.connectionName, approval.database, approval.dialect].filter(Boolean).join(' · ')}
        </div>

        <div className={styles.queryApprovalSql}>
          <SqlPreview sql={editing ? editedSql : formattedSql} mirrorRef={editing ? mirrorRef : undefined} />
          {editing && (
            <textarea
              className={styles.queryApprovalEditor}
              aria-label={t('aiChat.queryApprovalEdit')}
              value={editedSql}
              spellCheck={false}
              onChange={(event) => {
                setEditedSql(event.target.value);
                setUnsafeConfirming(false);
              }}
              onScroll={({ currentTarget }) => {
                if (mirrorRef.current) {
                  mirrorRef.current.scrollTop = currentTarget.scrollTop;
                  mirrorRef.current.scrollLeft = currentTarget.scrollLeft;
                }
              }}
            />
          )}
        </div>

        {isPending && isUnsafe && (
          <div className={styles.queryApprovalWarning}>
            {t('aiChat.queryApprovalUnsafeWarning')}
          </div>
        )}

        {isPending && (
          <div className={styles.queryApprovalActions}>
            <div className={styles.queryApprovalActionsLeft}>
              {!editing && !!onCopy && (
                <button
                  type="button"
                  className={styles.queryApprovalButtonIcon}
                  title={t('aiChat.queryApprovalCopy')}
                  aria-label={t('aiChat.queryApprovalCopy')}
                  onClick={() => onCopy({ ...approval, sql: formattedSql })}
                >
                  <CopyIcon size={14} />
                </button>
              )}
            </div>

            <div className={styles.queryApprovalActionsRight}>
              {!editing && (
                <button
                  type="button"
                  className={styles.queryApprovalButtonSecondary}
                  onClick={handleEditClick}
                >
                  {t('aiChat.queryApprovalEdit')}
                </button>
              )}
              {editing ? (
                <button
                  type="button"
                  className={styles.queryApprovalButtonSecondary}
                  onClick={handleCancelEdit}
                >
                  {t('aiChat.queryApprovalCancelEdit')}
                </button>
              ) : (
                <button
                  type="button"
                  className={styles.queryApprovalButtonReject}
                  onClick={() => onReject(approval)}
                >
                  {t('aiChat.queryApprovalReject')}
                </button>
              )}
              <button
                type="button"
                className={styles.queryApprovalButtonPrimary}
                disabled={!canApprove}
                onClick={handleApproveClick}
              >
                {unsafeConfirming
                  ? t('aiChat.queryApprovalUnsafeConfirm')
                  : editing
                    ? t('aiChat.queryApprovalSaveAndRun')
                    : t('aiChat.queryApprovalApprove')}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  },
);

QueryApprovalCard.displayName = 'QueryApprovalCard';

export const QueryApprovalCards = React.memo(
  ({ approvals, onApprove, onCopy, onReject }: IQueryApprovalCardsProps) => {
    if (!approvals?.length) return null;

    return (
      <div className={styles.queryApprovals}>
        {approvals.map((approval) => (
          <QueryApprovalCard
            key={approval.id}
            approval={approval}
            onApprove={onApprove}
            onCopy={onCopy}
            onReject={onReject}
          />
        ))}
      </div>
    );
  },
);

QueryApprovalCards.displayName = 'QueryApprovalCards';
