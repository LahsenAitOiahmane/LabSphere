import type { CapacitorConfig } from '@capacitor/cli';

/**
 * LabSphere native shell.
 *
 * `webDir` points at the existing React build so all web modules are reused.
 * Do not set `server.url` in a committed configuration: point the shell at a
 * local/LAN build only through an untracked override during development.
 */
const config: CapacitorConfig = {
  appId: 'com.labsphere.app',
  appName: 'LabSphere',
  webDir: '../../frontend/dist',
  bundledWebRuntime: false,
  android: {
    // Local demo only: the bundled shell calls loopback HTTP through `adb reverse`.
    allowMixedContent: true,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  ios: {
    contentInset: 'always',
  },
  server: {
    androidScheme: 'https',
    iosScheme: 'capacitor',
    // Only loopback/LAN hosts belong here. Never add a public Azure endpoint.
    allowNavigation: ['localhost', '127.0.0.1', '10.0.2.2'],
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: '#087f73',
      showSpinner: false,
    },
  },
};

export default config;
