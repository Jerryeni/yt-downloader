/**
 * Capacitor Hybrid Configuration for SaveVelt (iOS & Android)
 *
 * Builds the exact same React/Vite bundle (`dist/renderer`) into a native
 * Android APK and iOS app with native Status Bar, Splash Screen, Haptics,
 * Filesystem storage, Clipboard, and Share Sheet support.
 */

const config = {
  appId: 'com.savevelt.mobile',
  appName: 'SaveVelt',
  webDir: 'dist/renderer',
  bundledWebRuntime: false,
  server: {
    androidScheme: 'https',
    iosScheme: 'capacitor',
    cleartext: true,
  },
  ios: {
    contentInset: 'always',
    backgroundColor: '#050507',
    preferredContentMode: 'mobile',
  },
  android: {
    backgroundColor: '#050507',
    allowMixedContent: true,
  },
  plugins: {
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#050507',
      overlaysWebView: true,
    },
    SplashScreen: {
      launchShowDuration: 1200,
      backgroundColor: '#050507',
      showSpinner: false,
      androidSplashResourceName: 'splash',
      iosSpinnerStyle: 'small',
    },
  },
};

export default config;
