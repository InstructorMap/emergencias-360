package com.emp.emergencias;

import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.hardware.*;
import android.os.*;
import com.getcapacitor.JSObject;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.Calendar;
import com.getcapacitor.JSArray;

/** Opt-in sensor session; separate channel/service, no GPS, no network. */
public class Vida360StepService extends Service implements SensorEventListener {
    private static final String CHANNEL="vida360_steps";
    private static final int NOTIFICATION=-360200;
    private static volatile String runningOwner;
    private SensorManager manager;
    private String owner, lastDate;
    private long lastRaw=-1;
    private static String date(){return new SimpleDateFormat("yyyy-MM-dd",Locale.US).format(new Date());}
    private static SharedPreferences prefs(Context c,String owner){return c.getSharedPreferences("vida360_steps_"+owner,Context.MODE_PRIVATE);}
    public static synchronized JSObject snapshot(Context c,String owner){
        SharedPreferences p=prefs(c,owner);String day=date();
        JSObject out=new JSObject();out.put("date",day);out.put("running",owner.equals(runningOwner));
        out.put("hasData",day.equals(p.getString("date","")));out.put("steps",day.equals(p.getString("date",""))?p.getLong("steps",0):0L);
        out.put("observedAt",p.getLong("observedAt",0));
        JSArray history=new JSArray(); Calendar calendar=Calendar.getInstance();
        SimpleDateFormat format=new SimpleDateFormat("yyyy-MM-dd",Locale.US);
        for(int i=0;i<31;i++){
            String d=format.format(calendar.getTime());
            long seen=p.getLong("seen:"+d,0);
            if(seen>0){JSObject item=new JSObject();item.put("date",d);item.put("steps",p.getLong("steps:"+d,0));item.put("observedAt",seen);history.put(item);}
            calendar.add(Calendar.DAY_OF_YEAR,-1);
        }
        out.put("history",history);return out;
    }
    public static synchronized void clear(Context c,String owner){if(owner.equals(runningOwner))runningOwner=null;prefs(c,owner).edit().clear().apply();}
    @Override public IBinder onBind(Intent intent){return null;}
    @Override public int onStartCommand(Intent intent,int flags,int startId){
        if(intent==null){stopSelf();return START_NOT_STICKY;}
        if("STOP".equals(intent.getAction())){stopSelf();return START_NOT_STICKY;}
        String next=intent.getStringExtra("owner");
        if(next==null||!next.matches("[a-fA-F0-9-]{36}")){stopSelf();return START_NOT_STICKY;}
        if(next.equals(owner)&&next.equals(runningOwner))return START_NOT_STICKY;
        if(manager!=null)manager.unregisterListener(this);
        owner=next;lastDate=null;lastRaw=-1;
        try{
            NotificationManager nm=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);
            if(Build.VERSION.SDK_INT>=26)nm.createNotificationChannel(new NotificationChannel(CHANNEL,"Vida 360 · Contador de pasos",NotificationManager.IMPORTANCE_LOW));
            Intent stop=new Intent(this,Vida360StepService.class).setAction("STOP");
            PendingIntent stopIntent=PendingIntent.getService(this,360200,stop,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
            Intent open=getPackageManager().getLaunchIntentForPackage(getPackageName());
            Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,CHANNEL):new Notification.Builder(this);
            b.setSmallIcon(android.R.drawable.ic_menu_compass).setContentTitle("EMP · Vida 360").setContentText("Registro de pasos activo").setOngoing(true).setVisibility(Notification.VISIBILITY_PRIVATE).addAction(android.R.drawable.ic_menu_close_clear_cancel,"Detener",stopIntent);
            if(open!=null)b.setContentIntent(PendingIntent.getActivity(this,360201,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE));
            if(Build.VERSION.SDK_INT>=34)startForeground(NOTIFICATION,b.build(),ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH);else startForeground(NOTIFICATION,b.build());
            manager=(SensorManager)getSystemService(SENSOR_SERVICE);
            Sensor sensor=manager==null?null:manager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
            if(sensor==null||!manager.registerListener(this,sensor,SensorManager.SENSOR_DELAY_NORMAL)){stopSelf();return START_NOT_STICKY;}
            runningOwner=owner;
        }catch(Exception e){stopSelf();}
        return START_NOT_STICKY;
    }
    @Override public void onSensorChanged(SensorEvent event){
        if(owner==null||event.sensor.getType()!=Sensor.TYPE_STEP_COUNTER||event.values.length==0)return;
        long raw=(long)event.values[0];if(raw<0)return;
        String today=date();
        synchronized(Vida360StepService.class){
            if(!owner.equals(runningOwner))return;
            SharedPreferences p=prefs(this,owner);
            long total=today.equals(p.getString("date",""))?p.getLong("steps",0):0;
            // Baseline on start, reboot/reset, and calendar rollover; never attribute unknown steps.
            if(today.equals(lastDate)&&lastRaw>=0&&raw>=lastRaw)total+=raw-lastRaw;
            boolean newDay=!today.equals(lastDate);lastRaw=raw;lastDate=today;
            long seen=System.currentTimeMillis();
            SharedPreferences.Editor edit=p.edit().putString("date",today).putLong("steps",total).putLong("observedAt",seen).putLong("steps:"+today,total).putLong("seen:"+today,seen);
            Calendar min=Calendar.getInstance();min.add(Calendar.DAY_OF_YEAR,-31);
            String cutoff=new SimpleDateFormat("yyyy-MM-dd",Locale.US).format(min.getTime());
            if(newDay)for(String k:p.getAll().keySet())if((k.startsWith("seen:")||k.startsWith("steps:"))&&k.substring(k.indexOf(':')+1).compareTo(cutoff)<0)edit.remove(k);
            edit.apply();
        }
    }
    @Override public void onAccuracyChanged(Sensor sensor,int accuracy){}
    @Override public void onDestroy(){
        if(manager!=null)manager.unregisterListener(this);
        if(owner!=null&&owner.equals(runningOwner))runningOwner=null;
        owner=null;stopForeground(true);super.onDestroy();
    }
}
