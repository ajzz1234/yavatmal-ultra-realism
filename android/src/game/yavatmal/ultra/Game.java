// The Android app: the whole game lies inside it, and Android's own web engine draws it. Every file comes out of the app, so it plays without a connection; only Survival with other people
// uses the internet. The page sees this class as window.YtlApp.
package game.yavatmal.ultra;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.ApplicationExitInfo;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.res.AssetManager;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.DisplayCutout;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

public final class Game extends Activity {
  private static final String HOST = "appassets.androidplatform.net", ENGINE = "com.google.android.webview";      // (a name Google keeps for exactly this: it never leads to the internet)
  private static final int OLDEST = 100;      // the first version of the web engine that has all the game needs
  private static final Map<String, String> KIND = new HashMap<>();
  static {
    String[] k = { "html", "text/html", "js", "text/javascript", "mjs", "text/javascript", "css", "text/css", "json", "application/json", "txt", "text/plain", "md", "text/plain", "svg", "image/svg+xml", "webp", "image/webp", "png", "image/png",
      "jpg", "image/jpeg", "woff2", "font/woff2", "mp3", "audio/mpeg", "ogg", "audio/ogg", "wav", "audio/wav", "glb", "model/gltf-binary", "wasm", "application/wasm" };
    for (int i = 0; i < k.length; i += 2) KIND.put(k[i], k[i + 1]);
  }

  private FrameLayout root;
  private WebView web;
  private long backAt;
  private int fell;
  private static volatile String gone = "";      // why the game was closed while this app went on running
  private volatile String edges = "0,0,0,0";

  @Override protected void onCreate(Bundle saved) {
    super.onCreate(saved);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    setVolumeControlStream(AudioManager.STREAM_MUSIC);
    root = new FrameLayout(this);
    root.setBackgroundColor(Color.rgb(15, 13, 12));
    setContentView(root);
    root.setOnApplyWindowInsetsListener((v, in) -> {      // the camera hole and the round corners: the page keeps its buttons away from them
      if (Build.VERSION.SDK_INT >= 28) {
        DisplayCutout c = in.getDisplayCutout();
        float d = getResources().getDisplayMetrics().density;
        edges = c == null ? "0,0,0,0" : String.format(Locale.ROOT, "%.1f,%.1f,%.1f,%.1f", c.getSafeInsetLeft() / d, c.getSafeInsetTop() / d, c.getSafeInsetRight() / d, c.getSafeInsetBottom() / d);
      }
      return in;
    });
    wide();
    begin();
  }

  private String memory() {
    ActivityManager.MemoryInfo m = new ActivityManager.MemoryInfo();
    ((ActivityManager) getSystemService(ACTIVITY_SERVICE)).getMemoryInfo(m);
    return (m.availMem >> 20) + " MB free of " + (m.totalMem >> 20);
  }

  // what the system itself noted when it ended the app (Android 11 and later); nothing after an ordinary goodbye
  private String before() {
    if (Build.VERSION.SDK_INT < 30) return "";
    try {
      for (ApplicationExitInfo e : ((ActivityManager) getSystemService(ACTIVITY_SERVICE)).getHistoricalProcessExitReasons(getPackageName(), 0, 1)) {
        int r = e.getReason();
        String s = r == ApplicationExitInfo.REASON_LOW_MEMORY ? "too little memory" : r == ApplicationExitInfo.REASON_CRASH || r == ApplicationExitInfo.REASON_CRASH_NATIVE ? "the app broke down" : r == ApplicationExitInfo.REASON_ANR ? "the app did not answer" : r == ApplicationExitInfo.REASON_SIGNALED ? "ended by the system" : r == ApplicationExitInfo.REASON_EXCESSIVE_RESOURCE_USAGE ? "used too much" : "";
        return s.isEmpty() ? "" : s + ", it held " + (e.getPss() >> 10) + " MB";
      }
    } catch (RuntimeException e) { return ""; }
    return "";
  }

