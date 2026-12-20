package cn.twoplay.arcade;

import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/** No proxying. The embedded site gets an HTTPS origin without a listening server. */
final class LocalSite {
    private static final String HOST = "appassets.androidplatform.net";
    static final String START = "https://" + HOST + "/ui/index.html";
    private static final String FLASH = "https://" + HOST + "/ui/flash/";
    private static final String RUNTIME = FLASH + "runtime.html";
    private static final String CSP = "default-src 'none'; base-uri 'none'; "
            + "frame-ancestors 'none'; object-src 'none'; frame-src " + RUNTIME + "; "
            + "worker-src 'none'; form-action 'none'; "
            + "script-src 'self'; style-src 'self' 'unsafe-inline'; "
            + "font-src 'self' data:; img-src 'self' data: blob:; "
            + "media-src 'self' data: blob:; "
            + "connect-src https://" + HOST + "/ui/ wss://games.example.invalid/v1/play";
    // Only the local emulator frame can compile WebAssembly. All its fetches
    // stay inside the packed flash directory, including external level XML.
    private static final String FLASH_CSP = "default-src 'none'; base-uri 'none'; "
            + "frame-ancestors 'self'; object-src 'none'; frame-src 'none'; "
            + "worker-src 'none'; form-action 'none'; "
            + "script-src " + FLASH + " 'wasm-unsafe-eval'; style-src 'unsafe-inline'; "
            + "font-src " + FLASH + " data: blob:; img-src " + FLASH + " data: blob:; "
            + "media-src " + FLASH + " data: blob:; connect-src " + FLASH;
    private static final Map<String,String> HEADERS = headers(CSP, "DENY", false);
    private static final Map<String,String> LOBBY_HEADERS = headers(CSP, "DENY", true);
    private static final Map<String,String> RUNTIME_HEADERS = headers(FLASH_CSP, "SAMEORIGIN", false);

    private static Map<String,String> headers(String policy,String frames,boolean allowCalls) {
        Map<String,String> headers = new HashMap<>();
        headers.put("Content-Security-Policy", policy);
        headers.put("X-Content-Type-Options", "nosniff");
        headers.put("X-Frame-Options", frames);
        headers.put("X-DNS-Prefetch-Control", "off");
        headers.put("Cross-Origin-Resource-Policy", "same-origin");
        headers.put("Cache-Control", "no-store");
        headers.put("Referrer-Policy", "no-referrer");
        String devices = allowCalls ? "camera=(self), microphone=(self)" : "camera=(), microphone=()";
        headers.put("Permissions-Policy", devices + ", geolocation=(), payment=(), usb=()");
        return Collections.unmodifiableMap(headers);
    }

    private LocalSite() {}

    static boolean isStart(String url) {
        return START.equals(url) || (url != null && url.startsWith(START + "#"));
    }

    static boolean isAppOrigin(Uri origin) {
        return origin != null && "https".equals(origin.getScheme())
                && HOST.equals(origin.getEncodedAuthority());
    }

    static boolean isRuntimeFrame(WebResourceRequest request) {
        if (request.isForMainFrame() || !"GET".equals(request.getMethod())) return false;
        Uri uri=request.getUrl();
        if (uri == null) return false;
        String url=uri.toString();
        return RUNTIME.equals(url) || url.startsWith(RUNTIME + "#");
    }

    private static String typeOf(String file) {
        int dot = file.lastIndexOf('.');
        if (dot < 1) return null;
        switch (file.substring(dot+1).toLowerCase(Locale.ROOT)) {
            case "js": case "mjs": return "text/javascript";
            case "wasm": return file.startsWith("flash/") ? "application/wasm" : null;
            case "swf": return file.startsWith("flash/") ? "application/x-shockwave-flash" : null;
            case "xml": return file.startsWith("flash/") ? "application/xml" : null;
            case "css": return "text/css";
            case "json": return "application/json";
            case "svg": return "image/svg+xml";
            case "webp": return "image/webp";
            case "png": return "image/png";
            case "avif": return "image/avif";
            case "ico": return "image/x-icon";
            case "jpg": case "jpeg": return "image/jpeg";
            case "gif": return "image/gif";
            case "ttf": return "font/ttf";
            case "otf": return "font/otf";
            case "woff": return "font/woff";
            case "woff2": return "font/woff2";
            case "wav": return "audio/wav";
            case "webm": return "video/webm";
            case "ogg": return "audio/ogg";
            case "mp3": return "audio/mpeg";
            case "aac": return "audio/aac";
            case "m4a": return "audio/mp4";
            default: return null;
        }
    }

    private static WebResourceResponse deny() {
        return new WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden", HEADERS,
                new ByteArrayInputStream(new byte[0]));
    }

    private static boolean allowed(String name) {
        if (name.isEmpty() || name.length() > 384 || name.startsWith("/") || name.startsWith(".")
                || name.contains("/.") || name.contains("//")) return false;
        // Inspect the decoded path. Exclude further encoding, backslashes and controls.
        for (int k=0; k<name.length(); ++k) {
            char ch=name.charAt(k);
            if (Character.isLetterOrDigit(ch) || "_-./+@ ".indexOf(ch)>=0) continue;
            return false;
        }
        return true;
    }

    // Called on WebView's IO thread. Every non-asset request gets a real
    // denial response. Returning null here would fall back to the network.
    static WebResourceResponse open(AssetManager assets, WebResourceRequest request) {
        Uri uri = request.getUrl();
        if (!"GET".equals(request.getMethod()) || !isAppOrigin(uri))
            return deny();
        String path=uri.getPath();
        if (path == null || !path.startsWith("/ui/")) return deny();
        String name=path.substring(4);
        if (!allowed(name)) return deny();
        String type;
        Map<String,String> headers=HEADERS;
        if (request.isForMainFrame()) {
            if (!isStart(uri.toString()) || !"index.html".equals(name)) return deny();
            type="text/html";
            headers=LOBBY_HEADERS;
        } else if (isRuntimeFrame(request)) {
            type="text/html";
            headers=RUNTIME_HEADERS;
        } else {
            type=typeOf(name);
            if (type == null) return deny();
        }
        boolean text=type.startsWith("text/") || "image/svg+xml".equals(type)
                || "application/json".equals(type) || "application/xml".equals(type);
        try {
            InputStream data=assets.open(name, AssetManager.ACCESS_STREAMING);
            return new WebResourceResponse(type, text ? "UTF-8" : null, 200, "OK", headers, data);
        } catch (IOException | IllegalArgumentException unavailable) {
            return deny();
        }
    }
}
