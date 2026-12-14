package io.github.morandiofficial.accelarator;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;

/** Private pipe tests use a local fixture in place of a live GitHub server. */
public final class TransferTest {
    private static final String SIGNED = "https://release-assets.githubusercontent.com/"
            + "github-production-release-asset/123/file?sp=r&sig=test%2Bonly%3D";
    private static final String PUBLIC = "https://github.com/owner/repo/releases/download/v1.2/文件.zip";

    private static byte[] bytes() {
        byte[] data = new byte[76003];
        for (int n = 0; n < data.length; n++) data[n] = (byte) n;
        return data;
    }

    // The mock producer sees a single private URL on stdin and no URL in argv.
    public static void main(String[] args) throws Exception {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
        if (!PUBLIC.equals(in.readLine()) || in.readLine() != null) System.exit(2);
        System.err.println("Diagnostic text must stay out of the file stream.");
        String mode = args[0];
        byte[] data = bytes();
        int size = mode.equals("unknown") ? -1 : data.length;
        if (mode.equals("invalid")) {
            System.out.print("OK 200 7\n");
            return;
        }
        System.out.print("OK " + size + " 4\n");
        System.out.flush();
        if (mode.equals("cancel")) Thread.sleep(15000);
        System.out.write(data, 0, mode.equals("truncated") ? 1024 : data.length);
        System.out.flush();
        if (mode.equals("failed")) System.exit(1);
    }

    static void run(Targets targets) throws Exception {
        for (String valid : new String[]{SIGNED, PUBLIC,
                "https://github.com/owner/repo/releases/latest/download/file.zip"}) {
            if (!targets.canAccelerate(valid)) throw new AssertionError("Valid link rejected");
        }
        for (String invalid : new String[]{null, PUBLIC + "?token=sample", PUBLIC + "#fragment",
                PUBLIC.replace("github.com", "github.com.evil"), PUBLIC.replace("v1.2", "%2e%2e"),
                PUBLIC.replace("v1.2", "a%2fb"), PUBLIC.replace("文件.zip", "con.zip"),
                SIGNED.replace("sig=", "other="), SIGNED.replace("https", "http"),
                SIGNED.replace("github-production-release-asset", "other"),
                SIGNED + "\nsecond", SIGNED + new String(new char[16500]).replace('\0', 'a')}) {
            if (targets.canAccelerate(invalid)) throw new AssertionError("Unsafe link accepted");
        }
        for (int port : new int[]{0, 7891}) {
            ProcessBuilder builder = new LocalProxy(".", port, null).transferCommand();
            List<String> args = builder.command().subList(1, builder.command().size());
            if (!args.equals(port == 0 ? Arrays.asList("transfer", "-mode", "direct")
                    : Arrays.asList("transfer", "-mode", "flclash", "-flclash-port", "7891"))
                    || builder.redirectErrorStream() || !new File("/dev/null").equals(builder.redirectError().file())
                    || !builder.environment().containsKey("SSL_CERT_DIR")) throw new AssertionError(args);
        }
        for (String mode : new String[]{"ok", "unknown", "invalid", "truncated", "failed", "cancel"}) {
            ProcessBuilder builder = new LocalProxy(".", 0, null).transferCommand();
            builder.command(new File(System.getProperty("java.home"), "bin/java").getPath(),
                    "-cp", System.getProperty("java.class.path"), TransferTest.class.getName(), mode);
            try (ReleaseTransfer transfer = new ReleaseTransfer()) {
                boolean ready = transfer.open(builder, PUBLIC);
                if (!ready && mode.equals("invalid")) continue;
                if (!ready || transfer.workers != 4) throw new AssertionError(mode);
                if (mode.equals("cancel")) transfer.cancel();
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                boolean complete = false;
                try {
                    byte[] buffer = new byte[1024];
                    int n;
                    while ((n = transfer.payload.read(buffer)) != -1) out.write(buffer, 0, n);
                    transfer.verify(out.size());
                    complete = true;
                } catch (IOException expected) { /* rejection is expected for incomplete transfers */ }
                if (complete != (mode.equals("ok") || mode.equals("unknown"))
                        || (complete && !Arrays.equals(out.toByteArray(), bytes()))) {
                    throw new AssertionError(mode);
                }
            }
        }
        System.out.println("PASS Release paths, pipe isolation, binary integrity, cancellation and incomplete downloads");
    }
}
