package app.thehenrystory;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.UiModeManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Insets;
import android.net.Uri;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.view.InputDevice;
import android.view.InputEvent;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

/**
 * Plays the web files inside the app, full screen, on a phone, a tablet or a TV. Every store app is this same code; what
 * differs is BuildConfig.START and the files packed in (play/apps.json). Pages reach the app as window.thsApp, and the
 * app reaches pages through ths-app.js and ths-link.js. Every address but our own made-up one is refused.
 */
public class GameActivity extends Activity implements PhoneServer.Listener {
    private static final String TAG = "HenryStory";
    // Never change it: every save belongs to this address. Nothing is fetched from it.
    private static final String ORIGIN = BuildConfig.ORIGIN;
    /** Some games are laid out as a page this wide on a TV; sync.mjs marks them with data-wide. */
    private static final int WIDE = 1280;
    private static final int SHORTEST_TAP_MS = 80;
    /** With no press, touch or phone for this long, the screen may rest. */
    private static final int AWAKE_MS = 5 * 60_000;

    private final Handler main = new Handler(Looper.getMainLooper());
    private final Map<String, Long> pressedAt = new HashMap<>();
    private final Map<String, Runnable> releases = new HashMap<>();
    private final Map<String, Integer> remotes = new HashMap<>();
    private final Map<Integer, Integer> sticks = new HashMap<>();
    private final Runnable rest = () -> getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    private FrameLayout frame;
    private WebView web;
    private PhoneServer phones;
    private WifiManager.WifiLock wifi;
    private boolean tv;
    private String page = BuildConfig.START;
    private long awakeAt;
    private static int restarts;
    private static long firstRestart;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        tv = getSystemService(UiModeManager.class).getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION
                || getPackageManager().hasSystemFeature(PackageManager.FEATURE_LEANBACK);
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0);
        phones = new PhoneServer(getAssets(), this);
        WifiManager manager = getApplicationContext().getSystemService(WifiManager.class);
        if (manager != null) {
            // Without this the Wi-Fi naps between messages, and steering from a phone lags.
            wifi = manager.createWifiLock(Build.VERSION.SDK_INT >= 29 ? WifiManager.WIFI_MODE_FULL_LOW_LATENCY
                    : WifiManager.WIFI_MODE_FULL_HIGH_PERF, "phones");
            wifi.setReferenceCounted(false);
        }
        frame = new FrameLayout(this);
        frame.setBackgroundColor(getColor(R.color.back));
        // A game keeps clear of a camera cutout; the bars at the edges are hidden.
        frame.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets cut = insets.getInsets(WindowInsets.Type.displayCutout());
                v.setPadding(cut.left, cut.top, cut.right, cut.bottom);
                return WindowInsets.CONSUMED;
            }
            if (Build.VERSION.SDK_INT >= 28 && insets.getDisplayCutout() != null) {
                android.view.DisplayCutout cut = insets.getDisplayCutout();
                v.setPadding(cut.getSafeInsetLeft(), cut.getSafeInsetTop(), cut.getSafeInsetRight(), cut.getSafeInsetBottom());
            }
            return insets.consumeSystemWindowInsets();
        });
        setContentView(frame);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }
        String was = state == null ? null : state.getString("page");
        if (was != null && known(was)) page = was;
        makeWeb();
        open(page);
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private void makeWeb() {
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.back));
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setLongClickable(false);
        web.setHapticFeedbackEnabled(false);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setSafeBrowsingEnabled(false); // there is no web here to check, and nothing to tell Google about
        settings.setTextZoom(100);
        web.setWebViewClient(new Pages());
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                if (BuildConfig.DEBUG) Log.i(TAG, m.message() + " (" + m.sourceId() + ":" + m.lineNumber() + ")");
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "thsApp");
        frame.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.requestFocus();
    }

    private final class Pages extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if ("data".equals(url.getScheme()) || "blob".equals(url.getScheme())) return null;
            String name = url.toString().startsWith(ORIGIN) ? name(url) : null;
            if (name == null) return gone(403, "Forbidden");
            try {
                String type = Files.type(name);
                boolean text = type.contains("charset");
                String plain = text ? type.substring(0, type.indexOf(';')) : type;
                if (tv && name.endsWith(".html")) {
                    String html = html(name);
                    if (wide(html)) html = html.replace("width=device-width", "width=" + WIDE);
                    return new WebResourceResponse(plain, "utf-8", new ByteArrayInputStream(html.getBytes(StandardCharsets.UTF_8)));
                }
                return new WebResourceResponse(plain, text ? "utf-8" : null, getAssets().open(name));
            } catch (IOException e) {
                Log.w(TAG, "Missing " + name);
                return gone(404, "Not Found");
            }
        }

        /** Moving between the picker and the games. Anywhere else stays closed: the app never opens a browser. */
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            if (request.getUrl().toString().startsWith(ORIGIN)) {
                String to = name(request.getUrl());
                if (known(to)) main.post(() -> {
                    if (!page.equals(BuildConfig.START) || !openInstalled(to)) open(to);
                });
            }
            return true;
        }

        /** A device short of memory can stop the page. Start it again rather than crash; saves are in storage. */
        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            Log.w(TAG, "Page stopped, crashed=" + detail.didCrash());
            if (view != web) return true;
            frame.removeView(view);
            view.destroy();
            web = null;
            phones.end();
            long now = SystemClock.uptimeMillis();
            restarts = now - firstRestart > 60_000 ? 1 : restarts + 1;
            if (restarts == 1) firstRestart = now;
            if (restarts > 3) {
                finish();
            } else {
                main.post(() -> {
                    if (isDestroyed()) return;
                    makeWeb();
                    open(page);
                });
            }
            return true;
        }
    }

    private static WebResourceResponse gone(int status, String why) {
        return new WebResourceResponse("text/plain", "utf-8", status, why, Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    /** The file an address means: a folder means its index.html. */
    private static String name(Uri url) {
        String path = url.getPath();
        String name = path == null || path.isEmpty() ? "" : path.substring(1);
        return name.isEmpty() || name.endsWith("/") ? name + "index.html" : name;
    }

    /** A page that can be opened: the picker's, a game's first page, or a mode that is its own page (leap-street/one/). */
    private boolean known(String name) {
        if (!name.matches("([a-z0-9-]+/){0,2}(index|clone)\\.html")) return false;
        try (java.io.InputStream in = getAssets().open(name)) {
            return true;
        } catch (IOException e) {
            return false;
        }
    }

    private String html(String name) throws IOException {
        try (java.io.InputStream in = getAssets().open(name)) {
            return new String(Files.all(in), StandardCharsets.UTF_8);
        }
    }

    private static boolean wide(String html) {
        return html.contains("data-wide=\"" + WIDE + "\"");
    }

    /**
     * Game Room only: a game that already has its own app on this TV opens there, where the family's progress is. Back
     * out of it leads here again, as this app is right behind it. Without that app, the copy inside this one plays.
     */
    private boolean openInstalled(String name) {
        if (!tv) return false;
        for (String own : BuildConfig.INSTALLED.split(" ")) {
            if (!own.startsWith(name + "=")) continue;
            String id = own.substring(name.length() + 1);
            Intent to = getPackageManager().getLeanbackLaunchIntentForPackage(id);
            if (to == null) to = getPackageManager().getLaunchIntentForPackage(id);
            if (to == null) return false;
            try {
                startActivity(to);
                return true;
            } catch (ActivityNotFoundException | SecurityException e) {
                Log.w(TAG, "Can't open " + id, e);
                return false;
            }
        }
        return false;
    }

    private void open(String name) {
        if (web == null) return;
        phones.end();
        page = name;
        boolean wide = false;
        try {
            wide = tv && wide(html(name));
        } catch (IOException e) {
            Log.w(TAG, "Missing " + name);
        }
        web.getSettings().setUseWideViewPort(wide);
        web.setInitialScale(wide ? getResources().getDisplayMetrics().widthPixels * 100 / WIDE : 0);
        web.loadUrl(ORIGIN + name + (tv ? "?tv#tv" : "?play"));
        awake();
    }

    /** window.thsApp: what a page may ask. These arrive on WebView's own thread. */
    private final class Bridge {
        @JavascriptInterface
        public boolean tv() {
            return tv;
        }

        /** Screen pixels for each pixel of a 1280-wide page. */
        @JavascriptInterface
        public float ratio() {
            return getResources().getDisplayMetrics().widthPixels / (float) WIDE;
        }

        @JavascriptInterface
        public void host(String dir, String code, String secret) {
            main.post(() -> {
                if (dir.equals("/" + page.substring(0, page.length() - "index.html".length()))) phones.host(dir, code, secret);
            });
        }

        @JavascriptInterface
        public String base() {
            return phones.base();
        }

        @JavascriptInterface
        public void send(int phone, String text) {
            phones.send(phone, text);
        }

        @JavascriptInterface
        public void drop(int phone) {
            phones.drop(phone);
        }

        @JavascriptInterface
        public void closePhones() {
            main.post(phones::end);
        }

        @JavascriptInterface
        public void leave() {
            main.post(GameActivity.this::leave);
        }
    }

    @Override
    public void open(int phone) {
        toPage("thsPhones&&thsPhones.open(" + phone + ")");
    }

    @Override
    public void heard(int phone, String text) {
        toPage("thsPhones&&thsPhones.heard(" + phone + "," + JSONObject.quote(text) + ")");
        if (SystemClock.uptimeMillis() - awakeAt > 10_000) main.post(this::awake);
    }

    @Override
    public void gone(int phone) {
        toPage("thsPhones&&thsPhones.gone(" + phone + ")");
    }

    private void toPage(String script) {
        main.post(() -> {
            if (web != null) web.evaluateJavascript("window." + script, null);
        });
    }

    /** Someone is here: hold the screen on, and let it rest once they have been gone a while. */
    private void awake() {
        awakeAt = SystemClock.uptimeMillis();
        main.removeCallbacks(rest);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        main.postDelayed(rest, AWAKE_MS);
    }

    @Override
    public void onUserInteraction() {
        super.onUserInteraction();
        if (SystemClock.uptimeMillis() - awakeAt > 10_000) awake();
    }

    /** Back belongs to the page first (close a card, pause), then leads to the picker, then out of the app. */
    private void back() {
        if (web == null) {
            finish();
            return;
        }
        web.evaluateJavascript("!!(window.thsBack&&window.thsBack())", used -> {
            if (!"true".equals(used)) leave();
        });
    }

    private void leave() {
        if (page.equals(BuildConfig.START)) finish();
        else open(BuildConfig.START);
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        int code = e.getKeyCode();
        // From Android 13 on, Back arrives through the callback above. A game controller's B is Back too.
        if (code == KeyEvent.KEYCODE_BUTTON_B || code == KeyEvent.KEYCODE_BACK && Build.VERSION.SDK_INT < 33) {
            if (e.getAction() == KeyEvent.ACTION_UP && !e.isCanceled()) back();
            return true;
        }
        String key = tv ? pageKey(code) : null; // on a phone or tablet a keyboard goes to the page as it is
        if (key == null) return super.dispatchKeyEvent(e);
        if (e.getRepeatCount() == 0) press(e, key, e.getAction() == KeyEvent.ACTION_DOWN);
        return true;
    }

    /** A game controller's stick or d-pad arrives as axes; treat it as holding the arrow keys. */
    @Override
    public boolean dispatchGenericMotionEvent(MotionEvent e) {
        if (!tv || !e.isFromSource(InputDevice.SOURCE_JOYSTICK)) return super.dispatchGenericMotionEvent(e);
        stick(e, 0, MotionEvent.AXIS_HAT_X, MotionEvent.AXIS_X, "ArrowLeft", "ArrowRight");
        stick(e, 1, MotionEvent.AXIS_HAT_Y, MotionEvent.AXIS_Y, "ArrowUp", "ArrowDown");
        return true;
    }

    private void stick(MotionEvent e, int axis, int hat, int analog, String minus, String plus) {
        float v = e.getAxisValue(hat);
        if (v == 0) v = e.getAxisValue(analog);
        int now = v < -0.4f ? -1 : v > 0.4f ? 1 : 0;
        Integer before = sticks.put(e.getDeviceId() * 2 + axis, now);
        int was = before == null ? 0 : before;
        if (now == was) return;
        if (was != 0) press(e, was < 0 ? minus : plus, false);
        if (now != 0) press(e, now < 0 ? minus : plus, true);
    }

    private void press(InputEvent e, String key, boolean down) {
        // The descriptor stays the same when a remote sleeps and reconnects; the device id doesn't.
        InputDevice device = e.getDevice();
        String remote = device == null ? "id" + e.getDeviceId() : device.getDescriptor();
        Integer known = remotes.get(remote);
        if (known == null) remotes.put(remote, known = remotes.size() + 1);
        int player = known;
        // A press that Bluetooth delivered late can arrive together with its release. Hold it for a tap's length anyway.
        String button = player + key;
        Runnable early = releases.remove(button);
        if (early != null) {
            main.removeCallbacks(early);
            early.run();
        }
        if (down) {
            pressedAt.put(button, SystemClock.uptimeMillis());
            send(player, key, true);
            return;
        }
        Long since = pressedAt.remove(button);
        long left = since == null ? 0 : since + SHORTEST_TAP_MS - SystemClock.uptimeMillis();
        if (left <= 0) {
            send(player, key, false);
            return;
        }
        Runnable release = () -> {
            releases.remove(button);
            send(player, key, false);
        };
        releases.put(button, release);
        main.postDelayed(release, left);
    }

    private void send(int player, String key, boolean down) {
        if (web != null) web.evaluateJavascript("window.thsKey&&thsKey(" + player + ",'" + key + "'," + down + ")", null);
    }

    private static String pageKey(int code) {
        switch (code) {
            case KeyEvent.KEYCODE_DPAD_LEFT: return "ArrowLeft";
            case KeyEvent.KEYCODE_DPAD_RIGHT: return "ArrowRight";
            case KeyEvent.KEYCODE_DPAD_UP: return "ArrowUp";
            case KeyEvent.KEYCODE_DPAD_DOWN: return "ArrowDown";
            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_ENTER:
            case KeyEvent.KEYCODE_NUMPAD_ENTER: return "Enter";
            case KeyEvent.KEYCODE_BUTTON_START:
            case KeyEvent.KEYCODE_BUTTON_SELECT:
            case KeyEvent.KEYCODE_BUTTON_MODE:
            case KeyEvent.KEYCODE_BUTTON_THUMBL:
            case KeyEvent.KEYCODE_BUTTON_THUMBR: return null;
            // Any other controller button is OK: a small controller held sideways has no fixed "A" spot.
            default: return KeyEvent.isGamepadButton(code) ? "Enter" : null;
        }
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (!focus) return;
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController bars = getWindow().getInsetsController();
            if (bars == null) return;
            bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            bars.hide(WindowInsets.Type.systemBars());
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        out.putString("page", page);
    }

    @Override
    protected void onStart() {
        super.onStart();
        phones.start();
        if (wifi != null) wifi.acquire();
        awake();
    }

    @Override
    protected void onStop() {
        if (wifi != null) wifi.release();
        phones.stop();
        main.removeCallbacks(rest);
        super.onStop();
    }

    @Override
    protected void onPause() {
        // The release of a held button won't arrive once another app has the screen.
        for (int player : remotes.values()) for (String key : new String[] {"ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"}) send(player, key, false);
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }

    @Override
    protected void onDestroy() {
        phones.end();
        if (web != null) web.destroy();
        web = null;
        super.onDestroy();
    }
}
