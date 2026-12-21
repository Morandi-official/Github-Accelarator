package cn.twoplay.arcade;

import android.app.Activity;
import android.content.Intent;
import java.lang.ref.WeakReference;
import java.lang.reflect.Field;
import java.lang.reflect.InvocationHandler;
import java.lang.reflect.Proxy;
import java.lang.reflect.Method;
import java.util.regex.Pattern;
import org.json.JSONObject;

/**
 * UI-thread adapter for BT 0.9.45's two player activities. The build pins
 * the input APK. Only public fields and methods from that specific ABI are
 * used. Neither peer receives the other's URL, headers or account state.
 */
final class BtPlayer {
    private static final String VOD = "com.chinasoul.bt.NativePlayerActivity";
    private static final String LIVE = "com.chinasoul.bt.LivePlayerActivity";
    private static final Pattern BV = Pattern.compile("BV[0-9A-Za-z]{10}");
    private static final long MAX_ID = 9007199254740991L; // exact also in JS
    private static final long MAX_TIME = 31L * 86400000;
    private static Controls controls;
    private BtPlayer() {}

    static boolean player(Activity a) {
        if (a == null) return false;
        String type = a.getClass().getName();
        return VOD.equals(type) || LIVE.equals(type);
    }

    // Resolve the bundled Media3 public API only once. No Activity or
    // player instance is kept here when a video is changed or closed.
    private static final class Controls {
        final Method position, duration, state, running, wanted, play, pause,
                seek, rate, params, ad, buffered;
        final Field speed;
        Controls(Class<?> type) throws ReflectiveOperationException {
            position = type.getMethod("B");
            buffered = type.getMethod("u");
            duration = type.getMethod("G");
            state = type.getMethod("J");
            running = type.getMethod("g");
            wanted = type.getMethod("H");
            play = type.getMethod("j");
            pause = type.getMethod("i");
            seek = type.getMethod("l", long.class, int.class);
            rate = type.getMethod("q", float.class);
            params = type.getMethod("I");
            speed = params.getReturnType().getField("a");
            ad = type.getMethod("N");
        }
        float speedOf(Object p) throws ReflectiveOperationException {
            return speed.getFloat(params.invoke(p));
        }
    }

    private static boolean filled(Object value) {
        return value != null && !"".equals(value);
    }

    private static boolean publicMedia(Activity a, boolean live) throws ReflectiveOperationException {
        if (live) return true;
        Class<?> type = a.getClass();
        return !type.getField("b1").getBoolean(a) && type.getField("Q0").getLong(a) == 0 &&
                !filled(type.getField("U0").get(a)) && !filled(type.getField("T0").get(a));
    }

    private static Object localPlayer(Activity a, boolean live) throws ReflectiveOperationException {
        if (!publicMedia(a, live)) return null;
        Class<?> type = a.getClass();
        Object p = type.getField(live ? "l" : "k").get(a);
        if (p == null || !"a.gl".equals(p.getClass().getName())) return null;
        if (controls == null) controls = new Controls(p.getClass());
        return (boolean) controls.ad.invoke(p) ? null : p;
    }

    // The player invokes listener methods synchronously while updating its
    // own state. onChange should post a coalesced read on the UI queue.
    // Keep the returned ticket as long as observation is wanted. Run it on
    // that same thread at pause, player replacement or session teardown.
    static Runnable observe(Activity a, Runnable onChange) {
        if (!player(a) || a.isFinishing() || a.isDestroyed() || onChange == null) return null;
        Observation ticket = null;
        try {
            Object p = localPlayer(a, LIVE.equals(a.getClass().getName()));
            if (p == null) return null;
            Class<?> type = p.getClass();
            Object set = type.getField("w").get(p);
            Class<?> list = set.getClass();
            if (!"a.sw".equals(list.getName()) || list.getField("h").getBoolean(set) ||
                    list.getField("a").get(set) != Thread.currentThread()) return null;
            Class<?> api = Class.forName("a.nI", false, type.getClassLoader());
            if (!api.isInterface()) return null;
            for (Method m : api.getMethods())
                if (m.getDeclaringClass() != Object.class && m.getReturnType() != void.class)
                    return null;
            Method add = list.getMethod("a", Object.class);
            Method remove = type.getMethod("V", api);
            ticket = new Observation(a, p, remove, onChange);
            ticket.listener = Proxy.newProxyInstance(api.getClassLoader(), new Class<?>[]{api},
                    new Listener(ticket));
            add.invoke(set, ticket.listener);
            return ticket;
        } catch (Exception | LinkageError unavailable) {
            if (ticket != null) ticket.run();
            return null;
        }
    }

