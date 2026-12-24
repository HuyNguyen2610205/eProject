import type { CapacitorConfig } from '@capacitor/cli'

const releaseHost = process.env.ROOTED_ANDROID_RELEASE_HOST?.trim().toLowerCase()

const config: CapacitorConfig = {
  appId: 'org.rootedtogether.app',
  appName: 'Rooted Together',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    hostname: releaseHost || 'localhost',
  },
}

export default config
