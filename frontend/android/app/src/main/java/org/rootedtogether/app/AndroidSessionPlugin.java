package org.rootedtogether.app;

import android.webkit.CookieManager;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "AndroidSession")
public class AndroidSessionPlugin extends Plugin {
    @PluginMethod
    public void flushCookies(PluginCall call) {
        try {
            CookieManager.getInstance().flush();
            call.resolve();
        } catch (RuntimeException error) {
            call.reject("Could not persist the WebView cookies", error);
        }
    }
}
