import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
    appId: 'com.farmpal.app',
    appName: 'FarmPal',
    webDir: 'dist',
    server: {
        androidScheme: 'https'
    }
};

export default config;
