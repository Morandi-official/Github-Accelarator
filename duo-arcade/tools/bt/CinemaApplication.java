package cn.twoplay.arcade;

import android.app.Activity;
import android.app.Application;
import android.app.Instrumentation;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Locale;

/**
 * Local adapter for the optional BT 0.9.45 build. Nothing in the standard
 * arcade build, lobby or game startup needs the TV runtime.
 *
 * The TV application registers a lifecycle callback that changes density
 * and window chrome on ALL activities. Deliver it only the TV events.
 * The classes and fields below are public in the exact release pinned by
 * package.py. Re-evaluate this adapter before adding any other BT version.
 */
public final class CinemaApplication extends Application {
    private static final String TV = "com.chinasoul.bt.";
    private ActivityLifecycleCallbacks callbacks;
    private final HashSet<Activity> players = new HashSet<>();
    private LoopbackDash dash;

    private void enter(Activity activity) {
        if (activity.getClass().getName().equals(TV + "NativePlayerActivity")) {
            players.add(activity);
            dash.start();
        }
    }

    private void afterDestruction() {
        if (dash != null) dash.reconcile(!players.isEmpty());
    }

    @Override public void onCreate() {
        super.onCreate();
        registerActivityLifecycleCallbacks(new ActivityLifecycleCallbacks() {
            private boolean tv(Activity activity) {
                return activity.getClass().getName().startsWith(TV);
            }
            @Override public void onActivityPreCreated(Activity a, Bundle state) {
                if (Build.VERSION.SDK_INT >= 29 && tv(a)) {
                    initialize().onActivityPreCreated(a, state);
                    enter(a);
                }
            }
            @Override public void onActivityCreated(Activity a, Bundle state) {
                if (tv(a)) {
                    initialize().onActivityCreated(a, state);
                    enter(a);
                }
            }
            @Override public void onActivityStarted(Activity a) {
                if (tv(a)) callbacks.onActivityStarted(a);
            }
            @Override public void onActivityResumed(Activity a) {
                if (tv(a)) {
                    enter(a);
                    callbacks.onActivityResumed(a);
                } else if (dash != null) {
                    players.clear();
                    dash.stop();
                }
            }
            @Override public void onActivityPaused(Activity a) {
                if (tv(a)) callbacks.onActivityPaused(a);
            }
            @Override public void onActivityStopped(Activity a) {
                if (tv(a)) callbacks.onActivityStopped(a);
            }
            @Override public void onActivitySaveInstanceState(Activity a, Bundle state) {
                if (tv(a)) callbacks.onActivitySaveInstanceState(a, state);
            }
            @Override public void onActivityDestroyed(Activity a) {
                if (tv(a)) callbacks.onActivityDestroyed(a);
                if (!a.getClass().getName().equals(TV + "NativePlayerActivity")) return;
                players.remove(a);
                if (players.isEmpty()) dash.stop();
                else dash.snapshot();
                // BT resets its static MPD slots *after* super.onDestroy().
                if (Build.VERSION.SDK_INT < 29) {
                    new Handler(Looper.getMainLooper()).postAtFrontOfQueue(new Runnable() {
                        @Override public void run() { afterDestruction(); }
                    });
                }
            }
            @Override public void onActivityPostDestroyed(Activity a) {
                if (a.getClass().getName().equals(TV + "NativePlayerActivity"))
                    afterDestruction();
            }
        });
    }

    private ActivityLifecycleCallbacks initialize() {
        if (callbacks != null) return callbacks;
        Thread.UncaughtExceptionHandler handler = Thread.getDefaultUncaughtExceptionHandler();
        try {
            // Suppress automatic LAN plugin and casting listeners. BT checks
            // the plugin server's startup flag before opening any socket.
            Class<?> plugin = Class.forName("a.qK");
            plugin.getField("c").setBoolean(null, true);
            getSharedPreferences("app_prefs", MODE_PRIVATE).edit()
                .putBoolean("nva_cast_enabled", false).apply();

            dash = new LoopbackDash(Class.forName("a.s3"));
            Class<?> type = Class.forName(TV + "BTApp");
            Application app = Instrumentation.newApplication(type, getBaseContext());
            app.onCreate();
            callbacks = (ActivityLifecycleCallbacks) Class.forName("a.g5")
                .getConstructor(type).newInstance(app);
            return callbacks;
        } catch (ReflectiveOperationException incompatible) {
            throw new IllegalStateException("Unsupported BT runtime", incompatible);
        } finally {
            // Keep the TV app's crash reporter out of games and calls.
            Thread.setDefaultUncaughtExceptionHandler(handler);
        }
    }
}

/**
 * BT's DASH data source expects an HTTP URL ending in /video.mpd. The
 * original helper accepts connections on every interface. Keep its public
 * manifest slot, supply a loopback-only endpoint under our own lifecycle
 * and do not enable CORS. No files or arbitrary URLs are served.
 */
final class LoopbackDash {
    private final Field port, manifest, original, active;
    private volatile ServerSocket listener;
    private volatile Socket client;
    private String retained;

    private static Field slot(Class<?> owner, String name, Class<?> type)
            throws ReflectiveOperationException {
        Field field = owner.getField(name);
        int flags = field.getModifiers();
        if (field.getType() != type || !Modifier.isStatic(flags) || !Modifier.isVolatile(flags))
            throw new NoSuchFieldException(name);
        return field;
    }

    LoopbackDash(Class<?> owner) throws ReflectiveOperationException {
        port = slot(owner, "i", int.class);
        manifest = slot(owner, "j", String.class);
        original = slot(owner, "k", ServerSocket.class);
        active = slot(owner, "l", boolean.class);
        stop();
    }

