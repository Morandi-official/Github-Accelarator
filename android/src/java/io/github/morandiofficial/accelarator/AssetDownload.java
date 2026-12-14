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

/** Both the transfer engine and ordinary HTTPS downloads use the selected route. */
final class AssetDownload extends Thread {
    interface Listener {
        void progress(String message);
        void finished(String message);
    }

    private static final String SAVED = "已保存到系统下载目录";
    private final LocalProxy session;
    private final Targets targets;
    private final ContentResolver resolver;
    private final String address, filename, userAgent;
    private final Listener listener;
    private final ReleaseTransfer transfer = new ReleaseTransfer();
    private volatile HttpURLConnection connection;
    private volatile boolean cancelled;

    AssetDownload(LocalProxy session, Targets targets, ContentResolver resolver, String address,
                  String filename, String userAgent, Listener listener) {
        super("release-download");
        this.session = session;
        this.targets = targets;
        this.resolver = resolver;
        this.address = address;
        this.filename = filename;
        this.userAgent = userAgent;
        this.listener = listener;
    }

    void cancelDownload() {
        cancelled = true;
        transfer.cancel();
        HttpURLConnection active = connection;
        if (active != null) new Thread(active::disconnect).start();
    }

    @Override public void run() {
        String message = "下载失败，请检查连接、剩余空间或重新打开下载链接。";
        try {
            message = download();
        } catch (IOException | RuntimeException ignored) {
            // Exception texts can include signed URLs. Never log or display them.
        }
        listener.finished(cancelled ? "下载已取消" : message);
    }

    private String download() throws IOException {
        if (!cancelled && targets.canAccelerate(address)) {
            try (ReleaseTransfer fast = transfer) {
                if (fast.open(session.transferCommand(), address)) {
                    // Never retry via a second source after accepting a binary stream.
                    save(fast.payload, fast.size, fast);
                    return SAVED;
                }
            }
        }

        // Retain WebView login for authenticated downloads. Android DownloadManager
        // can ignore a WebView proxy override, so set the loopback proxy explicitly.
        URL url = new URL(address);
        Proxy proxy = new Proxy(Proxy.Type.HTTP, new InetSocketAddress("127.0.0.1", 17891));
        for (int hop = 0; hop < 8 && !cancelled; hop++) {
            if (!targets.allows(url.toExternalForm())) return "下载跳转到未支持的地址，已停止。";
            HttpURLConnection current = (HttpURLConnection) url.openConnection(proxy);
            connection = current;
            try {
                if (cancelled) break;
                current.setInstanceFollowRedirects(false);
                current.setConnectTimeout(30000);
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
                if (code != 200) return "下载失败，HTTP " + code + "。请重新打开下载链接。";
                String type = current.getContentType();
                if (type != null && type.toLowerCase(Locale.ROOT).startsWith("text/html")
                        && current.getHeaderField("Content-Disposition") == null) {
                    return "服务器返回了网页，请检查登录状态。";
                }
                save(current.getInputStream(), current.getContentLengthLong(), null);
                return SAVED;
            } finally {
                current.disconnect();
                connection = null;
            }
        }
        throw new IOException("Invalid download redirect");
    }

    private void save(InputStream source, long total, ReleaseTransfer fast) throws IOException {
        if (cancelled) throw new IOException("Canceled");
        ContentValues values = new ContentValues();
        values.put(MediaStore.Downloads.DISPLAY_NAME, filename);
        values.put(MediaStore.Downloads.MIME_TYPE, "application/octet-stream");
        values.put(MediaStore.Downloads.IS_PENDING, 1);
        Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
        if (uri == null) throw new IOException("No destination");
        boolean done = false;
        try {
            long received = 0, previous = 0, last = android.os.SystemClock.elapsedRealtime();
            String paths = fast != null && fast.workers > 1 ? " · " + fast.workers + " 路" : "";
            listener.progress("下载中" + paths + "\n" + filename);
            try (InputStream in = source; OutputStream out = resolver.openOutputStream(uri)) {
                if (out == null) throw new IOException("Cannot write");
                byte[] buffer = new byte[65536];
                while (true) {
                    if (cancelled) throw new IOException("Canceled");
                    int n = in.read(buffer);
                    if (n == -1) break;
                    if (total >= 0 && n > total - received) throw new IOException("Too much data");
                    out.write(buffer, 0, n);
                    received += n;
                    long now = android.os.SystemClock.elapsedRealtime();
                    if (now - last >= 600) {
                        double rate = (received - previous) * 1000.0 / (now - last);
                        String stats = rate < 1000000
                                ? String.format(Locale.ROOT, "%.1f KB/s", rate / 1000)
                                : String.format(Locale.ROOT, "%.1f MB/s", rate / 1000000);
                        if (total > 0) stats += " · " + (int) (received * 100.0 / total) + "%";
                        else stats += String.format(Locale.ROOT, " · %.1f MB", received / 1000000.0);
                        listener.progress(stats + paths + "\n" + filename);
                        previous = received;
                        last = now;
                    }
                }
            }
            if (fast != null) fast.verify(received);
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
