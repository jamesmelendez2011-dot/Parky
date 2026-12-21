import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.parky.focus',
  appName: 'Parky',
  webDir: 'dist',
  backgroundColor: '#FAFAFA',
  android: {
    backgroundColor: '#FAFAFA',
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_parky',
      iconColor: '#111111',
    },
  },
};

export default config;
