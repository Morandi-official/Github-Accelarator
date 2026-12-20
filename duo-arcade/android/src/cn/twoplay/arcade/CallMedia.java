package cn.twoplay.arcade;

import android.Manifest;
import android.content.pm.PackageManager;
import android.media.AudioDeviceCallback;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.os.Build;
import android.os.SystemClock;
import android.webkit.PermissionRequest;
import android.webkit.WebView;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Iterator;

/** One-shot capture grants for the local room. Only prompting() runs off the UI thread. */
@SuppressWarnings("deprecation")
final class CallMedia {
    private static final int MIC=1, CAMERA=2;
    private static final String AUDIO=Manifest.permission.RECORD_AUDIO;
    private static final String VIDEO=Manifest.permission.CAMERA;
    private static final long ARM_MS=8000;
    private final MainActivity activity;
    private final ArrayDeque<Grant> queue=new ArrayDeque<>();
    private long interactedUntil,micUntil,cameraUntil;
    private volatile boolean prompt;
    private int nextCode=3100,activeCode;
    private Grant waiting;
    private boolean captured;
    private AudioManager audio;
    private boolean modeSet,speakerSet;
    private final AudioDeviceCallback routes=new AudioDeviceCallback(){
        @Override public void onAudioDevicesAdded(AudioDeviceInfo[] devices){route();}
        @Override public void onAudioDevicesRemoved(AudioDeviceInfo[] devices){route();}
    };

    private static final class Grant {
        final WebView owner;
        final PermissionRequest request;
        final int bits;
        boolean attempted,approved;
        Grant(WebView view,PermissionRequest req,int mask) {
            owner=view;request=req;bits=mask;
        }
        void finish(boolean allow) {
            try {
                if(!allow){request.deny();return;}
                // Never grant an unknown resource added in a future WebView.
                ArrayList<String> resources=new ArrayList<>(2);
                if((bits&MIC)!=0)resources.add(PermissionRequest.RESOURCE_AUDIO_CAPTURE);
                if((bits&CAMERA)!=0)resources.add(PermissionRequest.RESOURCE_VIDEO_CAPTURE);
                request.grant(resources.toArray(new String[0]));
            } catch(IllegalStateException ignored) {
                // The renderer may have canceled its request during the OS sheet.
            }
        }
    }

    CallMedia(MainActivity activity){this.activity=activity;}

    boolean prompting(){return prompt;}

    void interaction(){interactedUntil=SystemClock.uptimeMillis()+ARM_MS;}

    void arm(WebView owner,boolean mic,boolean camera) {
        long now=SystemClock.uptimeMillis();
        if((!mic&&!camera)||!activity.visibleApp(owner)||!activity.hasWindowFocus()
                ||now>=interactedUntil)return;
        interactedUntil=0;
        micUntil=mic?now+ARM_MS:0;
        cameraUntil=camera?now+ARM_MS:0;
    }

    void request(WebView owner,PermissionRequest request) {
        if(!activity.visibleApp(owner)||!LocalSite.isAppOrigin(request.getOrigin())||queue.size()>=2){
            request.deny();return;
        }
        int bits=0;
        for(String s:request.getResources()){
            if(PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(s))bits|=MIC;
            else if(PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(s))bits|=CAMERA;
            else {request.deny();return;}
        }
        long now=SystemClock.uptimeMillis();
        if(bits==0 || ((bits&MIC)!=0 && now>=micUntil)
                || ((bits&CAMERA)!=0 && now>=cameraUntil)){
            request.deny();return;
        }
        if((bits&MIC)!=0)micUntil=0;
        if((bits&CAMERA)!=0)cameraUntil=0;
        queue.addLast(new Grant(owner,request,bits));
        resume();
    }

    void cancel(PermissionRequest request) {
        for(Iterator<Grant> i=queue.iterator();i.hasNext();){
            if(i.next().request==request){i.remove();break;}
        }
        // Let Android finish any already-issued dialog. Never grant it to
        // another pending web request, even when the resources match.
        if(waiting!=null&&waiting.request==request)waiting=null;
    }

    private boolean allowed(String permission) {
        return activity.checkSelfPermission(permission)==PackageManager.PERMISSION_GRANTED;
    }

    void resume() {
        if(activeCode!=0||!activity.hasWindowFocus())return;
        while(!queue.isEmpty()){
            Grant g=queue.getFirst();
            if(!activity.visibleApp(g.owner))return;
            ArrayList<String> missing=new ArrayList<>(2);
            if((g.bits&MIC)!=0&&!allowed(AUDIO))missing.add(AUDIO);
            if((g.bits&CAMERA)!=0&&!allowed(VIDEO))missing.add(VIDEO);
            if(!missing.isEmpty()&&!g.attempted){
                g.attempted=true;waiting=g;prompt=true;
                activeCode=nextCode++;
                if(nextCode>=60000)nextCode=3100;
                try{
                    activity.requestPermissions(missing.toArray(new String[0]),activeCode);
                    return;
                }catch(IllegalStateException|SecurityException blocked){
                    activeCode=0;waiting=null;
                }
            }
            queue.removeFirst();
            boolean grant=missing.isEmpty()&&(!g.attempted||g.approved);
            if(grant)captured=true;
            g.finish(grant);
        }
        prompt=false;
    }

