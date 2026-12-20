package com.emp.emergencias;

import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.*;
import org.json.*;

/**
 * Each slot is a daily local wall-clock alarm. The receiver reschedules the
 * following day even with no WebView. No patient or drug names on lock screen.
 */
@CapacitorPlugin(name="SocioReminders")
public final class SocioRemindersPlugin extends Plugin {
    private static final String PREFS="emp_daily_1", MED="medicacion", HELLO="emp_saludos";
    private static final String EVENT="com.emp.emergencias.DAILY", DEST="emp_reminder_target";
    private static final int BASE=760000;
    private static final int FLAGS=PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
    private static SharedPreferences prefs(Context c){return c.getSharedPreferences(PREFS,0);}
    private static boolean exact(Context c){
        return Build.VERSION.SDK_INT<31 || c.getSystemService(AlarmManager.class).canScheduleExactAlarms();
    }
    private static boolean channel(Context c,String id){
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        if(Build.VERSION.SDK_INT>=26){
            boolean med=MED.equals(id);
            NotificationChannel ch=new NotificationChannel(id,med?"Recordatorios de medicación":"Saludos de Clara",
                med?NotificationManager.IMPORTANCE_HIGH:NotificationManager.IMPORTANCE_DEFAULT);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
            ch.enableVibration(true);
            nm.createNotificationChannel(ch);
            if(nm.getNotificationChannel(id).getImportance()==NotificationManager.IMPORTANCE_NONE)return false;
        }
        return nm.areNotificationsEnabled();
    }
    private static String key(int code){return "slot:"+code;}
    private static String date(Calendar cal){
        return String.format(Locale.ROOT,"%04d-%02d-%02d",cal.get(Calendar.YEAR),cal.get(Calendar.MONTH)+1,cal.get(Calendar.DAY_OF_MONTH));
    }
    private static PendingIntent alarm(Context c,int code,long due,int flags){
        Intent i=new Intent(c,Receiver.class).setAction(EVENT).putExtra("code",code).putExtra("due",due);
        return PendingIntent.getBroadcast(c,BASE+code,i,flags);
    }
    private static void cancel(Context c,int code){
        PendingIntent pi=alarm(c,code,0,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_NO_CREATE);
        if(pi!=null){c.getSystemService(AlarmManager.class).cancel(pi);pi.cancel();}
        c.getSystemService(NotificationManager.class).cancel(BASE+code);
    }
    private static void arm(Context c,int code,JSONObject slot){
        Calendar when=Calendar.getInstance();
        int minute=code%1440;
        when.set(Calendar.HOUR_OF_DAY,minute/60);when.set(Calendar.MINUTE,minute%60);
        when.set(Calendar.SECOND,0);when.set(Calendar.MILLISECOND,0);
        if(code>=1440&&code<2880){when.add(Calendar.DATE,-1);when.add(Calendar.MINUTE,15);}
        long now=System.currentTimeMillis();
        while(when.getTimeInMillis()<=now || when.getTimeInMillis()<slot.optLong("start",0))when.add(Calendar.DATE,1);
        long due=when.getTimeInMillis();
        PendingIntent pi=alarm(c,code,due,FLAGS);
        AlarmManager am=c.getSystemService(AlarmManager.class);
        if(exact(c))am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,due,pi);
        else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,due,pi);
        if(alarm(c,code,0,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_NO_CREATE)==null)
            throw new IllegalStateException("Alarma no registrada");
    }
    private static synchronized JSObject replace(Context c,JSONArray rows) throws Exception {
        SharedPreferences saved=prefs(c);
        Map<Integer,JSONObject> plan=new LinkedHashMap<>();
        for(int i=0;i<rows.length();i++){
            JSONObject row=rows.getJSONObject(i);
            int minute=row.getInt("minute");
            if(minute<0||minute>=1440)throw new JSONException("Horario inválido");
            if(row.optBoolean("greeting"))plan.put(minute+2880,row);
            else {
                plan.put(minute,row);
                JSONObject follow=new JSONObject(row.toString());
                follow.put("start",row.optLong("start",0)+900000L);
                plan.put(1440+minute,follow);
            }
        }
        SharedPreferences.Editor editor=saved.edit().clear();
        for(String k:saved.getAll().keySet())if(k.startsWith("slot:")){
            int code=Integer.parseInt(k.substring(5));
            if(!plan.containsKey(code))cancel(c,code);
        }
        for(Map.Entry<Integer,JSONObject> e:plan.entrySet())editor.putString(key(e.getKey()),e.getValue().toString());
        if(!editor.commit())throw new IllegalStateException("No se guardaron los horarios");
        boolean enabled=channel(c,MED),hello=channel(c,HELLO);
        int scheduled=0,greetings=0,followups=0;
        for(Map.Entry<Integer,JSONObject> e:plan.entrySet()){
            int code=e.getKey();
            try{
                arm(c,code,e.getValue());
                if(code>=2880){if(hello)greetings++;}
                else if(enabled){
                    if(code<1440)scheduled++;else followups++;
                    if(date(Calendar.getInstance()).equals(e.getValue().optString("done")))
                        c.getSystemService(NotificationManager.class).cancel(BASE+code);
                }
            }catch(RuntimeException ignored){/* A partial plan must not report success. */}
        }
        JSObject result=new JSObject();
        result.put("enabled",enabled);result.put("exact",exact(c));result.put("scheduled",scheduled);
        result.put("followups",followups);result.put("greetings",greetings);
        result.put("expected",plan.size());return result;
    }
    @PluginMethod public void sync(PluginCall call){
        try{call.resolve(replace(getContext(),call.getArray("slots")));}
        catch(Exception ex){call.reject("No se pudieron verificar las alarmas en Android.");}
    }
    @PluginMethod public void settings(PluginCall call){
        try{
            Context c=getContext();
            Intent i;
            if(Build.VERSION.SDK_INT>=31 && channel(c,MED) && !exact(c))
                i=new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,Uri.parse("package:"+c.getPackageName()));
            else if(Build.VERSION.SDK_INT>=26 && c.getSystemService(NotificationManager.class).areNotificationsEnabled())
                i=new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,c.getPackageName()).putExtra(Settings.EXTRA_CHANNEL_ID,MED);
            else i=new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+c.getPackageName()));
            getActivity().startActivity(i);call.resolve();
        }catch(Exception ex){call.reject("Abrí los ajustes de notificaciones de EMP.");}
    }
    @PluginMethod public void consume(PluginCall call){
        getActivity().runOnUiThread(()->{
            Intent i=getActivity().getIntent();
            String target=i==null?null:i.getStringExtra(DEST);
            if(i!=null)i.removeExtra(DEST);
            JSObject result=new JSObject();result.put("target",target==null?"":target);call.resolve(result);
        });
    }
    public static final class Receiver extends BroadcastReceiver {
        @Override public void onReceive(Context c,Intent i){
            synchronized(SocioRemindersPlugin.class){
                SharedPreferences saved=prefs(c);
                boolean fired=EVENT.equals(i.getAction());
                for(String k:saved.getAll().keySet()){
                    if(!k.startsWith("slot:"))continue;
                    int code=Integer.parseInt(k.substring(5));
                    if(fired && i.getIntExtra("code",-1)!=code)continue;
                    try{
                        JSONObject row=new JSONObject(saved.getString(k,"{}"));
                        arm(c,code,row);
                        if(fired)post(c,code,i.getLongExtra("due",0),row);
                    }catch(Exception ignored){/* Next foreground sync verifies each slot. */}
                }
            }
        }
        private void post(Context c,int code,long due,JSONObject row){
            boolean greeting=code>=2880,follow=code>=1440&&!greeting;
            long age=System.currentTimeMillis()-due;
            if(due<row.optLong("start",0)||age<0||age>(follow?2700000L:900000L))return;
            Calendar local=Calendar.getInstance();
            local.setTimeInMillis(due-(follow?900000:0));
            if(!greeting&&date(local).equals(row.optString("done")))return;
            String channelId=greeting?HELLO:MED;
            if(!channel(c,channelId))return;
            String time=String.format(Locale.ROOT,"%02d:%02d",(code%1440)/60,code%60);
            String title=greeting?"Clara · Compañía 360":follow?"Toma sin confirmar":"Recordatorio de medicación";
            String text=greeting?"Hola, ¿cómo estás hoy? Tocá para conversar.":"Revisá el horario de las "+time+". Confirmá solo si ya realizaste la toma.";
            Intent open=new Intent(c,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP)
                .putExtra(DEST,greeting?"compania360":"med");
            Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(c,channelId):new Notification.Builder(c);
            Notification n=b.setSmallIcon(greeting?android.R.drawable.ic_dialog_info:android.R.drawable.ic_lock_idle_alarm)
                .setVisibility(Notification.VISIBILITY_PRIVATE).setContentTitle(title).setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text)).setAutoCancel(true)
                .setContentIntent(PendingIntent.getActivity(c,BASE+code,open,FLAGS)).build();
            c.getSystemService(NotificationManager.class).notify(BASE+code,n);
        }
    }
}
