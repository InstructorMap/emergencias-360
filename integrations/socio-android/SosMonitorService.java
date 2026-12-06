package com.emp.emergencias;
import android.app.*;
import android.content.*;
import android.os.*;
import java.io.*;
import java.net.*;
import java.util.*;
import javax.crypto.*;
import javax.crypto.spec.*;
public class SosMonitorService extends Service {
 static final String CHANNEL="emp_sos_monitor"; static final int NOTIFICATION=36021;
 private final java.util.concurrent.ExecutorService worker=java.util.concurrent.Executors.newSingleThreadExecutor();
 private long lastTone=0;
 private SosDevicesPlugin.ConnectionVoice voice;
 private void connectionTone(boolean up){if(voice!=null)voice.announce(up?"Pulsador SOS WiFi conectado":"Pulsador SOS WiFi desconectado. Utilizá otro medio para solicitar ayuda.");if(!SosDevicesPlugin.alertPrefs(this).getBoolean("tones",true))return;long now=android.os.SystemClock.elapsedRealtime();if(lastTone!=0&&now-lastTone<3000)return;lastTone=now;try{android.media.ToneGenerator tone=new android.media.ToneGenerator(android.media.AudioManager.STREAM_NOTIFICATION,65);tone.startTone(up?android.media.ToneGenerator.TONE_PROP_ACK:android.media.ToneGenerator.TONE_PROP_NACK,250);new Handler(Looper.getMainLooper()).postDelayed(tone::release,400);}catch(Exception ignored){}}
 private volatile boolean connected; private java.util.concurrent.ScheduledExecutorService sync; private volatile boolean running; private volatile Socket socket; private volatile java.util.concurrent.ScheduledExecutorService heartbeat;
 private volatile String state="Detenido";
 private void syncNow(String owner){if(sync!=null&&!sync.isShutdown())try{sync.execute(()->{try{SosNativeSync.drain(this,owner,connected);}catch(Exception e){android.util.Log.w("EMP_WIFI","Sincronización pendiente: "+e.getClass().getSimpleName());}});}catch(java.util.concurrent.RejectedExecutionException ignored){}}
 private void notifyState(String message){state=message;NotificationManager nm=getSystemService(NotificationManager.class);nm.notify(NOTIFICATION,notification(message));}
 private Notification notification(String message){Intent open=getPackageManager().getLaunchIntentForPackage(getPackageName());PendingIntent pi=PendingIntent.getActivity(this,0,open,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);return new Notification.Builder(this,CHANNEL).setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle("EMP — Pulsador WiFi").setContentText(message).setContentIntent(pi).setOngoing(true).build();}
 @Override public void onCreate(){super.onCreate();voice=new SosDevicesPlugin.ConnectionVoice(this);getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(CHANNEL,"Supervisión del pulsador",NotificationManager.IMPORTANCE_LOW));}
 @Override public int onStartCommand(Intent intent,int flags,int id){startForeground(NOTIFICATION,notification("Iniciando supervisión WiFi"));if(running)return START_NOT_STICKY;String owner=intent==null?null:intent.getStringExtra("owner");if(owner==null){stopSelf();return START_NOT_STICKY;}running=true;sync=java.util.concurrent.Executors.newSingleThreadScheduledExecutor();sync.scheduleWithFixedDelay(()->{try{SosNativeSync.drain(this,owner,connected);}catch(Exception ignored){}},0,5,java.util.concurrent.TimeUnit.SECONDS);worker.execute(()->{long delay=1000;while(running){monitor(owner);if(!running)break;try{Thread.sleep(delay);}catch(InterruptedException e){break;}delay=Math.min(30000,delay*2);}});return START_NOT_STICKY;}
 private void monitor(String owner){byte[] plain=null,key=null,session=null;try{
 plain=SosDevicesPlugin.readVault(this,owner);int n=plain[0]&255;if(n<7||n>15||plain.length!=1+n+16)throw new IOException();String host=new String(plain,1,n,"UTF-8");key=Arrays.copyOfRange(plain,1+n,plain.length);Arrays.fill(plain,(byte)0);
 try(Socket s=new Socket()){socket=s;InetAddress address=InetAddress.getByName(host);if(!address.isSiteLocalAddress())throw new IOException();s.connect(new InetSocketAddress(address,6668),3000);s.setSoTimeout(15000);
 DataInputStream in=new DataInputStream(s.getInputStream());OutputStream out=s.getOutputStream();byte[] local=new byte[16];new java.security.SecureRandom().nextBytes(local);
 out.write(TuyaProtocol.frame(key,1,3,local));out.flush();TuyaProtocol.Reply reply=TuyaProtocol.read(in,key);if(reply.cmd!=4||reply.body.length!=52||!java.security.MessageDigest.isEqual(TuyaProtocol.mac(key,local),Arrays.copyOfRange(reply.body,20,52)))throw new IOException();
 byte[] remote=Arrays.copyOfRange(reply.body,4,20);out.write(TuyaProtocol.frame(key,2,5,TuyaProtocol.mac(key,remote)));out.flush();byte[] xor=new byte[16];for(int i=0;i<16;i++)xor[i]=(byte)(local[i]^remote[i]);Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(1,new SecretKeySpec(key,"AES"),new GCMParameterSpec(128,Arrays.copyOf(local,12)));session=Arrays.copyOf(c.doFinal(xor),16);
 out.write(TuyaProtocol.frame(session,3,16,"{}".getBytes("UTF-8")));out.flush();Boolean previous=null;long last=0;int count=0;java.util.concurrent.atomic.AtomicInteger seq=new java.util.concurrent.atomic.AtomicInteger(4);final byte[] sessionKey=session;heartbeat=java.util.concurrent.Executors.newSingleThreadScheduledExecutor();heartbeat.scheduleAtFixedRate(()->{try{synchronized(out){out.write(TuyaProtocol.frame(sessionKey,seq.getAndIncrement(),9,new byte[0]));out.flush();}}catch(Exception e){try{s.close();}catch(IOException ignored){}}},3,5,java.util.concurrent.TimeUnit.SECONDS);
 while(running){TuyaProtocol.Reply q=TuyaProtocol.read(in,session);String raw=new String(q.body,"UTF-8");int a=raw.indexOf('{'),z=raw.lastIndexOf('}');if(a>=0&&z>a){org.json.JSONObject j=new org.json.JSONObject(raw.substring(a,z+1));org.json.JSONObject d=j.optJSONObject("dps");if(d==null&&j.optJSONObject("data")!=null)d=j.optJSONObject("data").optJSONObject("dps");if(d!=null&&d.opt("1") instanceof Boolean){boolean current=d.optBoolean("1");if(previous==null){if(!connected)connectionTone(true);connected=true;notifyState("Conectado — supervisión WiFi");syncNow(owner);}long now=SystemClock.elapsedRealtime();android.util.Log.i("EMP_WIFI","cmd="+q.cmd+" DP1="+current+" anterior="+previous);if(q.cmd==8&&Boolean.FALSE.equals(previous)&&current&&(last==0||now-last>=500)){last=now;try(SosEventQueue queue=new SosEventQueue(this)){queue.enqueue(owner);notifyState("Pulsación WiFi registrada · pendientes: "+queue.pending(owner));syncNow(owner);}}previous=current;}}
 
 }
 }
 }catch(Exception e){if(running)notifyState("Sin conexión — reintentando automáticamente");}finally{if(connected&&running)connectionTone(false);connected=false;if(running)syncNow(owner);if(heartbeat!=null){heartbeat.shutdownNow();try{heartbeat.awaitTermination(1,java.util.concurrent.TimeUnit.SECONDS);}catch(InterruptedException e){Thread.currentThread().interrupt();}heartbeat=null;}if(plain!=null)Arrays.fill(plain,(byte)0);if(key!=null)Arrays.fill(key,(byte)0);if(session!=null)Arrays.fill(session,(byte)0);socket=null;}}
 @Override public void onDestroy(){if(voice!=null)voice.close();running=false;if(sync!=null)sync.shutdownNow();try{if(socket!=null)socket.close();}catch(IOException ignored){}worker.shutdownNow();stopForeground(true);super.onDestroy();}
 @Override public IBinder onBind(Intent i){return null;}
}
