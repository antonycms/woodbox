import React from 'react';
import { Button } from '@renderer/components/Button';
import { Divider } from '@renderer/components/Divider';
import { Row } from '@renderer/components/Grid';
import { Modal } from '@renderer/components/Modal';
import { Text } from '@renderer/components/Text';
import { useI18nStore } from '@renderer/stores/I18n';
import { useThemeStore } from '@renderer/stores/Theme';

interface Props {
  show: boolean;
  onClose(): void;
  onConfirm(): void;
}

export const NoAuthConfirmation = ({ show, onClose, onConfirm }: Props) => {
  const t = useI18nStore((state) => state.t);
  const colors = useThemeStore((state) => state.activeTheme.modal);
  return (
    <Modal
      title={t('settings.mcp.confirmNoAuth')}
      show={show}
      width="460px"
      closeOutside
      onClose={onClose}
    >
      <Text small color={colors.color} userSelect={false}>
        {t('settings.mcp.noAuthWarning')}
      </Text>
      <Divider size={14} />
      <Row>
        <Button
          xs={12}
          sm={5}
          onClick={onClose}
          color={colors.neutralButtonColor}
          backgroundColor={colors.neutralButtonBackgroundColor}
        >
          {t('common.cancel')}
        </Button>
        <Button
          xs={12}
          sm={7}
          onClick={onConfirm}
          color={colors.neutralButtonColor}
          backgroundColor={colors.dangerButtonBackgroundColor}
        >
          {t('settings.mcp.startNoAuth')}
        </Button>
      </Row>
    </Modal>
  );
};
