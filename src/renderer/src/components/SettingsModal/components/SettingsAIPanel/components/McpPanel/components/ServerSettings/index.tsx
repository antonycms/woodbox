import React from 'react';
import { getErrorMessage } from '@shared/utils/error';
import type { McpStatus, StartMcpRequest } from '@shared/types/mcp';
import { Input } from '@renderer/components/Input';
import { Button } from '@renderer/components/Button';
import { Row } from '@renderer/components/Grid';
import { useAIStore } from '@renderer/stores/AI';
import { useI18nStore } from '@renderer/stores/I18n';
import { useThemeStore } from '@renderer/stores/Theme';
import { useToastStore } from '@renderer/stores/Toast';
import { CopyIcon, IconRefresh } from '@renderer/styles/icons';
import { ClientExamples } from './components/ClientExamples';
import { NoAuthConfirmation } from './components/NoAuthConfirmation';
import { generateToken } from './utils';
import styles from './styles.module.css';

export const ServerSettings = () => {
  const t = useI18nStore((state) => state.t);
  const toast = useToastStore((state) => state.showToast);
  const colors = useThemeStore((state) => state.activeTheme.modal);
  const [status, setStatus] = React.useState<McpStatus>();
  const [port, setPort] = React.useState('');
  const [token, setToken] = React.useState('');
  const [pending, setPending] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [confirmPort, setConfirmPort] = React.useState<number>();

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
      const [status, settings] = await Promise.all([api.getMcpStatus(), api.getMcpSettings()]);
      setStatus(status);
      setPort(String(status.running ? status.port : settings.port));
      setToken(status.running ? (status.token ?? '') : (settings.token ?? generateToken()));
    } catch (error) {
      setFailed(true);
      reportError(error);
    }
  }, [reportError]);

  const run = async (action: () => Promise<void>) => {
    setPending(true);
    try {
      await action();
    } catch (error) {
      reportError(error);
    } finally {
      setPending(false);
    }
  };

  React.useEffect(() => {
    void load();
    const api = useAIStore.getState();
    let revision = 0;
    const unsubscribe = api.onMcpStatusChanged((running) => {
      const event = ++revision;
      if (!running) {
        setStatus({ running: false });
        return;
      }
      void api
        .getMcpStatus()
        .then((next) => {
          if (event !== revision) return;
          setStatus(next);
          if (next.running) {
            setConfirmPort(undefined);
            setPort(String(next.port));
            setToken(next.token ?? '');
          }
        })
        .catch((error: unknown) => {
          if (event === revision) reportError(error);
        });
    });
    return () => {
      revision++;
      unsubscribe();
    };
  }, [load, reportError]);

  if (failed)
    return (
      <Button width="auto" text color={colors.color} onClick={load}>
        {t('settings.mcp.retry')}
      </Button>
    );
  if (!status) return <p>{t('common.loading')}</p>;

  const nextPort = Number(port);
  const validPort = nextPort >= 1 && nextPort <= 65535 && Number.isInteger(nextPort);
  const invalidToken = !!token && (token.length < 16 || !/^[A-Za-z0-9._~+/-]+=*$/.test(token));
  const url = status.running
    ? status.url
    : validPort
      ? 'http://127.0.0.1:' + nextPort + '/mcp'
      : '';
  const start = (request: StartMcpRequest) =>
    run(async () => {
      const next = await useAIStore.getState().startMcp(request);
      setStatus(next);
      if (next.running) {
        setPort(String(next.port));
        setToken(next.token ?? '');
      }
    });
  const copy = (text: string) =>
    run(async () => {
      await navigator.clipboard.writeText(text);
      toast({ type: 'success', title: t('settings.mcp.copiedValue') });
    });

  return (
    <section className={styles.server}>
      <NoAuthConfirmation
        show={confirmPort !== undefined}
        onClose={() => setConfirmPort(undefined)}
        onConfirm={() => {
          if (confirmPort === undefined || pending) return;
          setConfirmPort(undefined);
          void start({ port: confirmPort, auth: 'none' });
        }}
      />
      <form
        className={styles.startForm}
        onSubmit={(event) => {
          event.preventDefault();
          if (status.running || pending || !validPort || invalidToken) return;
          if (!token) setConfirmPort(nextPort);
          else void start({ port: nextPort, auth: 'token', token });
        }}
      >
        <Row className={styles.row}>
          <div className={styles.serverInfo}>
            <h3>{t('settings.ai.mcp')}</h3>
            <span className={styles.status} data-running={status.running}>
              {t(status.running ? 'settings.mcp.running' : 'settings.mcp.stopped')}
            </span>
          </div>
          {status.running ? (
            <Button
              width="auto"
              color={colors.neutralButtonColor}
              backgroundColor={colors.dangerButtonBackgroundColor}
              disabled={pending}
              onClick={() => run(async () => setStatus(await useAIStore.getState().stopMcp()))}
            >
              {t('settings.mcp.stopServer')}
            </Button>
          ) : (
            <Button
              type="submit"
              width="auto"
              color={colors.saveButtonColor}
              backgroundColor={colors.saveButtonBackgroundColor}
              disabled={pending || !validPort || invalidToken}
            >
              {t('settings.mcp.start')}
            </Button>
          )}
        </Row>
        <p>{t('settings.mcp.help')}</p>
        <Row>
          <Input
            xs={12}
            sm={2}
            label={t('settings.mcp.port')}
            type="number"
            min={1}
            max={65535}
            required
            value={port}
            color={colors.fieldColor}
            backgroundColor={colors.fieldBackgroundColor}
            labelColor={colors.fieldLabelColor}
            disabled={pending || status.running}
            onChange={(event) => setPort(event.target.value)}
          />
          <Input
            xs={12}
            sm={5}
            label={t('settings.mcp.token')}
            type="password"
            autoComplete="new-password"
            maxLength={512}
            value={token}
            color={colors.fieldColor}
            backgroundColor={colors.fieldBackgroundColor}
            labelColor={colors.fieldLabelColor}
            disabled={pending || status.running}
            onChange={(event) => setToken(event.target.value)}
            icon={() => (
              <>
                <Button
                  smallIcon
                  text
                  title={t('settings.mcp.generateToken')}
                  color={colors.color}
                  icon={() => <IconRefresh size={18} />}
                  disabled={pending || status.running}
                  onClick={() => {
                    setToken(generateToken());
                    toast({ type: 'success', title: t('settings.mcp.tokenGenerated') });
                  }}
                />
                <Button
                  smallIcon
                  text
                  title={t('settings.mcp.copyToken')}
                  color={colors.color}
                  icon={() => <CopyIcon size={14} />}
                  disabled={pending || !token}
                  onClick={() => copy(token)}
                />
              </>
            )}
          />

          <Input
            xs={5}
            label={t('settings.mcp.serverAddress')}
            value={url}
            readOnly
            tabIndex={-1}
            className={styles.addressInput}
            color={colors.fieldColor}
            backgroundColor={colors.fieldBackgroundColor}
            labelColor={colors.fieldLabelColor}
            icon={() => (
              <Button
                smallIcon
                text
                title={t('settings.mcp.copyAddress')}
                color={colors.color}
                icon={() => <CopyIcon size={14} />}
                disabled={pending || !url}
                onClick={() => copy(url)}
              />
            )}
          />
        </Row>
        {invalidToken && <p>{t('settings.mcp.tokenRules')}</p>}
        {status.running && !token && (
          <p role="note" className={styles.notice}>
            {t('settings.mcp.noAuthWarning')}
          </p>
        )}
      </form>
      <ClientExamples url={url} token={token} disabled={pending || invalidToken} onCopy={copy} />
    </section>
  );
};
