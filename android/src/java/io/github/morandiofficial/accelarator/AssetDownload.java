package io.github.morandiofficial.accelarator;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.net.Uri;
import android.provider.MediaStore;
import android.webkit.CookieManager;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.InetSocketAddress;
import java.net.Proxy;
import java.net.URL;
import java.util.Locale;

/** Reuse the local proxy for downloads. Android DownloadManager can ignore a WebView override. */
final class AssetDownload extends Thread {
    interface Listener {
        void progress(String message);
        void finished(String message);
    }

    private final Targets targets;
    private final ContentResolver resolver;
    private final String address, filename, userAgent;
    private final Listener listener;
    private volatile HttpURLConnection connection;
    private volatile boolean cancelled;

    AssetDownload(Targets targets, ContentResolver resolver, String address,
                  String filename, String userAgent, Listener listener) {
        super("release-download");
        this.targets = targets;
        this.resolver = resolver;
        this.address = address;
        this.filename = filename;
        this.userAgent = userAgent;
        this.listener = listener;
    }

    void cancelDownload() {
        cancelled = true;
        HttpURLConnection active = connection;
        if (active != null) new Thread(active::disconnect).start();
    }

    @Override public void run() {
        String message = "下载失败，请检查连接、剩余空间或重新打开下载链接。";
        try {
            URL url = new URL(address);
            Proxy proxy = new Proxy(Proxy.Type.HTTP, new InetSocketAddress("127.0.0.1", 17891));
            for (int hop = 0; hop < 8 && !cancelled; hop++) {
                if (!targets.allows(url.toExternalForm())) {
                    message = "下载跳转到未支持的地址，已停止。";
                    break;
                }
                HttpURLConnection current = (HttpURLConnection) url.openConnection(proxy);
                connection = current;
                try {
                    current.setInstanceFollowRedirects(false);
                    current.setConnectTimeout(20000);
                    current.setReadTimeout(45000);
                    current.setRequestProperty("Accept-Encoding", "identity");
                    if (userAgent != null) current.setRequestProperty("User-Agent", userAgent);
                    // Re-evaluate cookies for each URL, including signed asset redirects.
                    String cookies = CookieManager.getInstance().getCookie(url.toExternalForm());
                    if (cookies != null) current.setRequestProperty("Cookie", cookies);
                    int code = current.getResponseCode();
                    if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                        String location = current.getHeaderField("Location");
                        if (location == null) break;
                        url = new URL(url, location);
                        continue;
                    }
                    if (code != 200) {
                        message = "下载失败，HTTP " + code + "。请重新打开下载链接。";
                        break;
                    }
                    String type = current.getContentType();
                    if (type != null && type.toLowerCase(Locale.ROOT).startsWith("text/html")
                            && current.getHeaderField("Content-Disposition") == null) {
                        message = "服务器返回了网页，请检查登录状态。";
                        break;
                    }
                    save(current);
                    message = "已保存到系统下载目录";
                    break;
                } finally {
                    current.disconnect();
                    connection = null;
                }
            }
        } catch (IOException | RuntimeException ignored) {
            // Exception texts can include signed URLs. Never log or display them.
        }
        listener.finished(cancelled ? "下载已取消" : message);
    }

    private void save(HttpURLConnection source) throws IOException {
        ContentValues values = new ContentValues();
        values.put(MediaStore.Downloads.DISPLAY_NAME, filename);
        values.put(MediaStore.Downloads.MIME_TYPE, "application/octet-stream");
        values.put(MediaStore.Downloads.IS_PENDING, 1);
        Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
        if (uri == null) throw new IOException("No destination");
        boolean done = false;
        try {
            long total = source.getContentLengthLong();
            long received = 0, last = 0;
            try (InputStream in = source.getInputStream();
                 OutputStream out = resolver.openOutputStream(uri)) {
                if (out == null) throw new IOException("Cannot write");
                byte[] buffer = new byte[65536];
                while (true) {
                    if (cancelled) throw new IOException("Canceled");
                    int n = in.read(buffer);
                    if (n == -1) break;
                    out.write(buffer, 0, n);
                    received += n;
                    long now = android.os.SystemClock.elapsedRealtime();
                    if (now - last >= 300) {
                        String stats = String.format(Locale.ROOT, "%.1f MB", received / 1000000.0);
                        if (total > 0) stats += " · " + (int) (received * 100.0 / total) + "%";
                        listener.progress(stats + "\n" + filename);
                        last = now;
                    }
                }
            }
            if (cancelled || (total >= 0 && received != total)) {
                throw new IOException("Incomplete download");
            }
            values.clear();
            values.put(MediaStore.Downloads.IS_PENDING, 0);
            done = resolver.update(uri, values, null, null) == 1;
            if (!done) throw new IOException("Cannot publish");
        } finally {
            if (!done) resolver.delete(uri, null, null);
        }
    }
}
