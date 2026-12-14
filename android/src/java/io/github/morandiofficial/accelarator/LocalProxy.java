package io.github.morandiofficial.accelarator;

import java.io.BufferedReader;
import java.io.File;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.concurrent.TimeUnit;

/** A fresh child per browser session, never attach to another app's loopback listener. */
final class LocalProxy extends Thread {
    interface Listener {
        void ready(LocalProxy proxy);
        void closed(LocalProxy proxy, String reason);
    }

    private final File executable;
    private final int port;
    private final Listener listener;
    private volatile Process child;
    private volatile boolean stopping;

    LocalProxy(String libraryDir, int flclashPort, Listener listener) {
        super("github-local-proxy");
        executable = new File(libraryDir, "libga.so");
        port = flclashPort;
        this.listener = listener;
    }

    private ProcessBuilder core(String... args) {
        ProcessBuilder command = new ProcessBuilder(executable.getAbsolutePath());
        Collections.addAll(command.command(), args);
        Collections.addAll(command.command(), "-mode", port == 0 ? "direct" : "flclash");
        if (port != 0) Collections.addAll(command.command(), "-flclash-port", Integer.toString(port));
        // Android 14+ ships updated system roots in Conscrypt's APEX.
        File roots = new File("/apex/com.android.conscrypt/cacerts");
        command.environment().put("SSL_CERT_DIR", roots.canRead() && roots.isDirectory()
                ? roots.getPath() : "/system/etc/security/cacerts");
        return command;
    }

    ProcessBuilder transferCommand() {
        // The attachment, including a possible signed URL, only crosses private pipes.
        return core("transfer").redirectError(new File("/dev/null"));
    }

    @Override public void run() {
        String message = "启动失败，请确认本机 17891 端口未被占用。";
        try {
            child = core("serve", "-parent-stdin", "-port", "17891")
                    .redirectErrorStream(true).start();
            if (stopping) return;
            try (BufferedReader output = new BufferedReader(
                    new InputStreamReader(child.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                boolean running = false;
                while ((line = output.readLine()) != null) {
                    if (!running && line.equals("READY 127.0.0.1:17891")) {
                        running = true;
                        message = "本地连接已断开，请重新启动。";
                        listener.ready(this);
                    }
                }
            }
        } catch (IOException | SecurityException failed) {
            message = "无法启动本地服务，请确认安装包和设备架构匹配。";
        } finally {
            if (child != null && child.isAlive()) child.destroyForcibly();
            if (!stopping) listener.closed(this, message);
        }
    }

    void closeProxy() {
        stopping = true;
        Process current = child;
        if (current == null) return;
        // EOF also handles Android killing the app without an Activity callback.
        new Thread(() -> {
            try {
                current.getOutputStream().close();
                if (current.waitFor(1500, TimeUnit.MILLISECONDS)) return;
            } catch (IOException | InterruptedException ignored) {
                // A stalled child must not keep the local port occupied.
            }
            current.destroyForcibly();
        }).start();
    }
}
