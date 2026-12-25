// Konfigurasi Capacitor Android/iOS untuk AI Roblox Animation Studio.
// Install @capacitor/cli dan @capacitor/android saat membangun APK lokal (lihat README.md).
const config = {
  appId: 'com.bloxstudio.animation',
  appName: 'AI Roblox Animation Studio',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#0F1115',
  },
};

export default config;
