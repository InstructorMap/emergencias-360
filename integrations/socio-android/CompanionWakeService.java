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

/** Explicitly opt-in microphone foreground service. No stored audio. Only a fresh spoken confirmation can request an SOS. */
public final class CompanionWakeService extends Service {
 public static final String STOP="com.emp.emergencias.COMPANION_STOP";
 private static final String CHANNEL="emp_companion_listening", ALERTS="emp_companion_wake";
 private static final int NOTIFY=36031, WAKE_NOTIFY=36032;
 private static CompanionWakeService instance;
 private static boolean interactive=false,captureHold=false;
 private final Handler main=new Handler(Looper.getMainLooper());
 private Model model; private Recognizer recognizer; private SpeechService listener;
 private final EmmaVoice clips=new EmmaVoice();
 private TextToSpeech tts; private boolean voiceReady,active,receivedAudio,speaking,loading;
 private PowerManager.WakeLock wakeLock;
 private int generation;
 private static volatile VoiceSos session;
 private boolean asking,waiting,sending,retried;
 private long deadline;
 private String speechKey="";
 static void prepare(VoiceSos user){disarm();session=user;}
 static void refresh(VoiceSos user){
  VoiceSos old=session;
  if(old!=null&&old.owner.equals(user.owner)&&old.dni.equals(user.dni)&&user.valid())session=user;
 }
 static void disarm(){
  session=null;
  if(instance!=null){instance.asking=false;instance.waiting=false;instance.deadline=0;}
 }
 static double confidence(JSONObject result){
  org.json.JSONArray words=result.optJSONArray("result");
  if(words==null||words.length()==0)return 0;
  double score=1;
  for(int i=0;i<words.length();i++){
   JSONObject word=words.optJSONObject(i);
   if(word==null)return 0;
   score=Math.min(score,word.optDouble("conf",0));
  }
  return score;
 }
 // A low confidence filler may coexist with a clear request. This may prompt, never send.
 private static boolean hasClearWord(JSONObject result){
  org.json.JSONArray words=result.optJSONArray("result");
  if(words!=null)for(int i=0;i<words.length();i++){
   JSONObject w=words.optJSONObject(i);
   if(w!=null&&w.optDouble("conf",0)>=0.8&&"help".equals(CompanionWakeWords.classify(w.optString("word"))))return true;
  }
  return false;
 }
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
  if(i==null||STOP.equals(i.getAction())){disarm();stopSelf();return START_NOT_STICKY;}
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
     public void onDone(String id){main.post(()->afterSpeaking(id,true));}
     public void onError(String id){main.post(()->afterSpeaking(id,false));}
     @Override public void onStop(String id,boolean interrupted){main.post(()->afterSpeaking(id,false));}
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
 private void pauseListening(String why){waiting=false;asking=false;deadline=0;speechKey="";clearMic();clips.stop();if(speaking&&tts!=null)tts.stop();speaking=false;if(active)update(why);}
 private void resumeListening(){
  if(!active||speaking||sending)return;
  if(paused()){update("Pausada mientras conversás dentro de la app");return;}
  if(model==null){if(loading)update("Preparando reconocimiento local…");return;}
  if(listener!=null)return;
  try{
   final int token=++generation;
   // A narrow grammar can drop "no" or turn unrelated speech into a command.
   recognizer=new Recognizer(model,16000.0f);
   recognizer.setWords(true);
   listener=new SpeechService(recognizer,16000.0f);
   boolean ok=listener.startListening(new RecognitionListener(){
    public void onPartialResult(String json){main.post(()->{if(token==generation&&active&&!receivedAudio){receivedAudio=true;update(waiting?"¿Aviso a Central? Respondé sí o no":session!=null&&session.valid()?"Escuchando palabras de activación · local":"SOS por voz sin sesión vigente. Abrí EMP.");}});}
    public void onResult(String json){accept(json);}
    public void onFinalResult(String json){accept(json);}
    public void onError(Exception e){main.post(()->{if(token==generation)fail("Micrófono interrumpido · volvé a activarlo");});}
    public void onTimeout(){main.post(()->{if(token==generation)fail("Escucha detenida · volvé a activarla");});}
    private void accept(String json){main.post(()->{if(token!=generation||!active||paused())return;try{JSONObject result=new JSONObject(json);
     String text=result.optString("text","").trim();
     if(!text.isEmpty()){
      if(waiting)answer(text,confidence(result));
      else if(confidence(result)>=0.60||("help".equals(CompanionWakeWords.classify(text))&&hasClearWord(result)))heard(text);
     }}catch(Exception ignored){}});}
   });
   if(!ok)throw new IllegalStateException("capture");
   update("Iniciando micrófono…");
  }catch(Exception e){fail("Micrófono no disponible · volvé a activarlo");}
 }
 private void heard(String raw){
  String kind=CompanionWakeWords.classify(raw);if(kind.isEmpty())return;
  long now=SystemClock.elapsedRealtime();if(lastEvent!=0&&now-lastEvent<4000)return;lastEvent=now;retried=false;
  boolean help="help".equals(kind);
  boolean canAsk=help&&session!=null&&session.valid()&&(voiceReady||clips.available(this,CompanionWakeWords.QUESTION));
  String msg=canAsk?CompanionWakeWords.QUESTION:
    help?"Abrí SOS o llamá por teléfono. No envié ninguna alerta.":"Hola. Soy Emma, tu acompañante de emep. Abrí la app para conversar.";
  notifyEvent(help,canAsk?"Respondé a Emma o abrí SOS. Todavía no se envió una alerta.":msg.replace("emep","EMP"));
  say(msg,canAsk);
 }
 private void say(String msg,boolean question){
  clearMic();asking=question;waiting=false;
  if(paused()){asking=false;resumeListening();return;}
  speaking=true;update("Respondiendo · micrófono pausado");
  final String key=UUID.randomUUID().toString();speechKey=key;
  if(clips.play(this,msg,false,(ok,began)->{
   if(!active||!speaking||!key.equals(speechKey))return;
   if(!ok&&!began)systemSpeech(msg,key);else afterSpeaking(key,ok);
  }))return;
  systemSpeech(msg,key);
 }
 private void systemSpeech(String msg,String key){
  if(tts==null||!voiceReady||paused()){afterSpeaking(key,false);return;}
  if(tts.speak(msg,TextToSpeech.QUEUE_FLUSH,null,key)!=TextToSpeech.SUCCESS)afterSpeaking(key,false);
  else main.postDelayed(()->{if(speaking&&key.equals(speechKey)){tts.stop();afterSpeaking(key,false);}},22000);
 }
 private void afterSpeaking(String key,boolean complete){
  if(!speaking||!speechKey.equals(key)||!active)return;
  speaking=false;waiting=asking&&complete&&!paused()&&session!=null&&session.valid();asking=false;
  if(waiting){
   deadline=SystemClock.elapsedRealtime()+CompanionWakeWords.SOS_WINDOW_MS;
   final long until=deadline;
   main.postDelayed(()->{if(waiting&&deadline==until&&active)answer("",0);},CompanionWakeWords.SOS_WINDOW_MS);
  }
  resumeListening();
 }
 private void answer(String text,double score){
  if(!waiting||paused()||!active)return;
  waiting=false;clearMic();
  final VoiceSos user=session;
  String decision=CompanionWakeWords.verdict(text,score);
  boolean expired=SystemClock.elapsedRealtime()>deadline;
  if("no".equals(decision)||user==null||!user.valid()||expired||!"yes".equals(decision)){
   if(!retried&&user!=null&&user.valid()&&"unclear".equals(decision)&&(!expired||text.isEmpty())){
    retried=true;say(CompanionWakeWords.RETRY,true);return;
   }
   String msg="No envié una alerta. Si necesitás ayuda, abrí SOS o llamá por teléfono.";
   notifyEvent(true,msg);say(msg,false);return;
  }
  sending=true;update("Enviando SOS. Si no recibís confirmación, llamá por teléfono.");
  new Thread(()->{
   boolean sent=false;
   try{if(session!=null&&user.owner.equals(session.owner)&&user.dni.equals(session.dni))sent=user.send();}catch(Exception ignored){}
   final boolean ok=sent;
   main.post(()->{
    sending=false;lastEvent=SystemClock.elapsedRealtime();
    if(!active||session==null||!session.owner.equals(user.owner)||paused()){
     if(active&&session!=null&&session.owner.equals(user.owner))notifyEvent(true,ok?"Alerta registrada. Falta confirmación de Central.":"Envío sin verificar. Llamá por teléfono.");
     if(active)resumeListening();return;
    }
    String msg=ok?"Alerta registrada en el servidor. Aguardá la confirmación de Central. Todavía no se confirmó un móvil.":
      "No pude verificar el envío. Llamá por teléfono ahora.";
    notifyEvent(true,msg);say(msg,false);
   });
  },"emp-confirmed-sos").start();
 }
 @Override public void onDestroy(){
  disarm();active=false;clearMic();clips.stop();if(tts!=null){tts.stop();tts.shutdown();tts=null;}if(model!=null){model.close();model=null;}if(wakeLock!=null&&wakeLock.isHeld())wakeLock.release();if(instance==this)instance=null;stopForeground(true);super.onDestroy();
 }
}