    // BT can replace its Media3 instance without replacing the Activity.
    static boolean observing(Activity a, Runnable cancel) {
        return cancel instanceof Observation && ((Observation) cancel).current(a);
    }

    private static final class Observation implements Runnable {
        final Thread thread = Thread.currentThread();
        final WeakReference<Activity> owner;
        final WeakReference<Object> instance;
        final Method remove;
        Runnable action;
        Object listener;

        Observation(Activity a, Object p, Method remove, Runnable onChange) {
            owner = new WeakReference<>(a);
            instance = new WeakReference<>(p);
            this.remove = remove;
            action = onChange;
        }

        boolean current(Activity a) {
            if (action == null || thread != Thread.currentThread() || a == null ||
                    a != owner.get() || a.isFinishing() || a.isDestroyed()) return false;
            try {
                Object p = instance.get();
                return p != null && p == localPlayer(a, LIVE.equals(a.getClass().getName()));
            } catch (Exception | LinkageError unavailable) {
                return false;
            }
        }

        @Override public void run() {
            action = null; // removal may itself flush pending events
            Object handle = listener;
            listener = null;
            Object p = instance.get();
            if (handle == null || p == null) return;
            try {
                remove.invoke(p, handle);
            } catch (Exception | LinkageError released) {
                // A released player can no longer notify or retain the caller.
            }
        }
    }

    // Weak link from BT to the session, including in case of failed removal.
    private static final class Listener extends WeakReference<Observation> implements InvocationHandler {
        Listener(Observation ticket) { super(ticket); }

        @Override public Object invoke(Object proxy, Method method, Object[] args) {
            switch (method.getName()) {
                case "equals": return proxy == args[0];
                case "hashCode": return System.identityHashCode(proxy);
                case "toString": return "CinemaListener";
                case "u": // playback state, including buffering
                case "q": // play when ready
                case "I": // effective playing state
                case "h": // discontinuity or seek
                case "G": // media item transition
                case "n": // playback parameters
                    try {
                        Observation ticket = get();
                        if (ticket != null && ticket.current(ticket.owner.get())) ticket.action.run();
                    } catch (Exception | LinkageError ignored) {
                        // Synchronization must not disrupt BT playback.
                    }
                    break;
            }
            return null;
        }
    }

    private static String identity(boolean live, long room, String bv, long aid, long cid, long ep) {
        if (bv == null || (!bv.isEmpty() && !BV.matcher(bv).matches())) return null;
        if (live) {
            if (room < 1 || room > Integer.MAX_VALUE || !bv.isEmpty()
                    || aid != 0 || cid != 0 || ep != 0) return null;
            return "live:" + room;
        }
        if (room != 0 || aid < 0 || aid > MAX_ID || cid < 0 || cid > MAX_ID ||
                ep < 0 || ep > MAX_ID || (bv.isEmpty() && aid == 0 && ep == 0)) return null;
        // Use the current part ID as well. Within one Activity, BT can
        // change parts without updating the Intent used to create it.
        return "vod:" + (bv.isEmpty() ? "av" + aid : bv) + ":" + cid + ":" + ep;
    }

    private static JSONObject media(Activity a, boolean live) throws Exception {
        Class<?> type = a.getClass();
        int room = live ? type.getField("O0").getInt(a) : 0;
        String bv = live ? "" : (String) type.getField("I0").get(a);
        if (bv == null) bv = "";
        long aid = live ? 0 : type.getField("J0").getLong(a);
        long cid = live ? 0 : type.getField("L0").getLong(a);
        long ep = live ? 0 : type.getField("M0").getLong(a);
        String id = identity(live, room, bv, aid, cid, ep);
        if (id == null) return null;
        return new JSONObject().put("id", id).put("live", live).put("room", room)
                .put("bvid", bv).put("aid", aid).put("cid", cid).put("ep", ep);
    }

    // Optional first announcement during BT's network lookup. Send the
    // public media identity without watch history. Once a player exists,
    // only sample() can announce it, including the ad check.
    static JSONObject preview(Activity a) {
        if (!player(a) || a.isFinishing() || a.isDestroyed()) return null;
        try {
            Class<?> type = a.getClass();
            boolean live = LIVE.equals(type.getName());
            if (!publicMedia(a, live) || type.getField(live ? "l" : "k").get(a) != null)
                return null;
            JSONObject data = media(a, live);
            if (data == null) return null;
            return data.put("ms", 0L).put("duration", -1L).put("running", false)
                    .put("play", false).put("ready", false).put("speed", 1.0);
        } catch (Exception | LinkageError unavailable) {
            return null;
        }
    }