    void result(int code,String[] names,int[] results) {
        if(code==0||code!=activeCode)return;
        Grant g=waiting;
        waiting=null;activeCode=0;
        if(g!=null){
            g.approved=results.length>0&&names.length==results.length;
            for(int value:results)if(value!=PackageManager.PERMISSION_GRANTED)g.approved=false;
        }
        // Some Android versions call onRequestPermissionsResult before
        // onResume. Wait for the trusted foreground page before granting.
        resume();
    }

    private static boolean externalOutput(AudioManager manager) {
        for(AudioDeviceInfo dev:manager.getDevices(AudioManager.GET_DEVICES_OUTPUTS)){
            switch(dev.getType()){
                case AudioDeviceInfo.TYPE_WIRED_HEADSET:
                case AudioDeviceInfo.TYPE_WIRED_HEADPHONES:
                case AudioDeviceInfo.TYPE_USB_HEADSET:
                case AudioDeviceInfo.TYPE_USB_DEVICE:
                case AudioDeviceInfo.TYPE_BLUETOOTH_A2DP:
                case AudioDeviceInfo.TYPE_BLUETOOTH_SCO:
                case AudioDeviceInfo.TYPE_BLE_HEADSET:
                case AudioDeviceInfo.TYPE_BLE_SPEAKER:
                case AudioDeviceInfo.TYPE_HEARING_AID:
                    return true;
                default:break;
            }
        }
        return false;
    }

    void startAudio() {
        if(!captured||audio!=null)return;
        AudioManager manager=activity.getSystemService(AudioManager.class);
        if(manager==null)return;
        try{
            int mode=manager.getMode();
            if(mode!=AudioManager.MODE_NORMAL&&mode!=AudioManager.MODE_IN_COMMUNICATION)return;
            audio=manager;
            if(mode==AudioManager.MODE_NORMAL){
                audio.setMode(AudioManager.MODE_IN_COMMUNICATION);
                modeSet=true;
            }
            activity.setVolumeControlStream(AudioManager.STREAM_VOICE_CALL);
            route();
            audio.registerAudioDeviceCallback(routes,null);
        }catch(SecurityException|IllegalStateException|IllegalArgumentException unavailable){
            // Keep the system default if voice routing is restricted.
        }
    }

    private void releaseSpeaker() {
        if(!speakerSet)return;
        if(Build.VERSION.SDK_INT>=31)audio.clearCommunicationDevice();
        else audio.setSpeakerphoneOn(false);
        speakerSet=false;
    }

    private void route() {
        if(audio==null)return;
        try{
            // Give up the explicit speaker route on headset insertion, too.
            if(externalOutput(audio)){releaseSpeaker();return;}
            if(speakerSet)return;
            if(Build.VERSION.SDK_INT>=31){
                AudioDeviceInfo current=audio.getCommunicationDevice();
                if(current!=null&&current.getType()!=AudioDeviceInfo.TYPE_BUILTIN_EARPIECE)return;
                for(AudioDeviceInfo device:audio.getAvailableCommunicationDevices()){
                    if(device.getType()==AudioDeviceInfo.TYPE_BUILTIN_SPEAKER){
                        speakerSet=audio.setCommunicationDevice(device);
                        break;
                    }
                }
            }else if(!audio.isSpeakerphoneOn()){
                audio.setSpeakerphoneOn(true);
                speakerSet=true;
            }
        }catch(SecurityException|IllegalStateException|IllegalArgumentException unavailable){
            // A route may disappear while connecting. Keep the system default.
        }
    }

    void end() {
        activeCode=0;waiting=null;prompt=false;
        interactedUntil=micUntil=cameraUntil=0;
        while(!queue.isEmpty())queue.removeFirst().finish(false);
        captured=false;
        if(audio==null)return;
        try{
            audio.unregisterAudioDeviceCallback(routes);
        }catch(SecurityException|IllegalStateException|IllegalArgumentException ignored){}
        try{releaseSpeaker();}catch(SecurityException|IllegalStateException ignored){}
        try{
            if(modeSet)audio.setMode(AudioManager.MODE_NORMAL);
        }catch(SecurityException|IllegalStateException ignored){}
        audio=null;modeSet=speakerSet=false;
        activity.setVolumeControlStream(AudioManager.STREAM_MUSIC);
    }
}
