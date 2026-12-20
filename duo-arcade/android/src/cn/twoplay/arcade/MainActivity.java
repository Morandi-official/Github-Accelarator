package cn.twoplay.arcade;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.pm.ActivityInfo;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Insets;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.os.Message;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.view.DisplayCutout;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ClientCertRequest;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.GeolocationPermissions;
import android.webkit.HttpAuthHandler;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.SslErrorHandler;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

@SuppressWarnings("deprecation")
public final class MainActivity extends Activity {
    private static final int NIGHT = 0xff101127;
    private static final int MATCH = ViewGroup.LayoutParams.MATCH_PARENT;
    private FrameLayout stage;
    private WebView game;
    private boolean foreground;
    private Runnable removeBackHandler;
    private long lastBuzz, lastCopy;
    private static final AudioAttributes TOUCH = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        // No URL, script or intent extras are accepted from the launcher.
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        Window window=getWindow();
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams params=window.getAttributes();
            params.layoutInDisplayCutoutMode=Build.VERSION.SDK_INT >= 30
                    ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                    : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(params);
        }
        if (Build.VERSION.SDK_INT >= 30) window.setDecorFitsSystemWindows(false);
        stage=new FrameLayout(this);
        stage.setBackgroundColor(NIGHT);
        stage.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                fitScreen(v,insets);
                return insets;
            }
        });
        setContentView(stage);
        immersive();
        if (Build.VERSION.SDK_INT >= 33) removeBackHandler=ModernBack.install(this);
        startSite();
    }

    private void immersive() {
        Window w=getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController bars=w.getInsetsController();
            if (bars != null) {
                bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                bars.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
            }
        } else {
            w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
        if (stage != null) stage.requestApplyInsets();
    }

    private static void fitScreen(View v, WindowInsets insets) {
        int l=0,t=0,r=0,b=0;
        if (Build.VERSION.SDK_INT >= 30) {
            Insets safe=insets.getInsetsIgnoringVisibility(WindowInsets.Type.displayCutout()
                    | WindowInsets.Type.mandatorySystemGestures());
            Insets ui=insets.getInsets(WindowInsets.Type.ime() | WindowInsets.Type.captionBar());
            l=Math.max(safe.left,ui.left);r=Math.max(safe.right,ui.right);
            t=Math.max(safe.top,ui.top);b=Math.max(safe.bottom,ui.bottom);
        } else if (Build.VERSION.SDK_INT >= 28) {
            DisplayCutout cut=insets.getDisplayCutout();
            if (cut != null) {
                l=cut.getSafeInsetLeft();t=cut.getSafeInsetTop();
                r=cut.getSafeInsetRight();b=cut.getSafeInsetBottom();
            }
            if (Build.VERSION.SDK_INT >= 29) {
                Insets edge=insets.getMandatorySystemGestureInsets();
                l=Math.max(l,edge.left);r=Math.max(r,edge.right);
                t=Math.max(t,edge.top);b=Math.max(b,edge.bottom);
            }
        }
        if (v.getPaddingLeft()!=l || v.getPaddingTop()!=t || v.getPaddingRight()!=r || v.getPaddingBottom()!=b)
            v.setPadding(l,t,r,b);
    }

    @Override public void onConfigurationChanged(Configuration config) {
        super.onConfigurationChanged(config);
        immersive();
    }
    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) immersive();
    }

    private void startSite() {
        stage.removeAllViews();
        WebView.setWebContentsDebuggingEnabled(false);
        WebView w=new WebView(this);
        game=w;
        w.setBackgroundColor(NIGHT);
        w.setSaveEnabled(false);
        w.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        w.setOverScrollMode(View.OVER_SCROLL_NEVER);
        w.setHorizontalScrollBarEnabled(false);
        w.setVerticalScrollBarEnabled(false);
        WebSettings settings=w.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true); // Local game settings only.
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(true);
        settings.setGeolocationEnabled(false);
        // The user starts play in the main document. The emulator's audio
        // graph comes up later, after the child has loaded its WASM module.
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setSupportZoom(false);
        settings.setTextZoom(100);
        settings.setUseWideViewPort(true);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        CookieManager cookies=CookieManager.getInstance();
        cookies.setAcceptCookie(false);
        cookies.setAcceptThirdPartyCookies(w,false);
        w.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest request) { request.deny(); }
            @Override public boolean onCreateWindow(WebView view, boolean dialog, boolean gesture, Message reply) {
                return false;
            }
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> reply, FileChooserParams params) {
                reply.onReceiveValue(null);
                return true;
            }
            @Override public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
                cb.invoke(origin,false,false);
            }
        });
        w.setDownloadListener(new DownloadListener() {
            @Override public void onDownloadStart(String url, String agent, String disposition, String type, long size) {}
        });
        w.setWebViewClient(new WebViewClient() {
            // The app starts the main document with loadUrl. Only its local
            // emulator child may navigate, and only to the packaged runtime.
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return !trusted(view) || !LocalSite.isRuntimeFrame(req);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {return true;}
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                return LocalSite.open(getAssets(),req);
            }
            @Override public void onPageStarted(WebView v,String url,Bitmap icon) {
                if (game==v&&!LocalSite.isStart(url)) {v.stopLoading(); failed(v);}
            }
            @Override public void onPageFinished(WebView v,String url) {
                if (game==v&&LocalSite.isStart(url)) visibility(!foreground);
            }
            @Override public void onReceivedSslError(WebView v,SslErrorHandler h,SslError error) { h.cancel(); }
            @Override public void onReceivedClientCertRequest(WebView v,ClientCertRequest r) { r.cancel(); }
            @Override public void onReceivedHttpAuthRequest(WebView v,HttpAuthHandler h,String host,String realm) { h.cancel(); }
            @Override public void onReceivedHttpError(WebView v,WebResourceRequest r,WebResourceResponse error) {
                if (r.isForMainFrame()) failed(v);
            }
            @Override public void onReceivedError(WebView v,WebResourceRequest r,WebResourceError error) {
                if (r.isForMainFrame()) failed(v);
            }
            @Override public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail info) {
                failed(v);
                return true;
            }
        });
        w.addJavascriptInterface(new NativeActions(w),"Duo");
        stage.addView(w,new FrameLayout.LayoutParams(MATCH,MATCH));
        w.loadUrl(LocalSite.START);
    }

    private void failed(final WebView broken) {
        if (game!=broken)return;
        game=null;
        stage.removeView(broken);
        stage.post(new Runnable(){
            @Override public void run(){broken.destroy();}
        });
        LinearLayout panel=new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);panel.setGravity(Gravity.CENTER);
        TextView message=new TextView(this);message.setText(R.string.web_failed);
        message.setTextColor(0xfff4f5ff);message.setTextSize(21);
        Button retry=new Button(this);retry.setText(R.string.reload);
        retry.setOnClickListener(new View.OnClickListener(){
            @Override public void onClick(View v){if(game==null&&!isFinishing())startSite();}
        });
        panel.addView(message);panel.addView(retry);
        stage.addView(panel,new FrameLayout.LayoutParams(MATCH,MATCH));
    }

    private boolean trusted(WebView owner) {
        return owner!=null&&game==owner&&!isFinishing()&&!isDestroyed()&&LocalSite.isStart(owner.getUrl());
    }
    private void visibility(boolean hidden) {
        if (trusted(game)) game.evaluateJavascript(
                hidden?"if(typeof window.duoVisibility==='function')window.duoVisibility(true)"
                      :"if(typeof window.duoVisibility==='function')window.duoVisibility(false)",null);
    }
    @Override protected void onResume() {
        super.onResume();foreground=true;
        if(game!=null){game.onResume();visibility(false);}
        immersive();
    }
    @Override protected void onPause() {
        foreground=false;
        if(game!=null){visibility(true);game.onPause();}
        super.onPause();
    }
    @Override protected void onDestroy() {
        if(removeBackHandler!=null){removeBackHandler.run();removeBackHandler=null;}
        if(game!=null){
            WebView old=game;game=null;
            stage.removeView(old);
            old.removeJavascriptInterface("Duo");old.stopLoading();old.destroy();
        }
        super.onDestroy();
    }

    private void back() {
        final WebView owner=game;
        if(!trusted(owner)){finish();return;}
        owner.evaluateJavascript("(function(){if(typeof window.duoBack!=='function')return false;"
                +"window.duoBack();return true})()",new ValueCallback<String>(){
            @Override public void onReceiveValue(String value){
                if(owner==game&&!"true".equals(value))finish();
            }
        });
    }
    @Override public void onBackPressed(){back();}
    private static final class ModernBack {
        static Runnable install(final MainActivity activity) {
            final android.window.OnBackInvokedCallback cb=new android.window.OnBackInvokedCallback(){
                @Override public void onBackInvoked(){activity.back();}
            };
            activity.getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,cb);
            return new Runnable(){
                @Override public void run(){activity.getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(cb);}
            };
        }
    }

    // JavaScript interface methods run on WebView's bridge thread. Check the
    // live, visible document again on the UI thread before each native action.
    public final class NativeActions {
        private final WebView owner;
        NativeActions(WebView view){owner=view;}
        private boolean enabled(){return foreground&&trusted(owner);}
        @JavascriptInterface public void landscape(final boolean on){
            runOnUiThread(new Runnable(){
                @Override public void run(){
                    if(!enabled())return;
                    int target=on?ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                                 :ActivityInfo.SCREEN_ORIENTATION_PORTRAIT;
                    if(getRequestedOrientation()!=target)setRequestedOrientation(target);
                }
            });
        }
        @JavascriptInterface public void buzz(final int ms){
            if(ms<1)return;
            runOnUiThread(new Runnable(){
                @Override public void run(){
                    if(!enabled()||!owner.isHapticFeedbackEnabled())return;
                    long now=SystemClock.uptimeMillis();
                    if(now-lastBuzz<50L)return;
                    try{
                        if(Settings.System.getInt(getContentResolver(),Settings.System.HAPTIC_FEEDBACK_ENABLED,1)==0)return;
                        Vibrator vibrator=getSystemService(Vibrator.class);
                        if(vibrator==null||!vibrator.hasVibrator())return;
                        lastBuzz=now;
                        vibrator.vibrate(VibrationEffect.createOneShot(Math.min(ms,72),VibrationEffect.DEFAULT_AMPLITUDE),TOUCH);
                    }catch(SecurityException ignored){}
                }
            });
        }
        @JavascriptInterface public void copy(final String text){
            if(text==null||text.isEmpty()||text.length()>1024||text.indexOf(0)>=0)return;
            runOnUiThread(new Runnable(){
                @Override public void run(){
                    if(!enabled()||!hasWindowFocus())return;
                    long now=SystemClock.uptimeMillis();
                    if(now-lastCopy<250L)return;
                    ClipboardManager clips=getSystemService(ClipboardManager.class);
                    if(clips==null)return;
                    try{
                        clips.setPrimaryClip(ClipData.newPlainText(getString(R.string.invite),text));
                        lastCopy=now;
                    }catch(SecurityException ignored){}
                }
            });
        }
        @JavascriptInterface public void exit(){
            runOnUiThread(new Runnable(){
                @Override public void run(){if(enabled())finish();}
            });
        }
    }
}