    static JSONObject sample(Activity a) {
        if (!player(a) || a.isFinishing() || a.isDestroyed()) return null;
        try {
            boolean live = LIVE.equals(a.getClass().getName());
            Object p = localPlayer(a, live);
            if (p == null) return null;
            JSONObject data = media(a, live);
            if (data == null) return null;
            int state = (int) controls.state.invoke(p);
            long ms = live ? 0 : Math.max(0L, (long) controls.position.invoke(p));
            long length = live ? -1 : (long) controls.duration.invoke(p);
            float speed = controls.speedOf(p);
            if (live && state == 3) {
                // The relative position is local to each live window. Only
                // compare the content clock if BT has a genuine Unix time.
                try {
                    long t = (long) a.getClass().getMethod("n").invoke(a);
                    if (t > 1500000000000L && t < 4102444800000L) {
                        long left = (long) controls.buffered.invoke(p) - (long) controls.position.invoke(p);
                        data.put("epoch", t).put("reserve", Math.max(0, Math.min(60000, left)));
                    }
                } catch (ReflectiveOperationException ignored) { /* live without a clock */ }
            }
            if (ms > MAX_TIME || !(speed >= .125f && speed <= 5f)) return null;
            return data.put("ms", ms).put("duration", length > 0 ? length : -1L)
                    .put("running", (boolean) controls.running.invoke(p))
                    .put("play", state != 4 && (boolean) controls.wanted.invoke(p))
                    .put("ready", state == 3 || state == 4).put("speed", (double) speed);
        } catch (Exception | LinkageError unavailable) {
            return null;
        }
    }

    private static long number(JSONObject data, String key) {
        Object raw = data.opt(key);
        if (!(raw instanceof Number)) return -1;
        Number n = (Number) raw;
        long v = n.longValue();
        return n.doubleValue() == v && v >= 0 && v <= MAX_ID ? v : -1;
    }

    static boolean open(Activity a, JSONObject data) {
        if (a == null || a.isFinishing() || a.isDestroyed() || data == null) return false;
        try {
            if (!(data.opt("live") instanceof Boolean) || !(data.opt("bvid") instanceof String)) return false;
            boolean live = (boolean) data.opt("live");
            String bv = (String) data.opt("bvid");
            long room = number(data, "room"), aid = number(data, "aid");
            long cid = number(data, "cid"), ep = number(data, "ep"), ms = number(data, "ms");
            String id = identity(live, room, bv, aid, cid, ep);
            if (id == null || !id.equals(data.opt("id")) ||
                    ms < 0 || ms > MAX_TIME || (live && ms != 0)) return false;
            // Always create a fresh, explicit Intent in this package. Never
            // accept component names, flags, bundles or links from the room.
            Intent intent = new Intent().setClassName(a, live ? LIVE : VOD);
            if (live) {
                intent.putExtra("room_id", (int) room);
            } else {
                if (!bv.isEmpty()) intent.putExtra("bvid", bv);
                if (aid != 0) intent.putExtra("aid", aid);
                if (cid != 0) intent.putExtra("cid", cid);
                if (ep != 0) intent.putExtra("ep_id", ep);
                if (ms != 0) intent.putExtra("position_ms", ms);
            }
            a.startActivity(intent);
            return true;
        } catch (Exception | LinkageError unavailable) {
            return false;
        }
    }

    static boolean adjust(Activity a, long positionMs, boolean play, double speed) {
        if (!player(a) || a.isFinishing() || a.isDestroyed() ||
                positionMs < -1 || positionMs > MAX_TIME || !(speed >= .125 && speed <= 5)) return false;
        try {
            boolean live = LIVE.equals(a.getClass().getName());
            Object p = localPlayer(a, live);
            if (p == null) return false;
            boolean wanted = (boolean) controls.wanted.invoke(p);
            if (!play && wanted) controls.pause.invoke(p);
            if (!live) {
                if (positionMs >= 0) {
                    long end = (long) controls.duration.invoke(p);
                    controls.seek.invoke(p, end > 0 ? Math.min(end, positionMs) : positionMs, 5);
                }
                if (Math.abs(controls.speedOf(p) - speed) > .0005)
                    controls.rate.invoke(p, (float) speed);
            } else if (positionMs == -1 && speed >= .96 && speed <= 1.04) {
                if (Math.abs(controls.speedOf(p) - speed) > .0005)
                    controls.rate.invoke(p, (float) speed);
            }
            if (play && !wanted) controls.play.invoke(p);
            return true;
        } catch (Exception | LinkageError unavailable) {
            return false;
        }
    }
}
