package com.emp.emergencias;
import android.app.*;
import android.content.*;
import android.os.*;
import android.database.sqlite.*;
import io.flic.flic2libandroid.*;
public final class FlicMonitorService extends Service {
 private Flic2Button button;
 private Flic2ButtonListener listener;
 private SQLiteDatabase journal;
 private String owner;
 private long lastTone=0;
 private SosDevicesPlugin.ConnectionVoice voice;
 private void connectionTone(boolean up){if(voice!=null)voice.announce(up?"Pulsador SOS Bluetooth conectado":"Pulsador SOS Bluetooth desconectado. Utilizá otro medio para solicitar ayuda.");if(!SosDevicesPlugin.alertPrefs(this).getBoolean("tones",true))return;long now=android.os.SystemClock.elapsedRealtime();if(lastTone!=0&&now-lastTone<3000)return;lastTone=now;try{android.media.ToneGenerator tone=new android.media.ToneGenerator(android.media.AudioManager.STREAM_NOTIFICATION,65);tone.startTone(up?android.media.ToneGenerator.TONE_PROP_ACK:android.media.ToneGenerator.TONE_PROP_NACK,250);new Handler(Looper.getMainLooper()).postDelayed(tone::release,400);}catch(Exception ignored){}}
 private volatile boolean connected;
 private final Handler reconnectHandler=new Handler(Looper.getMainLooper());
 private boolean stopping=false;
 private final Runnable retryStart=()->{if(!stopping&&button==null)onStartCommand(null,0,0);};
 private int retrySeconds=2;
 private final Runnable reconnect=()->{if(!stopping&&!connected&&button!=null&&owner!=null&&owner.equals(FlicNativeSync.owner(this))){try{button.connect();status("Reconectando pulsador");}catch(Exception ignored){}if(!connected)scheduleReconnect();}};
 private void scheduleReconnect(){if(stopping)return;reconnectHandler.removeCallbacks(reconnect);reconnectHandler.postDelayed(reconnect,retrySeconds*1000L);retrySeconds=Math.min(30,retrySeconds*2);}
 private void syncNow(){if(sync!=null&&!sync.isShutdown())try{sync.execute(()->{try{FlicNativeSync.drain(this,owner,connected);}catch(Exception ignored){}});}catch(java.util.concurrent.RejectedExecutionException ignored){}}
 private long readyDeviceTime=-1,readyWallTime;
 private java.util.concurrent.ScheduledExecutorService sync;
 private static final int ID=36022;
 private void status(String message){
 Intent open=getPackageManager().getLaunchIntentForPackage(getPackageName());
 Notification n=new Notification.Builder(this,"emp_flic_monitor").setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle("EMP — Pulsador Bluetooth").setContentText(message).setOngoing(true).setContentIntent(PendingIntent.getActivity(this,22,open,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT)).build();
 startForeground(ID,n);
 }
 @Override public void onCreate(){super.onCreate();voice=new SosDevicesPlugin.ConnectionVoice(this);getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel("emp_flic_monitor","Supervisión Bluetooth",NotificationManager.IMPORTANCE_LOW));}
 @Override public int onStartCommand(Intent intent,int flags,int id){
 if(button!=null)return START_STICKY;
 reconnectHandler.removeCallbacks(retryStart);status("Iniciando conexión");
 try{
 android.content.SharedPreferences prefs=getSharedPreferences("emp_flic_bindings",0);
 owner=intent==null?FlicNativeSync.owner(this):intent.getStringExtra("owner");
 if(owner==null||!owner.equals(FlicNativeSync.owner(this))||!owner.equals(prefs.getString("owner",""))){stopSelf();return START_NOT_STICKY;}
 android.bluetooth.BluetoothManager bm=getSystemService(android.bluetooth.BluetoothManager.class);if(bm==null||bm.getAdapter()==null||!bm.getAdapter().isEnabled())throw new IllegalStateException("Bluetooth unavailable");
 Flic2Manager m=Flic2Manager.initAndGetInstance(getApplicationContext(),new Handler(Looper.getMainLooper()));
 button=m.getButtonByBdAddr(prefs.getString("address",""));
 if(button==null)throw new IllegalStateException();
 journal=openOrCreateDatabase("emp-flic-events.db",MODE_PRIVATE,null);
 journal.execSQL("CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, owner TEXT NOT NULL, detected_at INTEGER NOT NULL, queued INTEGER NOT NULL)");
 listener=new Flic2ButtonListener(){
 @Override public void onReady(Flic2Button b,long timestamp){readyDeviceTime=timestamp;readyWallTime=System.currentTimeMillis();if(!connected)connectionTone(true);connected=true;retrySeconds=2;reconnectHandler.removeCallbacks(reconnect);status("Conectado");syncNow();}
 @Override public void onDisconnect(Flic2Button b){if(connected)connectionTone(false);connected=false;status("Desconectado — reconectando");syncNow();scheduleReconnect();}
 @Override public void onButtonUpOrDown(Flic2Button b,boolean wasQueued,boolean lastQueued,long timestamp,boolean isUp,boolean isDown){
 if(stopping||!isDown||journal==null||!owner.equals(FlicNativeSync.owner(FlicMonitorService.this))||!owner.equals(prefs.getString("owner","")))return;
 try{String key=owner+":"+b.getBdAddr()+":"+b.getPressCount()+":"+timestamp;
 ContentValues v=new ContentValues();v.put("id",java.util.UUID.nameUUIDFromBytes(key.getBytes(java.nio.charset.StandardCharsets.UTF_8)).toString());v.put("owner",owner);long detected=wasQueued?(readyDeviceTime>=0?Math.min(System.currentTimeMillis(),readyWallTime+timestamp-readyDeviceTime):0):System.currentTimeMillis();v.put("detected_at",Math.max(0,detected));v.put("queued",wasQueued?1:0);
 journal.insertWithOnConflict("events",null,v,SQLiteDatabase.CONFLICT_IGNORE);
 status("Pulsación registrada localmente");syncNow();
 }catch(Exception e){status("Error al registrar pulsación");}
 }
 };
 sync=java.util.concurrent.Executors.newSingleThreadScheduledExecutor();sync.scheduleWithFixedDelay(()->{try{FlicNativeSync.drain(this,owner,connected);}catch(Exception ignored){}},0,5,java.util.concurrent.TimeUnit.SECONDS);
 button.addListener(listener);status("Conectando pulsador");button.connect();if(!connected)scheduleReconnect();
 }catch(Exception e){connected=false;if(sync!=null){sync.shutdownNow();sync=null;}if(button!=null){try{if(listener!=null)button.removeListener(listener);button.disconnectOrAbortPendingConnection();}catch(Exception ignored){}button=null;}if(journal!=null){journal.close();journal=null;}listener=null;reconnectHandler.removeCallbacks(reconnect);status("Bluetooth no disponible — verificá permisos y conexión");if(!stopping&&owner!=null&&owner.equals(FlicNativeSync.owner(this)))reconnectHandler.postDelayed(retryStart,30000);else stopSelf();}
 return START_STICKY;
 }
 @Override public void onDestroy(){if(voice!=null)voice.close();stopping=true;reconnectHandler.removeCallbacksAndMessages(null);connected=false;if(sync!=null)sync.shutdownNow();if(button!=null){try{if(listener!=null)button.removeListener(listener);button.disconnectOrAbortPendingConnection();}catch(Exception ignored){}}if(journal!=null)journal.close();stopForeground(true);super.onDestroy();}
 @Override public IBinder onBind(Intent i){return null;}
}
