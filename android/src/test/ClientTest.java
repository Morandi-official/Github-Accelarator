package io.github.morandiofficial.accelarator;

import java.net.HttpURLConnection;
import java.net.Proxy;
import java.net.URL;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

/** Plain JVM tests. No Android SDK, device, public DNS or external network required. */
public final class ClientTest {
    public static void main(String[] args) throws Exception {
        Targets targets = new Targets(new String[]{"github.com", "release-assets.githubusercontent.com"});
        for (String url : new String[]{
                "https://github.com", "https://github.com:443/a/文件",
                "https://github.com/u/r/releases/download/tag/file.zip?q=a&x2=ab%3D",
                "https://RELEASE-assets.githubusercontent.com/content?1=2"}) {
            if (!targets.allows(url)) throw new AssertionError(url);
        }
        for (String url : new String[]{
                null, "file:///etc/hosts", "data:text/html,<script>", "blob:https://github.com",
                "https://github.com?\nX-evil: injected", "https://127.0.0.1:443/",
                "https://127.0.0.1:443@github.com/", "https://user:password@github.com",
                "https://github.com.evil.org/", "https://github.com:80", "https://evil.com#@github.com/",
                "https://evil.com/@github.com/", "https://evil.com\\github.com",
                "https://github.com%00.evil.com", "http://github.com"}) {
            if (targets.allows(url)) throw new AssertionError(url);
        }
        for (String name : new String[]{"ok.zip", "bin.tar.gz", "源代码.7z", "hello world.txt"}) {
            if (!name.equals(Targets.safeFilename(name))) throw new AssertionError(name);
        }
        for (String name : new String[]{
                "..", "../name", "dir/name", "dir\\name", "file\u202ejpg.exe", "a\0b", "a\nb"}) {
            if (name.equals(Targets.safeFilename(name))) throw new AssertionError(name);
        }
        System.out.println("PASS GitHub URL and download filename filtering");
        TransferTest.run(targets);
        checkProcess(0);
        checkProcess(7890);
    }

    private static void checkProcess(int port) throws Exception {
        CountDownLatch result = new CountDownLatch(1);
        AtomicReference<String> error = new AtomicReference<>();
        LocalProxy server = new LocalProxy(System.getProperty("user.dir"), port, new LocalProxy.Listener() {
            @Override public void ready(LocalProxy sender) { result.countDown(); }
            @Override public void closed(LocalProxy sender, String reason) {
                error.set(reason);
                result.countDown();
            }
        });
        server.start();
        try {
            if (!result.await(5, TimeUnit.SECONDS)) throw new AssertionError("Startup timed out");
            if (error.get() != null) throw new AssertionError(error.get());
            URL url = new URL("http://127.0.0.1:17891/proxy.pac");
            HttpURLConnection connection = (HttpURLConnection) url.openConnection(Proxy.NO_PROXY);
            try {
                connection.setConnectTimeout(1000);
                connection.setReadTimeout(1000);
                if (connection.getResponseCode() != 200) throw new AssertionError("Missing PAC");
            } finally {
                connection.disconnect();
            }
        } finally {
            server.closeProxy();
            server.join(3000);
        }
        if (server.isAlive()) throw new AssertionError("Failed to stop");
        if (error.get() != null) throw new AssertionError(error.get());
        System.out.println("PASS Java launcher and Go proxy lifecycle · " + (port == 0 ? "direct" : "FlClash"));
    }
}
