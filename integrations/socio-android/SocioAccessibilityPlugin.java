package com.emp.emergencias;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import java.util.Locale;
import org.vosk.Model;
import org.vosk.Recognizer;
import org.vosk.android.SpeechService;
import org.vosk.android.RecognitionListener;
import org.vosk.android.StorageService;
@CapacitorPlugin(name="SocioAccessibility", permissions={@Permission(alias="microphone",strings={android.Manifest.permission.RECORD_AUDIO})})
public class SocioAccessibilityPlugin extends Plugin {
 private Model model;
 private SpeechService service;
 private Recognizer recognizer;
 private PluginCall pending;
 private PluginCall permissionPending;
 private int voiceGeneration=0;
 private PluginCall companionSpeech;
 private String companionUtterance;
 private boolean loading;
 private final android.os.Handler handler=new android.os.Handler(android.os.Looper.getMainLooper());
 private final Runnable timeout=()->finishVoice(null,"Tiempo de escucha agotado");
 @PluginMethod public void listen(PluginCall call){
 getActivity().runOnUiThread(()->{
 if(pending!=null||permissionPending!=null||loading){call.reject("Escucha en curso");return;}
 if(getPermissionState("microphone")!=PermissionState.GRANTED){permissionPending=call;requestPermissionForAlias("microphone",call,"micPermission");return;}
 beginVoice(call);
 });}
 @PermissionCallback private void micPermission(PluginCall call){
 getActivity().runOnUiThread(()->{if(permissionPending!=call)return;permissionPending=null;if(getPermissionState("microphone")!=PermissionState.GRANTED){call.reject("Permiso de micrófono denegado");return;}beginVoice(call);});
 }
 private void beginVoice(PluginCall call){
 if(pending!=null||loading){call.reject("Escucha en curso");return;}
 pending=call;stopCompanionSpeech();if(engine!=null)engine.stop();
 if(model!=null){startVoice();return;}
 loading=true;
 StorageService.unpack(getContext(),"model-es","emp-model-es",m->{loading=false;model=m;if(pending!=null)startVoice();},e->{loading=false;finishVoice(null,"No se pudo cargar el modelo de voz");});
 }
 private void startVoice(){
 try{
 String grammar=new org.json.JSONArray(java.util.Arrays.asList("inicio","ir al inicio","credencial","mi credencial","abrir credencial","beneficios","cuenta","mi cuenta","sos","abrir sos","emergencia","pedir ayuda","medicación","mi medicación","mis medicamentos","ficha médica","mi ficha médica","red familiar","mi red familiar","dispositivos sos","apariencia","leer pantalla","estado de emergencia","[unk]")).toString();
 final int generation=++voiceGeneration;
 recognizer="conversation".equals(pending.getString("mode","command"))?new Recognizer(model,16000.0f):new Recognizer(model,16000.0f,grammar);
 service=new SpeechService(recognizer,16000.0f);
 boolean started=service.startListening(new RecognitionListener(){
 public void onPartialResult(String h){}
 public void onResult(String h){accept(h);}
 public void onFinalResult(String h){accept(h);}
 public void onError(Exception e){handler.post(()->{if(generation==voiceGeneration)finishVoice(null,"Error de micrófono");});}
 public void onTimeout(){handler.post(()->{if(generation==voiceGeneration)timeout.run();});}
 private void accept(String h){handler.post(()->{if(generation!=voiceGeneration||pending==null)return;try{String t=new org.json.JSONObject(h).optString("text").trim();if(!t.isEmpty()&&!t.contains("[unk]"))finishVoice(t,null);}catch(Exception ignored){}});}
 });
 if(!started){finishVoice(null,"No se pudo iniciar el micrófono");return;}
 if("conversation".equals(pending.getString("mode","command")))notifyListeners("companionMicActive",new JSObject());
 handler.postDelayed(timeout,12000);
 }catch(Exception e){finishVoice(null,"No se pudo iniciar la escucha local");}
 }
 private void finishVoice(String text,String error){
 voiceGeneration++;handler.removeCallbacks(timeout);PluginCall call=pending;pending=null;
 if(service!=null){service.stop();service.shutdown();service=null;}
 if(recognizer!=null){recognizer.close();recognizer=null;}
 if(call!=null){if(error!=null)call.reject(error);else{JSObject out=new JSObject();out.put("text",text);call.resolve(out);}}
 }
 private void cancelVoice(){if(permissionPending!=null){PluginCall call=permissionPending;permissionPending=null;call.reject("Escucha cancelada");}finishVoice(null,"Escucha cancelada");}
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
 private TextToSpeech engine;
 private boolean ready=false;
 @Override public void load(){getActivity().runOnUiThread(()->engine=new TextToSpeech(getContext(),status->{if(status==TextToSpeech.SUCCESS&&engine!=null){int result=engine.setLanguage(new Locale("es","AR"));ready=result>=TextToSpeech.LANG_AVAILABLE;
 engine.setOnUtteranceProgressListener(new UtteranceProgressListener(){
   public void onStart(String id){handler.post(()->{if(companionSpeech!=null&&id.equals(companionUtterance))notifyListeners("companionSpeechActive",new JSObject());});}
   public void onDone(String id){handler.post(()->completeCompanion(id,null));}
   public void onError(String id){handler.post(()->completeCompanion(id,"No se pudo reproducir la voz"));}
   @Override public void onStop(String id,boolean interrupted){handler.post(()->completeCompanion(id,"Voz interrumpida"));}
 });
 }}));}
 private void completeCompanion(String id,String error){
 if(companionSpeech==null||!id.equals(companionUtterance))return;
 PluginCall call=companionSpeech;companionSpeech=null;companionUtterance=null;
 if(error==null)call.resolve();else call.reject(error);
 }
 private void stopCompanionSpeech(){if(companionSpeech!=null){String id=companionUtterance;completeCompanion(id,"Voz detenida");if(engine!=null)engine.stop();}}
 @PluginMethod public void speakCompanion(PluginCall call){String message=call.getString("text","");getActivity().runOnUiThread(()->{
 if(!ready||engine==null||pending!=null||permissionPending!=null||message.isEmpty()||message.length()>1000){call.reject("Voz no disponible");return;}
 stopCompanionSpeech();companionSpeech=call;companionUtterance="emp-companion-"+java.util.UUID.randomUUID();
 int result=engine.speak(message,TextToSpeech.QUEUE_FLUSH,null,companionUtterance);
 if(result!=TextToSpeech.SUCCESS)completeCompanion(companionUtterance,"Voz no disponible");
 });}
 @PluginMethod public void stopCompanion(PluginCall call){getActivity().runOnUiThread(()->{stopCompanionSpeech();call.resolve();});}

 @PluginMethod public void speak(PluginCall call){String message=call.getString("text","");getActivity().runOnUiThread(()->{if(!ready||engine==null||message.isEmpty()||message.length()>1000){call.reject("Lectura no disponible");return;}stopCompanionSpeech();int result=engine.speak(message,TextToSpeech.QUEUE_FLUSH,null,"emp-accessibility");if(result==TextToSpeech.SUCCESS)call.resolve();else call.reject("Lectura no disponible");});}
 @PluginMethod public void stop(PluginCall call){getActivity().runOnUiThread(()->{cancelVoice();stopCompanionSpeech();if(engine!=null)engine.stop();call.resolve();});}
 @Override protected void handleOnPause(){if(pending!=null)cancelVoice();stopCompanionSpeech();super.handleOnPause();}
 @Override protected void handleOnDestroy(){cancelVoice();stopCompanionSpeech();if(engine!=null){engine.stop();engine.shutdown();engine=null;}if(model!=null){model.close();model=null;}ready=false;super.handleOnDestroy();}
}