  private void begin() {
    int v = engine();
    if (v == 0) { sorry("This phone has no web engine. Install \"Android System WebView\" and start the game again."); return; }
    if (v > 0 && v < OLDEST) { sorry("The web engine of this phone is too old for the game (version " + v + "). Update \"Android System WebView\" and start the game again."); return; }
    try { open(); } catch (RuntimeException e) { sorry("The web engine of this phone did not start. Update \"Android System WebView\" and try again."); }
  }

  // the version of the web engine; 0: there is none, -1: the phone does not say
  private int engine() {
    if (Build.VERSION.SDK_INT < 26) return -1;
    PackageInfo p = WebView.getCurrentWebViewPackage();
    if (p == null) return 0;
    try { return Integer.parseInt(p.versionName.split("\\.")[0]); } catch (RuntimeException e) { return -1; }
  }

  private void open() {
    web = new WebView(this);
    web.setBackgroundColor(Color.rgb(15, 13, 12));
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    web.setHapticFeedbackEnabled(false);
    web.setOnLongClickListener(v -> true);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setTextZoom(100);
    s.setSupportZoom(false);
    s.setUseWideViewPort(true);
    web.addJavascriptInterface(new Shell(), "YtlApp");
    web.setWebChromeClient(new WebChromeClient() {
      @Override public Bitmap getDefaultVideoPoster() { return Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888); }
    });
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) { return HOST.equals(q.getUrl().getHost()) ? file(q.getUrl().getPath()) : null; }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
        if (HOST.equals(q.getUrl().getHost())) return false;
        visit(q.getUrl());
        return true;
      }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail why) {      // the phone took the memory back: start again instead of closing (the page then chooses lighter pictures by itself)
        if (v != web) return true;
        gone = (why.didCrash() ? "the web engine broke down" : "the phone took the memory back") + ", " + memory();
        root.removeView(web);
        web.destroy();
        web = null;
        if (++fell < 4) begin(); else sorry("The phone has too little free memory for the game at the moment. Close other apps and start it again.");
        return true;
      }
    });
    root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    web.loadUrl("https://" + HOST + "/aaa/index.html");
    web.requestFocus();
  }

  // a file of the game
  private WebResourceResponse file(String path) {
    Map<String, String> h = new HashMap<>();
    h.put("Access-Control-Allow-Origin", "*");
    String p = path == null || path.equals("/") ? "aaa/index.html" : path.substring(1);
    if (p.endsWith("/")) p += "index.html";
    String end = p.substring(p.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT), kind = KIND.get(end);
    if (kind == null) kind = "application/octet-stream";
    boolean words = kind.startsWith("text/") || kind.endsWith("json") || kind.endsWith("xml");
    try {
      InputStream in = (p.startsWith(FINE) ? fine() : getAssets()).open(p);
      h.put("Cache-Control", words ? "no-cache" : "max-age=31536000");
      return new WebResourceResponse(kind, words ? "utf-8" : null, 200, "OK", h, in);
    } catch (IOException e) {
      return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h, new ByteArrayInputStream(new byte[0]));
    }
  }

  // the big set of pictures: a second app with the same signature that carries nothing but files. Without it the game has its ordinary pictures
  private static final String FINE = "aaa/assets/hd/", FINE_APP = "game.yavatmal.ultra.hd";
  private AssetManager fine;
  private synchronized AssetManager fine() throws IOException {
    if (fine == null) try {
      if (getPackageManager().checkSignatures(getPackageName(), FINE_APP) != PackageManager.SIGNATURE_MATCH) throw new IOException("not there");
      fine = createPackageContext(FINE_APP, 0).getAssets();
    } catch (PackageManager.NameNotFoundException | RuntimeException e) { throw new IOException(e); }
    return fine;
  }

  private void visit(Uri u) {
    if (!"https".equals(u.getScheme())) return;
    try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException e) { Toast.makeText(this, u.toString(), Toast.LENGTH_LONG).show(); }
  }

  // what the page may ask of the phone
  private final class Shell {
    @JavascriptInterface public String edges() { return edges; }

    // why the game was closed the last time, for the line in the settings
    @JavascriptInterface public String past() { return gone.isEmpty() ? before() : gone; }

    // while the phone itself steers or aims, turning it must not turn the picture
    @JavascriptInterface public void steady(boolean on) {
      runOnUiThread(() -> setRequestedOrientation(on ? ActivityInfo.SCREEN_ORIENTATION_LOCKED : ActivityInfo.SCREEN_ORIENTATION_FULL_SENSOR));
    }

    @JavascriptInterface public void share(String text) {
      runOnUiThread(() -> startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null)));
    }

    // a picture of the photo mode, into Pictures/Yavatmal
    @JavascriptInterface public boolean save(String name, String data) {
      String n = name.replaceAll("[^A-Za-z0-9._-]", "");
      byte[] b = Base64.decode(data, Base64.DEFAULT);
      try {
        if (Build.VERSION.SDK_INT >= 29) {
          ContentValues c = new ContentValues();
          c.put(MediaStore.Images.Media.DISPLAY_NAME, n);
          c.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
          c.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Yavatmal");
          Uri u = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, c);
          if (u == null) return false;
          try (OutputStream o = getContentResolver().openOutputStream(u)) { if (o == null) return false; o.write(b); }
        } else {
          File d = getExternalFilesDir(Environment.DIRECTORY_PICTURES);
          if (d == null) return false;
          try (OutputStream o = new FileOutputStream(new File(d, n))) { o.write(b); }
        }
        return true;
      } catch (IOException | RuntimeException e) { return false; }
    }
  }

  // the game fills the whole screen
  private void wide() {
    if (Build.VERSION.SDK_INT >= 30) {
      getWindow().setDecorFitsSystemWindows(false);
      WindowInsetsController c = getWindow().getDecorView().getWindowInsetsController();
      if (c != null) { c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); c.hide(WindowInsets.Type.systemBars()); }
    } else old();
  }
  @SuppressWarnings("deprecation") private void old() {
    getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
  }

  private void sorry(String text) {
    LinearLayout l = new LinearLayout(this);
    l.setOrientation(LinearLayout.VERTICAL);
    l.setGravity(Gravity.CENTER);
    int m = Math.round(28 * getResources().getDisplayMetrics().density);
    l.setPadding(m, m, m, m);
    TextView t = new TextView(this);
    t.setText(text);
    t.setTextSize(18);
    t.setTextColor(Color.rgb(246, 240, 228));
    t.setGravity(Gravity.CENTER);
    l.addView(t);
    Button b = new Button(this);
    b.setText("Open the Play Store");
    b.setOnClickListener(v -> visit(Uri.parse("https://play.google.com/store/apps/details?id=" + ENGINE)));
    LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    p.topMargin = m;
    l.addView(b, p);
    root.removeAllViews();
    root.addView(l, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
  }

  // back: the page closes what is open or shows its menu; on the title a second press leaves
  @Override public boolean onKeyDown(int code, KeyEvent e) {
    if (code != KeyEvent.KEYCODE_BACK) return super.onKeyDown(code, e);
    if (e.getRepeatCount() > 0) return true;
    if (web == null) { finish(); return true; }
    web.evaluateJavascript("window.__back ? window.__back() : 'no'", a -> { if (!"\"yes\"".equals(a)) leave(); });
    return true;
  }
  private void leave() {
    long now = System.currentTimeMillis();
    if (now - backAt < 2500) { finish(); return; }
    backAt = now;
    Toast.makeText(this, "Press back again to leave", Toast.LENGTH_SHORT).show();
  }

  @Override public void onWindowFocusChanged(boolean has) { super.onWindowFocusChanged(has); if (has) wide(); }
  @Override public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); wide(); }
  @Override protected void onPause() { if (web != null) web.onPause(); super.onPause(); }
  @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); wide(); }
  @Override protected void onDestroy() { if (web != null) { root.removeView(web); web.destroy(); web = null; } super.onDestroy(); }
}
