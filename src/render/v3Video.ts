import { commonSettings, SETTINGS_ROWS, type SettingRow } from '../ui/settingsScreen';
import { t } from '../i18n';

/** The UI owns row creation, keyboard navigation, translation and tab reset.
 * Extend its descriptor list before the first screen is constructed. */
export function registerVideoRows(): void {
  const rows = SETTINGS_ROWS;
  const common = commonSettings;
  if (common.VIDEO.includes('videoLook')) return;
  const descriptors = rows as SettingRow[];
  descriptors.splice(
    rows.findIndex((r) => r.key === 'retro'),
    0,
    {
      tab: 'VIDEO',
      key: 'videoLook',
      options: ['MODERN', 'RETRO'],
      get label() {
        return t('video.look');
      },
      get desc() {
        return t('video.lookHelp');
      },
    },
    {
      tab: 'VIDEO',
      key: 'tiltShift',
      get label() {
        return t('video.tilt');
      },
      get desc() {
        return t('video.tiltHelp');
      },
    },
  );
  common.VIDEO = ['videoLook', ...common.VIDEO];
}
