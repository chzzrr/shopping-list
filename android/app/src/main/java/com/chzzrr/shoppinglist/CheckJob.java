package com.chzzrr.shoppinglist;

import android.app.job.JobParameters;
import android.app.job.JobService;
import android.content.SharedPreferences;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

/** Background check: asks Firestore for the list and notifies about items this phone hasn't seen. */
public class CheckJob extends JobService {
    static final String PROJECT = "shopping-list-780ab";
    static final String KEY = "AIzaSyC-wlwY4x9sAf7zn5S1vYTZO9mGy9N8qwg";

    @Override
    public boolean onStartJob(JobParameters params) {
        new Thread(() -> {
            try { check(); } catch (Exception ignored) {}
            jobFinished(params, false);
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) { return true; }

    private void check() throws Exception {
        SharedPreferences p = Alerts.prefs(this);
        String list = p.getString("list", "");
        String me = p.getString("name", "");
        if (list.isEmpty() || Alerts.appVisible || !p.getBoolean("on", true)) return;
        URL url = new URL("https://firestore.googleapis.com/v1/projects/" + PROJECT + "/databases/(default)/documents/lists/" + list + "/items?pageSize=300&key=" + KEY);
        HttpURLConnection con = (HttpURLConnection) url.openConnection();
        con.setConnectTimeout(15000); con.setReadTimeout(15000);
        if (con.getResponseCode() != 200) return;
        InputStream in = con.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192]; int n; while ((n = in.read(buf)) > 0) out.write(buf, 0, n); in.close();
        JSONArray docs = new JSONObject(out.toString("UTF-8")).optJSONArray("documents");
        Set<String> now = new HashSet<>();
        boolean primed = p.getBoolean("primed_" + list, false);
        Set<String> seen = p.getStringSet("seen_" + list, new HashSet<>());
        int fresh = 0; String lastTitle = "", lastBody = "", lastId = "";
        for (int i = 0; docs != null && i < docs.length(); i++) {
            JSONObject d = docs.getJSONObject(i);
            String name = d.getString("name"); String id = name.substring(name.lastIndexOf('/') + 1);
            now.add(id);
            if (!primed || seen.contains(id)) continue;
            JSONObject f = d.optJSONObject("fields"); if (f == null) continue;
            String item = str(f, "name"), by = str(f, "by"), qty = str(f, "qty");
            boolean done = f.optJSONObject("done") != null && f.getJSONObject("done").optBoolean("booleanValue");
            if (item.isEmpty() || done || by.equals(me) && !me.isEmpty()) continue;
            fresh++; lastId = id;
            lastTitle = (by.isEmpty() ? "Someone" : by) + " added " + item;
            lastBody = qty.isEmpty() ? "On the shopping list" : "× " + qty;
        }
        Alerts.replaceSeen(this, list, now);
        if (fresh == 1) Alerts.show(this, lastId, lastTitle, lastBody);
        else if (fresh > 1) Alerts.show(this, "batch", fresh + " new items on the shopping list", "Latest: " + lastTitle);
    }

    private static String str(JSONObject f, String k) {
        JSONObject o = f.optJSONObject(k); return o == null ? "" : o.optString("stringValue", "");
    }
}
