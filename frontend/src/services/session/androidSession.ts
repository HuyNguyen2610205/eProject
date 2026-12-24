import { Capacitor, registerPlugin } from '@capacitor/core'

const pluginName = 'AndroidSession'
const androidSession = registerPlugin<{ flushCookies(): Promise<void> }>(pluginName)

export async function persistAndroidSession(): Promise<void> {
  if (Capacitor.getPlatform() === 'android' && Capacitor.isPluginAvailable(pluginName)) {
    await androidSession.flushCookies().catch(error => {
      console.warn('Could not persist the Android WebView session:', error)
    })
  }
}
