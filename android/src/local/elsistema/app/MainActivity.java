package local.elsistema.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {

    private static final int REQ_IMPORT = 1001;
    private static final int REQ_EXPORT = 1002;

    private WebView webView;
    private AssetServer server;
    private ValueCallback<Uri[]> fileCallback;
    private byte[] pendingExport;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        window.setStatusBarColor(Color.parseColor("#05070F"));
        window.setNavigationBarColor(Color.parseColor("#05070F"));

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#05070F"));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        // Necesario para que el <input type="file"> pueda leer el JSON importado
        // desde el selector del sistema (URI content://).
        settings.setAllowContentAccess(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null) {
                    return true;
                }
                boolean loopback = "http".equals(uri.getScheme())
                        && AssetServer.HOST.equals(uri.getHost())
                        && uri.getPort() == AssetServer.PORT;
                return !loopback;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) {
                    fileCallback.onReceiveValue(null);
                }
                fileCallback = callback;
                try {
                    Intent intent = params.createIntent();
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    startActivityForResult(intent, REQ_IMPORT);
                    return true;
                } catch (Exception error) {
                    fileCallback = null;
                    Toast.makeText(MainActivity.this, "No se pudo abrir el selector de archivos.", Toast.LENGTH_LONG).show();
                    return false;
                }
            }
        });

        webView.addJavascriptInterface(new Bridge(), "AndroidBridge");
        setContentView(webView);

        try {
            server = new AssetServer(getAssets());
            server.start();
            webView.loadUrl("http://" + AssetServer.HOST + ":" + AssetServer.PORT + "/index.html");
        } catch (Exception error) {
            Toast.makeText(this, "No se pudo iniciar El Sistema: " + error.getMessage(), Toast.LENGTH_LONG).show();
            finish();
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_IMPORT) {
            if (fileCallback != null) {
                fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
                fileCallback = null;
            }
            return;
        }

        if (requestCode == REQ_EXPORT) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null && pendingExport != null) {
                try (OutputStream output = getContentResolver().openOutputStream(data.getData())) {
                    if (output != null) {
                        output.write(pendingExport);
                        output.flush();
                        Toast.makeText(this, "Respaldo guardado.", Toast.LENGTH_SHORT).show();
                    } else {
                        Toast.makeText(this, "No se pudo guardar el respaldo.", Toast.LENGTH_LONG).show();
                    }
                } catch (Exception error) {
                    Toast.makeText(this, "No se pudo guardar el respaldo.", Toast.LENGTH_LONG).show();
                }
            }
            pendingExport = null;
            return;
        }

        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
            return;
        }
        super.onBackPressed();
    }

    @Override
    protected void onPause() {
        if (webView != null) {
            webView.evaluateJavascript("window.dispatchEvent(new Event('pagehide'));", null);
            webView.onPause();
        }
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
            webView.evaluateJavascript("window.dispatchEvent(new Event('focus'));", null);
        }
    }

    @Override
    protected void onDestroy() {
        if (server != null) {
            server.stop();
        }
        if (webView != null) {
            webView.loadUrl("about:blank");
            webView.destroy();
        }
        super.onDestroy();
    }

    private final class Bridge {

        @JavascriptInterface
        public boolean saveJson(final String name, final String json) {
            if (json == null) {
                return false;
            }
            pendingExport = json.getBytes(StandardCharsets.UTF_8);
            final String suggested = (name == null || name.isEmpty()) ? "el-sistema.json" : name;

            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType("application/json");
                    intent.putExtra(Intent.EXTRA_TITLE, suggested);
                    try {
                        startActivityForResult(intent, REQ_EXPORT);
                    } catch (Exception error) {
                        pendingExport = null;
                        Toast.makeText(MainActivity.this, "No hay app para guardar archivos.", Toast.LENGTH_LONG).show();
                    }
                }
            });

            return true;
        }

        @JavascriptInterface
        public boolean hasOverlayPermission() {
            return Settings.canDrawOverlays(MainActivity.this);
        }

        @JavascriptInterface
        public void requestOverlayPermission() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    Intent intent = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName()));
                    startActivity(intent);
                }
            });
        }

        @JavascriptInterface
        public void startDumbLock(final long untilMs, final String title, final String tasksText) {
            if (!Settings.canDrawOverlays(MainActivity.this)) {
                return;
            }
            Intent intent = new Intent(MainActivity.this, DumbLockService.class);
            intent.setAction(DumbLockService.ACTION_START);
            intent.putExtra(DumbLockService.EXTRA_UNTIL, untilMs);
            intent.putExtra(DumbLockService.EXTRA_TITLE, title);
            intent.putExtra(DumbLockService.EXTRA_TASKS, tasksText);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                startForegroundService(intent);
            } else {
                startService(intent);
            }
        }

        @JavascriptInterface
        public void stopDumbLock() {
            Intent intent = new Intent(MainActivity.this, DumbLockService.class);
            intent.setAction(DumbLockService.ACTION_STOP);
            startService(intent);
        }
    }
}
