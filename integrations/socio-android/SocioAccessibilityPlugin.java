package com.emp.emergencias;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.media.AudioAttributes;
import android.os.Bundle;
import java.util.Locale;
import org.vosk.Model;
import org.vosk.Recognizer;
import org.vosk.android.SpeechService;
import org.vosk.android.RecognitionListener;
import org.vosk.android.StorageService;
@CapacitorPlugin(name="SocioAccessibility", permissions={@Permission(alias="microphone",strings={android.Manifest.permission.RECORD_AUDIO}),@Permission(alias="notifications",strings={"android.permission.POST_NOTIFICATIONS"})})
public class SocioAccessibilityPlugin extends Plugin {
 private Model model;
 private SpeechService service;
 private Recognizer recognizer;
 private PluginCall pending;
 private PluginCall permissionPending;
 private PluginCall companionPermission,notificationPermissionPending;
 private String partialText="";
 private boolean micEvidence=false,destroyed=false,accessibilityReading=false;
 private void updateCaptureHold(){CompanionWakeService.holdCapture(pending!=null||companionSpeech!=null||accessibilityReading);}
 private int voiceGeneration=0;
 private PluginCall companionSpeech;
 private String companionUtterance;
 private boolean loading;
 private final android.os.Handler handler=new android.os.Handler(android.os.Looper.getMainLooper());
 private final Runnable timeout=()->{if(pending!=null&&"conversation".equals(pending.getString("mode","command"))&&!partialText.isEmpty())finishVoice(partialText,null);else finishVoice(null,"No se detectó voz");};
 @PluginMethod public void requestCompanionMic(PluginCall call){getActivity().runOnUiThread(()->{
 if(getPermissionState("microphone")==PermissionState.GRANTED){JSObject result=new JSObject();result.put("granted",true);call.resolve(result);return;}
 if(companionPermission!=null||permissionPending!=null||pending!=null){call.reject("Permiso de micrófono en curso");return;}
 companionPermission=call;requestPermissionForAlias("microphone",call,"companionMicPermission");});}
 @PermissionCallback private void companionMicPermission(PluginCall call){getActivity().runOnUiThread(()->{if(companionPermission!=call)return;companionPermission=null;JSObject result=new JSObject();result.put("granted",getPermissionState("microphone")==PermissionState.GRANTED);call.resolve(result);});}
 @PluginMethod public void listen(PluginCall call){
 getActivity().runOnUiThread(()->{
 if(pending!=null||permissionPending!=null||companionPermission!=null){call.reject("Escucha en curso");return;}
 if(getPermissionState("microphone")!=PermissionState.GRANTED){permissionPending=call;requestPermissionForAlias("microphone",call,"micPermission");return;}
 beginVoice(call);
 });}
 @PermissionCallback private void micPermission(PluginCall call){
 getActivity().runOnUiThread(()->{if(permissionPending!=call)return;permissionPending=null;if(getPermissionState("microphone")!=PermissionState.GRANTED){call.reject("Permiso de micrófono denegado");return;}beginVoice(call);});
 }
 private void beginVoice(PluginCall call){
 if(pending!=null){call.reject("Escucha en curso");return;}
 pending=call;updateCaptureHold();stopCompanionSpeech();accessibilityReading=false;updateCaptureHold();if(engine!=null)engine.stop();
 if(model!=null){startVoice();return;}
 if(loading)return;loading=true;
 StorageService.unpack(getContext(),"model-es","emp-model-es",m->{loading=false;if(destroyed){m.close();return;}model=m;if(pending!=null)startVoice();},e->{loading=false;finishVoice(null,"No se pudo cargar el modelo de voz");});
 }
 private void startVoice(){
 try{
 String grammar=new org.json.JSONArray(java.util.Arrays.asList("inicio","ir al inicio","credencial","mi credencial","abrir credencial","beneficios","cuenta","mi cuenta","sos","abrir sos","emergencia","pedir ayuda","medicación","mi medicación","mis medicamentos","ficha médica","mi ficha médica","red familiar","mi red familiar","dispositivos sos","apariencia","leer pantalla","estado de emergencia","perfil","emma","ema","compañía","mi familia","mi salud","mi bienestar","mis solicitudes","asistencia","pedir asistencia","alertas","mis alertas","[unk]")).toString();
 final int generation=++voiceGeneration;
 final boolean confirmation="confirmation".equals(pending.getString("mode","command"));
 final boolean conversation="conversation".equals(pending.getString("mode","command"));
 partialText="";micEvidence=false;
 recognizer=(conversation||confirmation)?new Recognizer(model,16000.0f):new Recognizer(model,16000.0f,grammar);
 if(confirmation)recognizer.setWords(true);
 service=new SpeechService(recognizer,16000.0f);
 boolean started=service.startListening(new RecognitionListener(){
 public void onPartialResult(String h){handler.post(()->{if(generation!=voiceGeneration||pending==null)return;try{
  if((conversation||confirmation)&&!micEvidence){micEvidence=true;notifyListeners("companionMicActive",new JSObject());}
  String t=new org.json.JSONObject(h).optString("partial").trim();
  if((conversation||confirmation)&&!t.isEmpty()&&!t.contains("[unk]")&&!t.equals(partialText)){partialText=t;JSObject data=new JSObject();data.put("text",t);notifyListeners("companionPartial",data);}
 }catch(Exception ignored){}});}
 public void onResult(String h){accept(h);}
 public void onFinalResult(String h){accept(h);}
 public void onError(Exception e){handler.post(()->{if(generation==voiceGeneration)finishVoice(null,"Error de micrófono");});}
 public void onTimeout(){handler.post(()->{if(generation==voiceGeneration)timeout.run();});}
 private void accept(String h){handler.post(()->{if(generation!=voiceGeneration||pending==null)return;try{org.json.JSONObject parsed=new org.json.JSONObject(h);
 String t=parsed.optString("text").trim();
 if(confirmation&&!t.isEmpty()){
  boolean forSos="sos".equals(pending.getString("target",""));
  double confidence=CompanionWakeService.confidence(parsed);
  if(forSos)finishVoice(t,null,CompanionWakeWords.verdict(t,confidence),confidence);
  else if(CompanionWakeWords.confirms(t,confidence,false))finishVoice(t,null,"yes",confidence);
  else finishVoice(null,"Sin confirmación");
 }else if(!t.isEmpty()&&!t.contains("[unk]"))finishVoice(t,null);}catch(Exception ignored){}});}
 });
 if(!started){finishVoice(null,"No se pudo iniciar el micrófono");return;}
 boolean sos=confirmation&&"sos".equals(pending.getString("target",""));
 handler.postDelayed(timeout,sos?CompanionWakeWords.SOS_WINDOW_MS:confirmation?9000:conversation?20000:12000);
 }catch(Exception e){finishVoice(null,"No se pudo iniciar la escucha local");}
 }
 private void finishVoice(String text,String error){finishVoice(text,error,"",0);}
 private void finishVoice(String text,String error,String verdict,double confidence){
 voiceGeneration++;handler.removeCallbacks(timeout);PluginCall call=pending;pending=null;
 if(service!=null){service.stop();service.shutdown();service=null;}
 if(recognizer!=null){recognizer.close();recognizer=null;}
 if(call!=null){updateCaptureHold();if(error!=null)call.reject(error);else{JSObject out=new JSObject();out.put("text",text);if("confirmation".equals(call.getString("mode","command"))){
   out.put("confirmed","yes".equals(verdict));out.put("decision",verdict);out.put("confidence",confidence);
  }call.resolve(out);}}
 }
 private void cancelVoice(){if(companionPermission!=null){PluginCall c=companionPermission;companionPermission=null;c.reject("Escucha cancelada");}if(permissionPending!=null){PluginCall call=permissionPending;permissionPending=null;call.reject("Escucha cancelada");}finishVoice(null,"Escucha cancelada");}
 @PluginMethod public void requestCompanionNotifications(PluginCall call){getActivity().runOnUiThread(()->{
  if(android.os.Build.VERSION.SDK_INT<33||getPermissionState("notifications")==PermissionState.GRANTED){JSObject out=new JSObject();out.put("granted",true);call.resolve(out);return;}
  if(notificationPermissionPending!=null){call.reject("Permiso de notificaciones en curso");return;}
  notificationPermissionPending=call;requestPermissionForAlias("notifications",call,"companionNotificationPermission");
 });}
 @PermissionCallback private void companionNotificationPermission(PluginCall call){getActivity().runOnUiThread(()->{if(notificationPermissionPending!=call)return;notificationPermissionPending=null;JSObject out=new JSObject();out.put("granted",getPermissionState("notifications")==PermissionState.GRANTED);call.resolve(out);});}
 @PluginMethod public void refreshCompanionSession(PluginCall call){
  getActivity().runOnUiThread(()->{CompanionWakeService.refresh(new VoiceSos(call.getData()));call.resolve();});
 }
 @PluginMethod public void startCompanionBackground(PluginCall call){getActivity().runOnUiThread(()->{
  if(getPermissionState("microphone")!=PermissionState.GRANTED||(android.os.Build.VERSION.SDK_INT>=33&&getPermissionState("notifications")!=PermissionState.GRANTED)){call.reject("Permiso de micrófono y notificaciones requerido");return;}
  if(!getActivity().hasWindowFocus()){call.reject("Volvé a la app y activá la escucha desde Ajustes");return;}
  try{
   VoiceSos account=new VoiceSos(call.getData());
   if(!account.valid()){call.reject("Volvé a ingresar a tu cuenta de EMP para activar el SOS por voz.");return;}
   CompanionWakeService.prepare(account);
   android.content.Intent i=new android.content.Intent(getContext(),CompanionWakeService.class);if(android.os.Build.VERSION.SDK_INT>=26)getActivity().startForegroundService(i);else getActivity().startService(i);call.resolve();}
  catch(Exception e){CompanionWakeService.disarm();call.reject("Android no permitió iniciar escucha en segundo plano");}
 });}
 @PluginMethod public void stopCompanionBackground(PluginCall call){getActivity().runOnUiThread(()->{CompanionWakeService.disarm();getActivity().stopService(new android.content.Intent(getContext(),CompanionWakeService.class));call.resolve();});}
 @PluginMethod public void companionBackgroundStatus(PluginCall call){getActivity().runOnUiThread(()->{JSObject out=new JSObject();out.put("running",CompanionWakeService.running());out.put("hearing",CompanionWakeService.hearing());out.put("status",CompanionWakeService.state());call.resolve(out);});}
 @PluginMethod public void setCompanionForeground(PluginCall call){boolean on=Boolean.TRUE.equals(call.getBoolean("active",false));getActivity().runOnUiThread(()->{CompanionWakeService.interactive(on);call.resolve();});}
 @PluginMethod public void consumeCompanionWake(PluginCall call){getActivity().runOnUiThread(()->{android.content.Intent i=getActivity().getIntent();String value=i==null?null:i.getStringExtra("emp_companion_wake");if(i!=null)i.removeExtra("emp_companion_wake");JSObject out=new JSObject();out.put("target",value==null?"":value);call.resolve(out);});}
 @PluginMethod public void openDialer(PluginCall call){
 String number=call.getString("number","");
 if(!number.matches("(107|911|100|\\+?[0-9]{6,15})")){call.reject("Número no válido");return;}
 getActivity().runOnUiThread(()->{
  try{
   android.content.Intent intent=new android.content.Intent(android.content.Intent.ACTION_DIAL,android.net.Uri.fromParts("tel",number,null));
   getActivity().startActivity(intent);call.resolve();
  }catch(Exception e){call.reject("No hay un marcador telefónico disponible");}
 });
 }
 @PluginMethod public void cancelListen(PluginCall call){getActivity().runOnUiThread(()->{cancelVoice();call.resolve();});}
 private final EmmaVoice clips=new EmmaVoice();
 private TextToSpeech engine;
 private void emitSpeech(String name,JSObject event){
  if(companionSpeech==null)return;
  event.put("turn",companionSpeech.getString("turn",""));
  notifyListeners(name,event);
 }
 private boolean ready=false,initializing=false;
 private String queuedText;
 private final Runnable speechTimeout=()->{if(companionSpeech!=null){String id=companionUtterance;completeCompanion(id,"Tiempo de voz agotado");if(engine!=null)engine.stop();}};
 @Override public void load(){getActivity().runOnUiThread(this::initEngine);}
 private void initEngine(){
 if(initializing||destroyed)return;
 if(engine!=null){engine.shutdown();engine=null;}
 ready=false;initializing=true;
 engine=new TextToSpeech(getContext(),status->handler.post(()->{
   if(destroyed)return;initializing=false;
   if(status==TextToSpeech.SUCCESS&&engine!=null){
    engine.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
    engine.setSpeechRate(.92f);
    engine.setOnUtteranceProgressListener(new UtteranceProgressListener(){
     public void onStart(String id){handler.post(()->{if(companionSpeech!=null&&id.equals(companionUtterance))emitSpeech("companionSpeechActive",new JSObject());});}
     @Override public void onRangeStart(String id,int start,int end,int frame){
      handler.post(()->{if(companionSpeech!=null&&id.equals(companionUtterance)){
       JSObject e=new JSObject();e.put("start",start);e.put("end",end);
       emitSpeech("companionSpeechRange",e);
      }});
     }
     public void onDone(String id){handler.post(()->speechFinished(id,null));}
     public void onError(String id){handler.post(()->speechFinished(id,"No se pudo reproducir la voz"));}
     @Override public void onStop(String id,boolean interrupted){handler.post(()->speechFinished(id,"Voz interrumpida"));}
    });
    ready=selectSpanishVoice(engine);
   }
   if(companionSpeech!=null)dispatchCompanion();
 }));
 }
 static boolean selectSpanishVoice(TextToSpeech engine){
 if(engine==null)return false;
 try{
  // Avoid a network TTS voice: local conversation may contain private text.
  java.util.Set<Voice> choices=engine.getVoices();

   java.util.List<Voice> sorted=new java.util.ArrayList<>();
   if(choices!=null)for(Voice voice:choices)if(voice!=null)sorted.add(voice);
   sorted.sort(java.util.Comparator.comparingInt(Voice::getQuality).reversed().thenComparingInt(Voice::getLatency));
  for(String country:new String[]{"AR","UY","MX","CO","CL","US","ES",""}){
   for(Voice voice:sorted){
    Locale loc=voice.getLocale();
    if(loc!=null&&"es".equals(loc.getLanguage())&&(country.isEmpty()||country.equals(loc.getCountry()))&&!voice.isNetworkConnectionRequired()&&(voice.getFeatures()==null||!voice.getFeatures().contains("notInstalled"))&&engine.setVoice(voice)==TextToSpeech.SUCCESS)return true;
   }
  }
  for(Locale loc:new Locale[]{new Locale("es","AR"),new Locale("es","US"),new Locale("es","MX"),new Locale("es","ES"),new Locale("es")}){
   if(engine.setLanguage(loc)>=TextToSpeech.LANG_AVAILABLE){Voice v=engine.getVoice();if(v!=null&&!v.isNetworkConnectionRequired()&&(v.getFeatures()==null||!v.getFeatures().contains("notInstalled")))return true;}
  }
 }catch(Exception ignored){}
 return false;
 }
 private void speechFinished(String id,String error){if("emp-accessibility".equals(id)){accessibilityReading=false;updateCaptureHold();}else completeCompanion(id,error);}
 private void completeCompanion(String id,String error){
 if(companionSpeech==null||id==null||!id.equals(companionUtterance))return;
 clips.stop();handler.removeCallbacks(speechTimeout);PluginCall call=companionSpeech;companionSpeech=null;companionUtterance=null;queuedText=null;updateCaptureHold();
 if(error==null)call.resolve();else call.reject(error);
 }
 private void stopCompanionSpeech(){if(companionSpeech!=null){String id=companionUtterance;completeCompanion(id,"Voz detenida");if(engine!=null)engine.stop();}}
 private void dispatchCompanion(){
 if(companionSpeech==null||clips.busy()||initializing)return;
 if(!ready||engine==null){completeCompanion(companionUtterance,"Voz local en español no instalada");return;}
 Bundle args=new Bundle();args.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME,1.0f);
 int result=engine.speak(queuedText,TextToSpeech.QUEUE_FLUSH,args,companionUtterance);
 if(result!=TextToSpeech.SUCCESS)completeCompanion(companionUtterance,"Voz no disponible");
 }
 @PluginMethod public void speakCompanion(PluginCall call){String message=call.getString("text","");getActivity().runOnUiThread(()->{
 if(pending!=null||permissionPending!=null||companionPermission!=null||message.isEmpty()||message.length()>1000){call.reject("Voz no disponible");return;}
 stopCompanionSpeech();companionSpeech=call;companionUtterance="emp-companion-"+java.util.UUID.randomUUID();queuedText=message;accessibilityReading=false;updateCaptureHold();
 handler.postDelayed(speechTimeout,35000);
 if(engine!=null&&ready)engine.stop();
 final String id=companionUtterance;
 if(!call.getBoolean("systemVoice",false)&&clips.play(getContext(),message,true,new EmmaVoice.Events(){
  public void start(org.json.JSONObject clip){
   if(!id.equals(companionUtterance))return;
   JSObject e=new JSObject();e.put("cues",clip.optJSONArray("cues"));emitSpeech("companionSpeechActive",e);
  }
  public void progress(int ms){
   if(!id.equals(companionUtterance))return;
   JSObject e=new JSObject();e.put("ms",ms);emitSpeech("companionSpeechPosition",e);
  }
  public void done(boolean ok,boolean began){
   if(!id.equals(companionUtterance))return;
   if(!ok&&!began){useSystemVoice();return;}
   completeCompanion(id,ok?null:"Voz interrumpida");
  }
 }))return;
 useSystemVoice();
 });}
 private void useSystemVoice(){
  if(engine==null||(!ready&&!initializing)){initEngine();return;}
  dispatchCompanion();
 }
 @PluginMethod public void openVoiceSettings(PluginCall call){getActivity().runOnUiThread(()->{
  try{android.content.Intent i=new android.content.Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA);getActivity().startActivity(i);call.resolve();}
  catch(Exception first){try{getActivity().startActivity(new android.content.Intent(android.provider.Settings.ACTION_SETTINGS));call.resolve();}catch(Exception second){call.reject("Ajustes de voz no disponibles");}}
 });}
 @PluginMethod public void stopCompanion(PluginCall call){getActivity().runOnUiThread(()->{stopCompanionSpeech();call.resolve();});}
 @PluginMethod public void speak(PluginCall call){String message=call.getString("text","");getActivity().runOnUiThread(()->{if(!ready||engine==null||message.isEmpty()||message.length()>1000){call.reject("Lectura no disponible");return;}stopCompanionSpeech();accessibilityReading=true;updateCaptureHold();int result=engine.speak(message,TextToSpeech.QUEUE_FLUSH,null,"emp-accessibility");if(result==TextToSpeech.SUCCESS)call.resolve();else{accessibilityReading=false;updateCaptureHold();call.reject("Lectura no disponible");}});}
 @Override protected void handleOnResume(){if(!ready&&!initializing&&!destroyed)getActivity().runOnUiThread(this::initEngine);super.handleOnResume();}
 @PluginMethod public void stop(PluginCall call){getActivity().runOnUiThread(()->{cancelVoice();stopCompanionSpeech();accessibilityReading=false;updateCaptureHold();if(engine!=null)engine.stop();call.resolve();});}
 @Override protected void handleOnPause(){if(pending!=null)cancelVoice();stopCompanionSpeech();accessibilityReading=false;updateCaptureHold();if(engine!=null)engine.stop();CompanionWakeService.interactive(false);super.handleOnPause();}
 @Override protected void handleOnDestroy(){destroyed=true;cancelVoice();stopCompanionSpeech();accessibilityReading=false;updateCaptureHold();CompanionWakeService.interactive(false);if(engine!=null){engine.stop();engine.shutdown();engine=null;}if(model!=null){model.close();model=null;}ready=false;super.handleOnDestroy();}
}