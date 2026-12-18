package com.chzzrr.shoppinglist;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Shows the shared shopping list web app full-screen. */
public class MainActivity extends Activity {
    static final String HOME = "https://chzzrr.github.io/shopping-list/";
    private WebView web;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#d8392b"));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        web.addJavascriptInterface(new Bridge(), "AndroidApp");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (u.toString().startsWith(HOME)) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) {}
                return true;
            }
        });
        setContentView(web);
        Alerts.channel(this);
        Alerts.schedule(this);
        if (Build.VERSION.SDK_INT >= 33 && !Alerts.prefs(this).getBoolean("asked", false)) {
            Alerts.prefs(this).edit().putBoolean("asked", true).apply();
            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 7);
        }
        if (saved != null) web.restoreState(saved);
        else web.loadUrl(urlFrom(getIntent()));
    }

    private String urlFrom(Intent i) {
        Uri d = i == null ? null : i.getData();
        return d != null && d.toString().startsWith(HOME) ? d.toString() : HOME;
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        if (i.getData() != null) web.loadUrl(urlFrom(i));
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onResume() { super.onResume(); Alerts.appVisible = true; }

    @Override
    protected void onPause() { super.onPause(); Alerts.appVisible = false; }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack(); else super.onBackPressed();
    }

    /** Lets the web page open Android's share sheet. */
    class Bridge {
        @JavascriptInterface
        public void share(String text) {
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("text/plain");
            send.putExtra(Intent.EXTRA_TEXT, text);
            runOnUiThread(() -> startActivity(Intent.createChooser(send, "Share list")));
        }

        /** The page tells us which list and name this phone uses, for the background check. */
        @JavascriptInterface
        public void setList(String list, String name, boolean on) {
            Alerts.prefs(MainActivity.this).edit().putString("list", list).putString("name", name).putBoolean("on", on).apply();
        }

        @JavascriptInterface
        public void setAlerts(boolean on) {
            Alerts.prefs(MainActivity.this).edit().putBoolean("on", on).apply();
        }

        @JavascriptInterface
        public void markSeen(String list, String ids) {
            java.util.Set<String> s = new java.util.HashSet<>();
            for (String id : ids.split(",")) if (!id.isEmpty()) s.add(id);
            Alerts.replaceSeen(MainActivity.this, list, s);
        }

        /** Live alert from the open app; shown only when the app isn't on screen. */
        @JavascriptInterface
        public void notify(String id, String title, String body) {
            if (!Alerts.appVisible) Alerts.show(MainActivity.this, id, title, body);
        }

        @JavascriptInterface
        public void requestNotifications() {
            if (Build.VERSION.SDK_INT >= 33) runOnUiThread(() -> requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 7));
        }
    }
}
