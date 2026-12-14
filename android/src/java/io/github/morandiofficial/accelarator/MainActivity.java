package io.github.morandiofficial.accelarator;

import android.app.Activity;
import android.app.AlertDialog;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Bundle;
import android.text.InputType;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.URLUtil;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ProgressBar;
import android.widget.RadioGroup;
import android.widget.TextView;
import android.widget.Toast;

import androidx.webkit.ProxyConfig;
import androidx.webkit.ProxyController;
import androidx.webkit.WebViewFeature;

import java.io.ByteArrayInputStream;

public final class MainActivity extends Activity implements LocalProxy.Listener {
    private static final String HOME = "https://github.com/";
    private Targets targets;
    private Button start;
    private RadioGroup modes;
    private EditText port;
    private TextView status, host, download;
    private ProgressBar progress;
    private FrameLayout page;
    private View setup, browser, transfer;
    private LocalProxy server;
    private WebView web;
    private AssetDownload active;
    private AlertDialog dialog;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        setContentView(R.layout.main);
        targets = new Targets(getResources().getStringArray(R.array.allowed_hosts));
        setup = findViewById(R.id.setup);
        browser = findViewById(R.id.browser);
        start = findViewById(R.id.start);
        status = findViewById(R.id.status);
        modes = findViewById(R.id.modes);
        port = findViewById(R.id.port);
        host = findViewById(R.id.host);
        page = findViewById(R.id.page);
        progress = findViewById(R.id.progress);
        transfer = findViewById(R.id.transfer);
        download = findViewById(R.id.download);

