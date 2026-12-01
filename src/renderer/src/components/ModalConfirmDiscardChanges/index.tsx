import React from 'react';
import { Button } from '@renderer/components/Button';
import { Row } from '@renderer/components/Grid';
import { Modal } from '@renderer/components/Modal';
import { Spacer } from '@renderer/components/Spacer';
import { Text } from '@renderer/components/Text';
import { useI18nStore } from '@renderer/stores/I18n';
import { useThemeStore } from '@renderer/stores/Theme';

const ModalConfirmDiscardChanges = ({
  show,
  message,
  title,
  confirmLabel,
  loading,
  onCancel,
  onConfirm,
}: IModalConfirmDiscardChangesProps) => {
  const t = useI18nStore((state) => state.t);
  const { modal: colors } = useThemeStore((state) => state.activeTheme);

  return (
    <Modal
      title={title || t('modal.discardPendingChanges')}
      width="520px"
      show={show}
      closeOutside={!loading}
      onClose={loading ? undefined : onCancel}
    >
      <Text userSelect={false} color={colors.color}>{message || t('message.discardPendingChanges')}</Text>

      <div style={{ height: 16 }} />

      <Text userSelect={false} color={colors.color}>{t('modal.confirmProceed')}</Text>

      <div style={{ height: 16 }} />

      <Row>
        <Spacer />

        <Button
          xs={6}
          sm={4}
          md={3}
          onClick={onCancel}
          disabled={loading}
          color={colors.cancelButtonColor}
          backgroundColor={colors.cancelButtonBackgroundColor}
        >
          {t('settings.customization.cancel')}
        </Button>

        <Button
          xs={6}
          sm={4}
          md={3}
          onClick={onConfirm}
          loading={loading}
          disabled={loading}
          color={colors.saveButtonColor}
          backgroundColor={colors.saveButtonBackgroundColor}
        >
          {confirmLabel || t('common.proceed')}
        </Button>
      </Row>
    </Modal>
  );
};

interface IModalConfirmDiscardChangesProps {
  show?: boolean;
  message?: string;
  title?: string;
  confirmLabel?: string;
  loading?: boolean;
  onCancel(): void;
  onConfirm(): void;
}

export default ModalConfirmDiscardChanges;
