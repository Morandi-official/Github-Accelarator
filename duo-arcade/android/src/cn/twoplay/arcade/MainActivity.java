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
import android.view.KeyEvent;
import android.view.MotionEvent;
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
    private boolean foreground, paused, edgeToEdge;
    private String lastInsets;
    private final BtSession cinema = new BtSession(this);
    private final CallMedia calls = new CallMedia(this);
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

    private void fitScreen(View v, WindowInsets insets) {
        boolean expand=edgeToEdge
                && getResources().getConfiguration().orientation==Configuration.ORIENTATION_LANDSCAPE;
        int l=0,t=0,r=0,b=0;
        int ml=0,mt=0,mr=0,mb=0;
        if (Build.VERSION.SDK_INT >= 30) {
            Insets safe=insets.getInsetsIgnoringVisibility(WindowInsets.Type.displayCutout()
                    | WindowInsets.Type.mandatorySystemGestures()
                    | (expand ? WindowInsets.Type.systemGestures() : 0));
            Insets ui=insets.getInsets(WindowInsets.Type.ime() | WindowInsets.Type.captionBar());
            ml=ui.left;mt=ui.top;mr=ui.right;mb=ui.bottom;
            l=Math.max(safe.left,ui.left);r=Math.max(safe.right,ui.right);
            t=Math.max(safe.top,ui.top);b=Math.max(safe.bottom,ui.bottom);
        } else if (Build.VERSION.SDK_INT >= 28) {
            DisplayCutout cut=insets.getDisplayCutout();
            if (cut != null) {
                l=cut.getSafeInsetLeft();t=cut.getSafeInsetTop();
                r=cut.getSafeInsetRight();b=cut.getSafeInsetBottom();
            }
            if (Build.VERSION.SDK_INT >= 29) {
                Insets edge=expand ? insets.getSystemGestureInsets() : insets.getMandatorySystemGestureInsets();
                l=Math.max(l,edge.left);r=Math.max(r,edge.right);
                t=Math.max(t,edge.top);b=Math.max(b,edge.bottom);
            }
        }
        // Draw the landscape scene through cutouts and under transparent gesture
        // areas. Only the game controls need to avoid those edges. The keyboard
        // and freeform title bar still resize the entire content area.
        if (expand) {
            publishInsets(l-ml,t-mt,r-mr,b-mb);
            l=ml;t=mt;r=mr;b=mb;
        } else {
            publishInsets(0,0,0,0);
        }
        if (v.getPaddingLeft()!=l || v.getPaddingTop()!=t || v.getPaddingRight()!=r || v.getPaddingBottom()!=b)
            v.setPadding(l,t,r,b);
    }

    private void publishInsets(int l,int t,int r,int b) {
        if (!trusted(game))return;
        String values=l+","+t+","+r+","+b;
        if (values.equals(lastInsets))return;
        lastInsets=values;
        game.evaluateJavascript("(function(){if(!document.documentElement)return;var a=["+values+"],p={},s=document.documentElement.style;"
                +"['left','top','right','bottom'].forEach(function(k,i){"
                +"p[k]=Math.ceil(a[i]/(window.devicePixelRatio||1));"
                +"s.setProperty('--duo-safe-'+k,p[k]+'px')});"
                +"window.duoSafeInsets=p;window.dispatchEvent(new Event('duoInsets'))})()",null);
    }

    @Override public void onConfigurationChanged(Configuration config) {
        super.onConfigurationChanged(config);
        lastInsets=null;
        immersive();
    }
    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) { immersive(); calls.resume(); }
    }

    private void startSite() {
        stage.removeAllViews();
        edgeToEdge=false;
        lastInsets=null;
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
            @Override public void onPermissionRequest(PermissionRequest request) {
                calls.request(w,request);
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest request) {
                calls.cancel(request);
            }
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
                if (game!=v)return;
                calls.end();
                if (!LocalSite.isStart(url)) {v.stopLoading(); failed(v);}
            }
            @Override public void onPageFinished(WebView v,String url) {
                if (game==v&&LocalSite.isStart(url)) {
                    lastInsets=null;
                    stage.requestApplyInsets();
                    visibility(!foreground&&!calls.prompting());
                }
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
        if (game==broken)cinema.close();
        if (game!=broken)return;
        calls.end();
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
    boolean visibleApp(WebView owner) {
        return (foreground || cinema.visible()) && trusted(owner);
    }
    boolean atHome() {return foreground;}
    boolean captureFocus(){return hasWindowFocus()||cinema.visible();}
    void cinemaInteraction(){calls.interaction();}
    void cinemaBackground(){pauseGame();}
    void restoreWeb(WebView owner){
        if(game!=owner || isDestroyed())return;
        owner.setBackgroundColor(NIGHT);
        if(owner.getParent()==null)stage.addView(owner,new FrameLayout.LayoutParams(MATCH,MATCH));
        lastInsets=null;stage.requestApplyInsets();
    }
    private void cinemaCommand(WebView owner,String sid,String action,String arg){
        if(!trusted(owner))return;
        if("begin".equals(action)){
            if(foreground && hasWindowFocus())cinema.begin(owner,sid,arg);
            else owner.evaluateJavascript("window.duoBT&&window.duoBT("+org.json.JSONObject.quote(sid)+",'fail',null)",null);
        }else cinema.command(sid,action,arg);
    }
    @Override public boolean dispatchTouchEvent(MotionEvent event) {
        int action=event.getActionMasked();
        if ((action==MotionEvent.ACTION_DOWN||action==MotionEvent.ACTION_UP)
                && (event.getFlags() & MotionEvent.FLAG_WINDOW_IS_OBSCURED)==0)calls.interaction();
        return super.dispatchTouchEvent(event);
    }
    @Override public boolean dispatchKeyEvent(KeyEvent event) {
        int code=event.getKeyCode();
        if (event.getAction()==KeyEvent.ACTION_UP &&
                (code==KeyEvent.KEYCODE_ENTER||code==KeyEvent.KEYCODE_DPAD_CENTER
                ||code==KeyEvent.KEYCODE_SPACE))calls.interaction();
        return super.dispatchKeyEvent(event);
    }
    @Override public void onRequestPermissionsResult(int code,String[] names,int[] results) {
        super.onRequestPermissionsResult(code,names,results);
        calls.result(code,names,results);
    }
    private void visibility(boolean hidden) {
        if (trusted(game)) game.evaluateJavascript(
                hidden?"if(typeof window.duoVisibility==='function')window.duoVisibility(true)"
                      :"if(typeof window.duoVisibility==='function')window.duoVisibility(false)",null);
    }
    @Override protected void onResume() {
        super.onResume();foreground=true;paused=false;
        if(game!=null){game.onResume();visibility(false);}
        calls.resume();
        immersive();
    }
    private void pauseGame() {
        if(paused)return;
        paused=true;
        calls.end();
        if(game!=null){visibility(true);game.onPause();}
    }
    @Override protected void onPause() {
        foreground=false;
        // A runtime permission sheet can pause the host activity. Keep the
        // existing room and tracks until the user responds or truly leaves.
        if(cinema.active())cinema.leaving();
        else if(!calls.prompting())pauseGame();
        super.onPause();
    }
    @Override protected void onStop() {
        if(!cinema.active())pauseGame();
        super.onStop();
    }
    @Override protected void onDestroy() {
        cinema.dispose();
        calls.end();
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
        @JavascriptInterface public boolean cinemaReady(){return cinema.setupDone();}
        @JavascriptInterface public void cinema(final String sid, final String action, final String arg) {
            if (sid==null||!sid.matches("[a-f0-9]{32}")||action==null||action.length()>12||arg==null||arg.length()>3072)return;
            runOnUiThread(()->cinemaCommand(owner,sid,action,arg));
        }
        @JavascriptInterface public void edgeToEdge(final boolean on){
            runOnUiThread(new Runnable(){
                @Override public void run(){
                    if(!trusted(owner)||edgeToEdge==on)return;
                    edgeToEdge=on;
                    lastInsets=null;
                    stage.requestApplyInsets();
                }
            });
        }
        @JavascriptInterface public void prepareCapture(final boolean mic,final boolean camera){
            runOnUiThread(new Runnable(){
                @Override public void run(){calls.arm(owner,mic,camera);}
            });
        }
        @JavascriptInterface public boolean capturePrompt(){return calls.prompting();}
        @JavascriptInterface public void callActive(final boolean on){
            runOnUiThread(new Runnable(){
                @Override public void run(){
                    if(!trusted(owner))return;
                    if(on){if(visibleApp(owner))calls.startAudio();}
                    else calls.end();
                }
            });
        }
        @JavascriptInterface public void landscape(final boolean on){
            runOnUiThread(new Runnable(){
                @Override public void run(){
                    if(!trusted(owner))return;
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