        findViewById(R.id.root).setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets;
        });
        modes.setOnCheckedChangeListener((group, id) ->
                port.setVisibility(id == R.id.flclash ? View.VISIBLE : View.GONE));
        start.setOnClickListener(v -> connect());
        findViewById(R.id.stop).setOnClickListener(v -> leave());
        findViewById(R.id.home).setOnClickListener(v -> web.loadUrl(HOME));
        findViewById(R.id.go).setOnClickListener(v -> goToUrl());
        findViewById(R.id.reload).setOnClickListener(v -> web.reload());
        findViewById(R.id.cancel).setOnClickListener(v -> {
            if (active != null) active.cancelDownload();
        });
    }

    private void connect() {
        int mixed = 0;
        if (modes.getCheckedRadioButtonId() == R.id.flclash) {
            try {
                mixed = Integer.parseInt(port.getText().toString());
            } catch (NumberFormatException ignored) { /* validated below */ }
            if (mixed < 1 || mixed > 65535 || mixed == 17891) {
                port.setError("请输入 1 至 65535 的混合端口，不能与 17891 相同。");
                return;
            }
        }
        setBusy(true);
        status.setVisibility(View.GONE);
        LocalProxy next = new LocalProxy(getApplicationInfo().nativeLibraryDir, mixed, this);
        server = next;
        next.start();
        start.postDelayed(() -> {
            if (next == server && web == null) stopSession("启动超时，请重试或更新系统 WebView。");
        }, 15000);
    }

    private void setBusy(boolean busy) {
        start.setText(busy ? "正在启动…" : "打开 GitHub");
        start.setEnabled(!busy);
        port.setEnabled(!busy);
        findViewById(R.id.direct).setEnabled(!busy);
        findViewById(R.id.flclash).setEnabled(!busy);
    }

    @Override public void closed(LocalProxy sender, String message) {
        runOnUiThread(() -> {
            if (sender == server) stopSession(message);
        });
    }

    @Override public void ready(LocalProxy sender) {
        runOnUiThread(() -> {
            if (sender != server) return;
            try {
                if (!WebViewFeature.isFeatureSupported(WebViewFeature.PROXY_OVERRIDE)) {
                    stopSession("请更新 Android System WebView 后重试，当前版本不支持应用内代理。");
                    return;
                }
                // Only this app uses this override. The Go listener also enforces
                // exact host + port rules. No direct fallback, including localhost.
                ProxyConfig config = new ProxyConfig.Builder()
                        .addProxyRule("http://127.0.0.1:17891").removeImplicitRules().build();
                ProxyController.getInstance().setProxyOverride(config, getMainExecutor(), () -> {
                    if (sender != server) return;
                    try {
                        openBrowser();
                    } catch (RuntimeException unsupported) {
                        stopSession("无法打开浏览器，请检查 Android System WebView。");
                    }
                });
            } catch (RuntimeException unsupported) {
                stopSession("应用内代理不可用，请更新 Android System WebView。");
            }
        });
    }

    private void openBrowser() {
        web = new WebView(this);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (targets.allows(request.getUrl().toString())) return false;
                if (request.isForMainFrame()) tip("本浏览器只打开支持的 GitHub HTTPS 链接");
                return true;
            }

            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (targets.allows(request.getUrl().toString())) return null;
                return new WebResourceResponse("text/plain", "UTF-8", new ByteArrayInputStream(new byte[0]));
            }

            @Override public void onPageStarted(WebView view, String url, Bitmap icon) {
                if (view != web) return;
                if (!targets.allows(url)) {
                    view.stopLoading();
                    return;
                }
                host.setText(Uri.parse(url).getHost());
            }

            @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (view != web || !request.isForMainFrame()) return;
                tip(modes.getCheckedRadioButtonId() == R.id.flclash
                        ? "连接失败，请检查 FlClash 的连接与混合端口。"
                        : "页面连接失败，请刷新或退出后切换至 FlClash。");
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onProgressChanged(WebView view, int percent) {
                if (view != web) return;
                progress.setProgress(percent);
                progress.setVisibility(percent == 100 ? View.INVISIBLE : View.VISIBLE);
            }
        });
        web.setDownloadListener((url, agent, disposition, mime, size) -> {
            if (web == null || !targets.allows(url)) return;
            if (active != null) {
                tip("请等待当前下载完成");
                return;
            }
            String name = Targets.safeFilename(URLUtil.guessFileName(url, disposition, null));
            show(new AlertDialog.Builder(this).setTitle("保存到下载目录？")
                    .setMessage(name + "\n\n" + Uri.parse(url).getHost() + "\n下载期间请保持应用在前台。")
                    .setNegativeButton("取消", null)
                    .setPositiveButton("下载", (d, which) -> download(url, name, agent)));
        });
        page.addView(web, FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT);
        setup.setVisibility(View.GONE);
        browser.setVisibility(View.VISIBLE);
        web.loadUrl(HOME);
    }

    private void goToUrl() {
        EditText link = new EditText(this);
        link.setHint("https://github.com/…");
        link.setSingleLine();
        link.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        show(new AlertDialog.Builder(this).setTitle("打开 GitHub 链接").setView(link)
                .setNegativeButton("取消", null).setPositiveButton("打开", (d, which) -> {
                    String url = link.getText().toString().trim();
                    if (targets.allows(url)) web.loadUrl(url);
                    else tip("请输入支持的 GitHub HTTPS 链接");
                }));
    }

    private void download(String url, String name, String agent) {
        LocalProxy session = server;
        if (session == null || active != null) return;
        transfer.setVisibility(View.VISIBLE);
        download.setText("正在连接…");
        active = new AssetDownload(session, targets, getContentResolver(), url, name, agent,
                new AssetDownload.Listener() {
                    @Override public void progress(String message) {
                        runOnUiThread(() -> {
                            if (server == session) download.setText(message);
                        });
                    }
                    @Override public void finished(String message) {
                        runOnUiThread(() -> {
                            if (server != session) return;
                            active = null;
                            transfer.setVisibility(View.GONE);
                            tip(message);
                        });
                    }
                });
        active.start();
    }

    private void tip(String message) {
        Toast.makeText(this, message, Toast.LENGTH_LONG).show();
    }

    private void show(AlertDialog.Builder builder) {
        if (dialog != null) dialog.dismiss();
        dialog = builder.show();
    }

    private void leave() {
        if (active == null) {
            stopSession(null);
            return;
        }
        show(new AlertDialog.Builder(this).setMessage("退出将取消当前下载。")
                .setNegativeButton("继续下载", null)
                .setPositiveButton("退出", (d, which) -> stopSession(null)));
    }

    private void stopSession(String reason) {
        if (dialog != null) dialog.dismiss();
        if (active != null) {
            active.cancelDownload();
            active = null;
        }
        if (web != null) {
            web.stopLoading();
            page.removeView(web);
            web.destroy();
            web = null;
        }
        if (server != null) {
            server.closeProxy();
            server = null;
        }
        transfer.setVisibility(View.GONE);
        browser.setVisibility(View.GONE);
        setup.setVisibility(View.VISIBLE);
        status.setText(reason);
        status.setVisibility(reason == null ? View.GONE : View.VISIBLE);
        setBusy(false);
    }

    @Override public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else if (server != null) leave();
        else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        stopSession(null);
        super.onDestroy();
    }
}
