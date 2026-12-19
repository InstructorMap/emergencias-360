package com.emp.emergencias;

import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.os.*;
import android.speech.tts.TextToSpeech;
import java.util.*;
import org.json.JSONObject;
import org.vosk.Model;
import org.vosk.Recognizer;
import org.vosk.android.RecognitionListener;
import org.vosk.android.SpeechService;
import org.vosk.android.StorageService;

/** Explicitly opt-in microphone foreground service. No stored audio, network, or SOS dispatch. */
public final class CompanionWakeService extends Service {
 public static final String STOP="com.emp.emergencias.COMPANION_STOP";
 private static final String CHANNEL="emp_companion_listening", ALERTS="emp_companion_wake";
 private static final int NOTIFY=36031, WAKE_NOTIFY=36032;
 private static CompanionWakeService instance;
 private static boolean interactive=false,captureHold=false;
 private final Handler main=new Handler(Looper.getMainLooper());
 private Model model; private Recognizer recognizer; private SpeechService listener;
 private TextToSpeech tts; private boolean voiceReady,active,receivedAudio,speaking,loading;
 private PowerManager.WakeLock wakeLock;
 private int generation;
 private long lastEvent;
 private String status="Preparando escucha local…";

 public static void interactive(boolean on){
  interactive=on;applyHold();
 }
 public static void holdCapture(boolean on){captureHold=on;applyHold();}
 private static boolean paused(){return interactive||captureHold;}
 private static void applyHold(){if(instance!=null){if(paused())instance.pauseListening("Pausada mientras conversás dentro de la app");else instance.resumeListening();}}
 public static boolean running(){return instance!=null&&instance.active;}
 public static boolean hearing(){return running()&&instance.receivedAudio&&!paused()&&!instance.speaking;}
 public static String state(){return running()?instance.status:"Desactivada";}
 @Override public android.os.IBinder onBind(Intent i){return null;}
 @Override public void onCreate(){super.onCreate();instance=this;channels();}
 @Override public int onStartCommand(Intent i,int flags,int startId){
  if(i==null||STOP.equals(i.getAction())){stopSelf();return START_NOT_STICKY;}
  if(active)return START_NOT_STICKY;
  try{
   if(Build.VERSION.SDK_INT>=30)startForeground(NOTIFY,notification(status),ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE);
   else startForeground(NOTIFY,notification(status));
   active=true;
   PowerManager pm=(PowerManager)getSystemService(POWER_SERVICE);
   if(pm!=null){wakeLock=pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"EMP:CompanionWake");wakeLock.setReferenceCounted(false);wakeLock.acquire();}
   tts=new TextToSpeech(this,result->main.post(()->{
    if(!active||tts==null||result!=TextToSpeech.SUCCESS)return;
    voiceReady=SocioAccessibilityPlugin.selectSpanishVoice(tts);
    tts.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
    tts.setSpeechRate(.92f);
    tts.setOnUtteranceProgressListener(new android.speech.tts.UtteranceProgressListener(){
     public void onStart(String id){}
     public void onDone(String id){main.post(CompanionWakeService.this::afterSpeaking);}
     public void onError(String id){main.post(CompanionWakeService.this::afterSpeaking);}
     @Override public void onStop(String id,boolean interrupted){main.post(CompanionWakeService.this::afterSpeaking);}
    });
   }));
   loading=true;
   StorageService.unpack(this,"model-es","emp-wake-es",m->main.post(()->{loading=false;if(!active){m.close();return;}model=m;resumeListening();}),e->main.post(()->fail("No se pudo cargar el modelo de voz")));
  }catch(Exception e){fail("No se pudo activar el micrófono");}
  return START_NOT_STICKY;
 }
 private void channels(){
  if(Build.VERSION.SDK_INT>=26){NotificationManager n=getSystemService(NotificationManager.class);if(n==null)return;NotificationChannel listen=new NotificationChannel(CHANNEL,"Compañía 360 · micrófono",NotificationManager.IMPORTANCE_LOW);listen.setDescription("Escucha local voluntaria; desactivable en cualquier momento");n.createNotificationChannel(listen);NotificationChannel alerts=new NotificationChannel(ALERTS,"Compañía 360 · palabras de ayuda",NotificationManager.IMPORTANCE_HIGH);n.createNotificationChannel(alerts);}
 }
 private PendingIntent open(boolean help){Intent i=getPackageManager().getLaunchIntentForPackage(getPackageName());if(i==null)i=new Intent(this,MainActivity.class);i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);i.putExtra("emp_companion_wake",help?"help":"companion");return PendingIntent.getActivity(this,help?36042:36041,i,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);}
 private Notification.Builder builder(String channel){return Build.VERSION.SDK_INT>=26?new Notification.Builder(this,channel):new Notification.Builder(this);}
 private Notification notification(String text){
  Intent stop=new Intent(this,CompanionWakeService.class).setAction(STOP);PendingIntent off=PendingIntent.getService(this,36043,stop,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
  return builder(CHANNEL).setSmallIcon(android.R.drawable.ic_btn_speak_now).setContentTitle("Compañía 360 · EMP").setContentText(text).setOngoing(true).setOnlyAlertOnce(true).setContentIntent(open(false)).addAction(android.R.drawable.ic_menu_close_clear_cancel,"Desactivar",off).build();
 }
 private void update(String text){status=text;NotificationManager n=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);if(n!=null&&active)n.notify(NOTIFY,notification(text));}
 private void fail(String message){
  status=message;notifyEvent(false,message);stopSelf();
 }
 private void notifyEvent(boolean help,String message){
  NotificationManager n=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);if(n==null)return;
  Notification out=builder(ALERTS).setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle(help?"Posible palabra de ayuda · EMP":"Compañía 360").setContentText(message).setStyle(new Notification.BigTextStyle().bigText(message)).setAutoCancel(true).setContentIntent(open(help)).build();
  try{n.notify(WAKE_NOTIFY,out);}catch(SecurityException ignored){}
 }
 private void clearMic(){
  generation++;receivedAudio=false;
  if(listener!=null){try{listener.stop();listener.shutdown();}catch(Exception ignored){}listener=null;}
  if(recognizer!=null){try{recognizer.close();}catch(Exception ignored){}recognizer=null;}
 }
 private void pauseListening(String why){clearMic();if(speaking&&tts!=null)tts.stop();speaking=false;if(active)update(why);}
 private void resumeListening(){
  if(!active||speaking)return;
  if(paused()){update("Pausada mientras conversás dentro de la app");return;}
  if(model==null){if(loading)update("Preparando reconocimiento local…");return;}
  if(listener!=null)return;
  try{
   final int token=++generation;
   recognizer=new Recognizer(model,16000.0f,new org.json.JSONArray(Arrays.asList(CompanionWakeWords.KEYWORDS)).toString());
   listener=new SpeechService(recognizer,16000.0f);
   boolean ok=listener.startListening(new RecognitionListener(){
    public void onPartialResult(String json){main.post(()->{if(token==generation&&active&&!receivedAudio){receivedAudio=true;update("Escuchando palabras de activación · local");}});}
    public void onResult(String json){accept(json);}
    public void onFinalResult(String json){accept(json);}
    public void onError(Exception e){main.post(()->{if(token==generation)fail("Micrófono interrumpido · volvé a activarlo");});}
    public void onTimeout(){main.post(()->{if(token==generation)fail("Escucha detenida · volvé a activarla");});}
    private void accept(String json){main.post(()->{if(token!=generation||!active||paused())return;try{String text=new JSONObject(json).optString("text","");heard(text);}catch(Exception ignored){}});}
   });
   if(!ok)throw new IllegalStateException("capture");
   update("Iniciando micrófono…");
  }catch(Exception e){fail("Micrófono no disponible · volvé a activarlo");}
 }
 private void heard(String raw){
  String kind=CompanionWakeWords.classify(raw);if(kind.isEmpty())return;
  long now=SystemClock.elapsedRealtime();if(lastEvent!=0&&now-lastEvent<10000)return;lastEvent=now;
  boolean help="help".equals(kind);
  String msg=help?"Escuché una posible palabra de ayuda. Si necesitás asistencia urgente, abrí SOS. No envié ninguna alerta.":"Estoy acá. Abrí Compañía 360 para conversar; si necesitás ayuda, decí necesito ayuda.";
  notifyEvent(help,msg);clearMic();
  if(tts!=null&&voiceReady&&!paused()){
   speaking=true;update("Respondiendo · micrófono pausado");
   if(tts.speak(msg,TextToSpeech.QUEUE_FLUSH,null,"emp-wake")!=TextToSpeech.SUCCESS)afterSpeaking();
   else main.postDelayed(()->{if(speaking){tts.stop();afterSpeaking();}},22000);
  }else resumeListening();
 }
 private void afterSpeaking(){if(!speaking)return;speaking=false;if(active)resumeListening();}
 @Override public void onDestroy(){
  active=false;clearMic();if(tts!=null){tts.stop();tts.shutdown();tts=null;}if(model!=null){model.close();model=null;}if(wakeLock!=null&&wakeLock.isHeld())wakeLock.release();if(instance==this)instance=null;stopForeground(true);super.onDestroy();
 }
}
