package com.chzzrr.shoppinglist;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import java.util.HashSet;
import java.util.Set;

/** Stores which list this phone follows and shows "X added Y" notifications. */
final class Alerts {
    static final String CHANNEL = "items";
    static final int JOB_ID = 42;
    static volatile boolean appVisible = false;

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("alerts", Context.MODE_PRIVATE); }

    static void channel(Context c) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "New items", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("When someone adds something to the shopping list");
            c.getSystemService(NotificationManager.class).createNotificationChannel(ch);
        }
    }

    static boolean allowed(Context c) {
        if (!prefs(c).getBoolean("on", true)) return false;
        return Build.VERSION.SDK_INT < 33 || c.checkSelfPermission("android.permission.POST_NOTIFICATIONS") == PackageManager.PERMISSION_GRANTED;
    }

    /** Remembers item ids so the background check doesn't repeat them. Returns true if the id was new. */
    static synchronized boolean markSeen(Context c, String list, String id) {
        SharedPreferences p = prefs(c);
        Set<String> seen = new HashSet<>(p.getStringSet("seen_" + list, new HashSet<>()));
        boolean added = seen.add(id);
        if (added) p.edit().putStringSet("seen_" + list, seen).apply();
        return added;
    }

    static synchronized void replaceSeen(Context c, String list, Set<String> ids) {
        prefs(c).edit().putStringSet("seen_" + list, new HashSet<>(ids)).putBoolean("primed_" + list, true).apply();
    }

    static void show(Context c, String id, String title, String body) {
        if (!allowed(c)) return;
        channel(c);
        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        android.app.Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new android.app.Notification.Builder(c, CHANNEL) : new android.app.Notification.Builder(c);
        b.setSmallIcon(R.drawable.ic_stat_cart).setColor(0xFFD8392B).setContentTitle(title).setContentText(body)
         .setContentIntent(pi).setAutoCancel(true);
        c.getSystemService(NotificationManager.class).notify(id.hashCode(), b.build());
    }

    /** Checks the list about every 15 minutes (Android's minimum) while the app is closed. */
    static void schedule(Context c) {
        JobScheduler js = c.getSystemService(JobScheduler.class);
        JobInfo job = new JobInfo.Builder(JOB_ID, new ComponentName(c, CheckJob.class))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
            .setPeriodic(15 * 60 * 1000L)
            .setPersisted(true)
            .build();
        js.schedule(job);
    }
}
