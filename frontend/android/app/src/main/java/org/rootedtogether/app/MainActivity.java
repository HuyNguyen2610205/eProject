package org.rootedtogether.app;

import android.os.Bundle;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

public class MainActivity extends BridgeActivity {

    @Override
    protected void load() {
        super.load();
        if (bridge.getConfig().getServerUrl() != null) {
            return;
        }

        Uri origin = Uri.parse(bridge.getLocalUrl());
        bridge.setWebViewClient(new BridgeWebViewClient(bridge) {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                String path = url.getPath();
                if (!request.isForMainFrame() && "https".equals(url.getScheme()) &&
                    origin.getHost().equalsIgnoreCase(url.getHost()) &&
                    (url.getPort() == -1 || url.getPort() == 443) &&
                    path != null && (path.equals("/api") || path.startsWith("/api/"))) {
                    // Let WebView use its normal HTTPS and HttpOnly cookie handling for API calls.
                    return null;
                }
                return super.shouldInterceptRequest(view, request);
            }
        });
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(AndroidSessionPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        if (getBridge() != null) {
            getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
                @Override
                public void handleOnBackPressed() {
                    WebView webView = getBridge().getWebView();
                    WindowInsetsCompat insets = ViewCompat.getRootWindowInsets(webView);
                    if (insets != null && insets.isVisible(WindowInsetsCompat.Type.ime())) {
                        new WindowInsetsControllerCompat(getWindow(), webView).hide(WindowInsetsCompat.Type.ime());
                        return;
                    }

                    // The page can consume Back to dismiss an open overlay before navigation.
                    webView.evaluateJavascript(
                        "document.dispatchEvent(new Event('giveaid:android-back', { bubbles: true, cancelable: true }))",
                        shouldNavigate -> {
                            if (isFinishing() || isDestroyed() || "false".equals(shouldNavigate)) {
                                return;
                            }
                            if (webView.canGoBack()) {
                                webView.goBack();
                            } else {
                                moveTaskToBack(true);
                            }
                        }
                    );
                }
            });
        }
    }
}
