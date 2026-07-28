import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.lemitly.app',
  appName: 'Lemitly',
  webDir: 'out',
  plugins: {
    Keyboard: {
      // Resize behaviour: 'body' makes the webview shrink when the keyboard opens
      resize: 'body',
      resizeOnFullScreen: true,
    },
    StatusBar: {
      // Keep status bar content light (white icons) on the dark background
      style: 'DARK',
      backgroundColor: '#0a0a0a',
      overlaysWebView: false,
    },
  },
};

export default config;