    private void publish(int number) throws IllegalAccessException {
        // Reserve the built-in start flag even when idle so a late network
        // callback cannot reopen BT's original all-interfaces listener.
        active.setBoolean(null, true);
        ServerSocket old = (ServerSocket) original.get(null);
        if (old != null) {
            try { old.close(); } catch (IOException ignored) {}
            original.set(null, null);
        }
        port.setInt(null, number);
    }

    void snapshot() {
        try { retained = (String) manifest.get(null); }
        catch (IllegalAccessException ignored) { retained = null; }
    }

    void reconcile(boolean needed) {
        if (!needed) { stop(); return; }
        start();
        try {
            if (manifest.get(null) == null && retained != null) manifest.set(null, retained);
        } catch (IllegalAccessException ignored) {}
        retained = null;
    }

    void start() {
        try {
            if (listener == null || listener.isClosed()) {
                final ServerSocket s = new ServerSocket(0, 4, InetAddress.getByAddress(new byte[]{127,0,0,1}));
                listener = s;
                new Thread(new Runnable() {
                    @Override public void run() { serve(s); }
                }, "DuoLocalDash").start();
            }
            publish(listener.getLocalPort());
        } catch (IOException | IllegalAccessException | SecurityException unavailable) {
            stop();
        }
    }

    void stop() {
        ServerSocket s = listener;
        listener = null;
        if (s != null) try { s.close(); } catch (IOException ignored) {}
        Socket current = client;
        if (current != null) try { current.close(); } catch (IOException ignored) {}
        retained = null;
        try {
            publish(0);
            manifest.set(null, null);
        } catch (IllegalAccessException ignored) {}
    }

    private void serve(ServerSocket s) {
        while (s == listener && !s.isClosed()) {
            try (Socket request = s.accept()) {
                client = request;
                if (s != listener || !request.getInetAddress().isLoopbackAddress()) continue;
                request.setSoTimeout(1500);
                request.setTcpNoDelay(true);
                respond(request, s);
            } catch (IOException | IllegalAccessException ignored) {
                // Closing the activity interrupts blocking accept and read.
            } finally {
                client = null;
            }
        }
    }

    private static void header(OutputStream out, String status, String extras, int size) throws IOException {
        String header = "HTTP/1.1 " + status + "\r\nConnection: close\r\n"
                + "Cache-Control: no-store\r\nCross-Origin-Resource-Policy: same-origin\r\n"
                + "X-Content-Type-Options: nosniff\r\nContent-Length: " + size + "\r\n"
                + extras + "\r\n";
        out.write(header.getBytes(StandardCharsets.US_ASCII));
    }

    private void respond(Socket request, ServerSocket owner) throws IOException, IllegalAccessException {
        BufferedInputStream in = new BufferedInputStream(request.getInputStream());
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        long began = System.nanoTime();
        int tail = 0;
        while (tail != 0x0d0a0d0a) {
            if (bytes.size() >= 16384 || System.nanoTime() - began > 1800000000L) return;
            int c = in.read();
            if (c < 0) return;
            bytes.write(c);
            tail = (tail << 8) | c;
        }
        if (owner != listener) return;
        String[] lines = new String(bytes.toByteArray(), StandardCharsets.US_ASCII).split("\r\n");
        if (lines.length == 0) return;
        OutputStream out = request.getOutputStream();
        boolean head = lines[0].startsWith("HEAD ");
        boolean valid = lines[0].matches("(GET|HEAD) /video\\.mpd HTTP/1\\.[01]");
        String host = null, range = null;
        for (int n = 1; n < lines.length; ++n) {
            int colon = lines[n].indexOf(':');
            if (colon < 1) return;
            String key = lines[n].substring(0, colon).toLowerCase(Locale.US);
            String value = lines[n].substring(colon+1).trim();
            if (key.equals("host")) {
                if (host != null) return;
                host = value;
            }
            if (key.equals("range")) {
                if (range != null) return;
                range = value;
            }
            // Some native Media3 requests carry BT's own Bilibili origin.
            if (key.startsWith("sec-fetch-") || key.equals("transfer-encoding")
                    || (key.equals("origin") && !value.equals("https://www.bilibili.com"))) valid = false;
        }
        if (!valid || !("127.0.0.1:" + owner.getLocalPort()).equals(host)) {
            header(out, "404 Not Found", "", 0);
            return;
        }
        String xml = (String) manifest.get(null);
        if (owner != listener || xml == null || xml.isEmpty()) {
            header(out, "503 Service Unavailable", "", 0);
            return;
        }
        byte[] body = xml.getBytes(StandardCharsets.UTF_8);
        int first = 0, last = body.length - 1;
        String extra = "Content-Type: application/dash+xml\r\nAccept-Ranges: bytes\r\n";
        if (range != null) {
            try {
                if (!range.matches("bytes=[0-9]{0,10}-[0-9]{0,10}")) throw new NumberFormatException();
                int mid = range.indexOf('-');
                if (mid == 6) first = Math.max(0, body.length - Integer.parseInt(range.substring(mid + 1)));
                else {
                    first = Integer.parseInt(range.substring(6, mid));
                    if (mid + 1 < range.length()) last = Math.min(last, Integer.parseInt(range.substring(mid + 1)));
                }
                if (first > last) throw new NumberFormatException();
            } catch (NumberFormatException badRange) {
                header(out, "416 Range Not Satisfiable", "Content-Range: bytes */" + body.length + "\r\n", 0);
                return;
            }
            extra += "Content-Range: bytes " + first + "-" + last + "/" + body.length + "\r\n";
        }
        int size = last + 1 - first;
        if (owner != listener) return;
        header(out, range == null ? "200 OK" : "206 Partial Content", extra, size);
        if (!head) out.write(body, first, size);
    }
}
