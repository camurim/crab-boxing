import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.crabboxing.game',
  appName: 'Crab Boxing',
  webDir: 'web/dist',
  server: {
    // HTTP local no WebView Android permite conexões WebSocket ws:// na LAN sem bloqueio de Mixed Content
    androidScheme: 'http',
    cleartext: true,
  },
  android: {
    allowMixedContent: true,
    backgroundColor: '#0f1318',
  },
};

export default config;
