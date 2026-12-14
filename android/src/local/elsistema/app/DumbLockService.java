package local.elsistema.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.provider.Settings;
import android.view.Gravity;
import android.view.WindowManager;
import android.widget.LinearLayout;
import android.widget.TextView;

public class DumbLockService extends Service {

    public static final String ACTION_START = "local.elsistema.app.DUMBLOCK_START";
    public static final String ACTION_STOP = "local.elsistema.app.DUMBLOCK_STOP";
    public static final String EXTRA_UNTIL = "untilMs";
    public static final String EXTRA_TITLE = "title";
    public static final String EXTRA_TASKS = "tasks";

    private static final String CHANNEL_ID = "dumblock_channel";
    private static final int NOTIF_ID = 4783;

    private WindowManager wm;
    private LinearLayout overlayView;
    private TextView timerView;
    private TextView titleView;
    private TextView tasksView;
    private long untilMs;
    private final Handler handler = new Handler(Looper.getMainLooper());

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            long left = untilMs - System.currentTimeMillis();
            if (left <= 0) {
                stopSelf();
                return;
            }
            if (timerView != null) {
                long totalSec = left / 1000L;
                long min = totalSec / 60L;
                long sec = totalSec % 60L;
                timerView.setText(String.format("%02d:%02d", min, sec));
            }
            handler.postDelayed(this, 1000L);
        }
    };

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            stopSelf();
            return START_NOT_STICKY;
        }

        if (intent != null) {
            untilMs = intent.getLongExtra(EXTRA_UNTIL, 0L);
            String title = intent.getStringExtra(EXTRA_TITLE);
            String tasks = intent.getStringExtra(EXTRA_TASKS);
            if (untilMs <= System.currentTimeMillis()) {
                stopSelf();
                return START_NOT_STICKY;
            }
            startAsForeground();
            showOverlay(title, tasks);
            handler.removeCallbacks(tick);
            handler.post(tick);
        }
        return START_STICKY;
    }

    private void startAsForeground() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && nm != null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL_ID, "DumbLock Penalización", NotificationManager.IMPORTANCE_LOW);
            nm.createNotificationChannel(ch);
        }
        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? new Notification.Builder(this, CHANNEL_ID)
                : new Notification.Builder(this);
        Notification notif = builder
                .setContentTitle("El Sistema · DumbLock activo")
                .setContentText("Completa tus ejercicios de penalización.")
                .setSmallIcon(android.R.drawable.ic_lock_lock)
                .setOngoing(true)
                .build();
        startForeground(NOTIF_ID, notif);
    }

    private void showOverlay(String title, String tasks) {
        if (!Settings.canDrawOverlays(this)) return;
        if (wm == null) wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        if (overlayView == null && wm != null) {
            overlayView = new LinearLayout(this);
            overlayView.setOrientation(LinearLayout.VERTICAL);
            overlayView.setGravity(Gravity.CENTER);
            overlayView.setBackgroundColor(Color.parseColor("#F507060D"));
            overlayView.setPadding(64, 64, 64, 64);

            titleView = new TextView(this);
            titleView.setTextColor(Color.parseColor("#FCA5A5"));
            titleView.setTextSize(18f);
            titleView.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
            titleView.setGravity(Gravity.CENTER);

            timerView = new TextView(this);
            timerView.setTextColor(Color.parseColor("#F3E8FF"));
            timerView.setTextSize(46f);
            timerView.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
            timerView.setGravity(Gravity.CENTER);
            timerView.setPadding(0, 28, 0, 28);

            tasksView = new TextView(this);
            tasksView.setTextColor(Color.parseColor("#D8B4FE"));
            tasksView.setTextSize(15f);
            tasksView.setTypeface(Typeface.MONOSPACE);
            tasksView.setGravity(Gravity.CENTER);

            TextView hint = new TextView(this);
            hint.setText("EL SISTEMA · BLOQUEO ACTIVO\nRealiza tus ejercicios mientras termina el castigo.");
            hint.setTextColor(Color.parseColor("#94A3B8"));
            hint.setTextSize(12f);
            hint.setGravity(Gravity.CENTER);
            hint.setPadding(0, 32, 0, 0);

            overlayView.addView(titleView);
            overlayView.addView(timerView);
            overlayView.addView(tasksView);
            overlayView.addView(hint);

            int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                    ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                    : WindowManager.LayoutParams.TYPE_PHONE;
            WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
                    WindowManager.LayoutParams.MATCH_PARENT,
                    WindowManager.LayoutParams.MATCH_PARENT,
                    type,
                    WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON,
                    PixelFormat.TRANSLUCENT
            );
            wm.addView(overlayView, lp);
        }
        if (titleView != null) titleView.setText(title != null ? title : "PENALIZACIÓN DUMBLOCK");
        if (tasksView != null) tasksView.setText(tasks != null ? tasks : "");
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacks(tick);
        if (wm != null && overlayView != null) {
            try {
                wm.removeView(overlayView);
            } catch (Exception ignored) {
            }
            overlayView = null;
        }
        super.onDestroy();
    }
}
