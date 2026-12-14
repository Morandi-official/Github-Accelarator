package io.github.morandiofficial.accelarator;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** An isolated Go transfer. A failed transfer can never resume by mixing two sources. */
final class ReleaseTransfer implements AutoCloseable {
    private static final Pattern HEADER = Pattern.compile("OK (-1|0|[1-9][0-9]{0,18}) ([1-6])");
    private volatile Process process;
    private volatile boolean stopped;
    InputStream payload;
    long size;
    int workers;

    // The caller may fall back to the usual authenticated HTTPS path only before OK.
    boolean open(ProcessBuilder command, String url) {
        if (stopped) return false;
        try {
            process = command.start();
            if (stopped) return false;
            try (OutputStream request = process.getOutputStream()) {
                request.write((url + "\n").getBytes(StandardCharsets.UTF_8));
            }
            payload = process.getInputStream();
            // Reading text through a separate BufferedReader could consume binary bytes.
            StringBuilder line = new StringBuilder();
            while (line.length() < 32) {
                int ch = payload.read();
                if (ch == '\n') {
                    Matcher header = HEADER.matcher(line);
                    if (!header.matches()) return false;
                    size = Long.parseLong(header.group(1));
                    workers = Integer.parseInt(header.group(2));
                    return !stopped;
                }
                if (ch < 32 || ch > 126) return false;
                line.append((char) ch);
            }
        } catch (IOException | SecurityException | NumberFormatException ignored) {
            // Do not log a URL from a failed download.
        }
        return false;
    }

    // The pipe can also reach EOF after a crash, cancellation or failed range.
    void verify(long received) throws IOException {
        try {
            if (stopped || (size >= 0 && size != received)
                    || !process.waitFor(5, TimeUnit.SECONDS) || process.exitValue() != 0) {
                throw new IOException("Incomplete transfer");
            }
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            throw new IOException("Interrupted transfer");
        }
    }

    void cancel() {
        stopped = true;
        Process p = process;
        if (p != null) new Thread(p::destroyForcibly, "cancel-transfer").start();
    }

    @Override public void close() throws IOException {
        stopped = true;
        Process p = process;
        if (p == null) return;
        if (p.isAlive()) p.destroyForcibly();
        try { p.getInputStream().close(); } catch (IOException ignored) { }
        try { p.getOutputStream().close(); } catch (IOException ignored) { }
        // Ensure a stalled child cannot overlap an authenticated fallback.
        try {
            if (!p.waitFor(2, TimeUnit.SECONDS)) throw new IOException("Unable to stop transfer");
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            throw new IOException("Interrupted transfer");
        }
    }
}
