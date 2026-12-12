import React from 'react';
import { Modal } from '@renderer/components/Modal';
import { useI18nStore } from '@renderer/stores/I18n';
import { type TranslationKey } from '@renderer/stores/I18n/translations';
import { useThemeStore } from '@renderer/stores/Theme';
import { classes } from '@renderer/styles/theme';
import { SettingsCustomizationPanel } from './components/SettingsCustomizationPanel';
import { SettingsAboutPanel } from './components/SettingsAboutPanel';
import { SettingsGeneralPanel } from './components/SettingsGeneralPanel';
import { SettingsAIPanel } from './components/SettingsAIPanel';
import styles from './styles.module.css';

type SettingsMenu = 'general' | 'customization' | 'ai' | 'about';

const appVersion = typeof __APP_VERSION__ === 'undefined' ? '0.0.0' : __APP_VERSION__;

const menuItems: { id: SettingsMenu; labelKey: TranslationKey; descriptionKey: TranslationKey }[] =
  [
    {
      id: 'general',
      labelKey: 'settings.menu.general.label',
      descriptionKey: 'settings.menu.general.description',
    },
    {
      id: 'customization',
      labelKey: 'settings.menu.customization.label',
      descriptionKey: 'settings.menu.customization.description',
    },
    {
      id: 'ai',
      labelKey: 'settings.menu.ai.label',
      descriptionKey: 'settings.menu.ai.description',
    },
    {
      id: 'about',
      labelKey: 'settings.menu.about.label',
      descriptionKey: 'settings.menu.about.description',
    },
  ];

export const SettingsModal = React.memo(({ show, onClose, initialMenu = 'general' }: ISettingsModalProps) => {
  const t = useI18nStore((state) => state.t);
  const { modal: colors, settings } = useThemeStore((state) => state.activeTheme);

  const [activeMenu, setActiveMenu] = React.useState<SettingsMenu>(initialMenu);
  const layoutStyle = React.useMemo(
    () =>
      ({
        '--settings-menu-background-color': settings.menuBackgroundColor,
        '--settings-menu-hover-background-color': settings.menuHoverBackgroundColor,
      }) as React.CSSProperties,
    [settings.menuBackgroundColor, settings.menuHoverBackgroundColor],
  );

  return (
    <Modal
      title={t('settings.title')}
      width="860px"
      height="540px"
      show={show}
      closeOutside
      onClose={onClose}
    >
      <div className={styles.layout} style={layoutStyle}>
        <aside className={styles.menu}>
          {menuItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveMenu(item.id)}
              className={classes(styles.menuButton, activeMenu === item.id && styles.active)}
              style={{
                color: activeMenu === item.id ? colors.saveButtonBackgroundColor : colors.color,
                borderColor:
                  activeMenu === item.id ? colors.saveButtonBackgroundColor : settings.inactiveMenuColor,
              }}
            >
              <strong>{t(item.labelKey)}</strong>
              <span style={{ color: settings.mutedColor }}>{t(item.descriptionKey)}</span>
            </button>
          ))}

          <div className={styles.version} style={{ color: settings.mutedColor }}>
            v{appVersion}
          </div>
        </aside>

        <section className={styles.content} data-settings-scroll>
          {activeMenu === 'general' && <SettingsGeneralPanel />}
          {activeMenu === 'customization' && <SettingsCustomizationPanel onClose={onClose} />}
          {activeMenu === 'ai' && <SettingsAIPanel />}
          {activeMenu === 'about' && <SettingsAboutPanel />}
        </section>
      </div>
    </Modal>
  );
});

SettingsModal.displayName = 'SettingsModal';

export interface ISettingsModalProps {
  show?: boolean;
  initialMenu?: SettingsMenu;
  onClose?: () => void;
}
