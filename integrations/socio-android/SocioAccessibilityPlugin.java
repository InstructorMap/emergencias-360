package com.emp.emergencias;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import android.speech.tts.TextToSpeech;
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
 private boolean loading;
 private final android.os.Handler handler=new android.os.Handler(android.os.Looper.getMainLooper());
 private final Runnable timeout=()->finishVoice(null,"Tiempo de escucha agotado");
 @PluginMethod public void listen(PluginCall call){
 getActivity().runOnUiThread(()->{
 if(pending!=null||loading){call.reject("Escucha en curso");return;}
 if(getPermissionState("microphone")!=PermissionState.GRANTED){requestPermissionForAlias("microphone",call,"micPermission");return;}
 beginVoice(call);
 });}
 @PermissionCallback private void micPermission(PluginCall call){
 if(getPermissionState("microphone")!=PermissionState.GRANTED){call.reject("Permiso de micrófono denegado");return;}
 getActivity().runOnUiThread(()->beginVoice(call));
 }
 private void beginVoice(PluginCall call){
 if(pending!=null||loading){call.reject("Escucha en curso");return;}
 pending=call;if(engine!=null)engine.stop();
 if(model!=null){startVoice();return;}
 loading=true;
 StorageService.unpack(getContext(),"model-es","emp-model-es",m->{loading=false;model=m;if(pending!=null)startVoice();},e->{loading=false;finishVoice(null,"No se pudo cargar el modelo de voz");});
 }
 private void startVoice(){
 try{
 String grammar=new org.json.JSONArray(java.util.Arrays.asList("inicio","ir al inicio","credencial","mi credencial","abrir credencial","beneficios","cuenta","mi cuenta","sos","abrir sos","emergencia","pedir ayuda","medicación","mi medicación","mis medicamentos","ficha médica","mi ficha médica","red familiar","mi red familiar","dispositivos sos","apariencia","leer pantalla","estado de emergencia","[unk]")).toString();
 recognizer=new Recognizer(model,16000.0f,grammar);
 service=new SpeechService(recognizer,16000.0f);
 service.startListening(new RecognitionListener(){
 public void onPartialResult(String h){}
 public void onResult(String h){accept(h);}
 public void onFinalResult(String h){accept(h);}
 public void onError(Exception e){handler.post(()->finishVoice(null,"Error de micrófono"));}
 public void onTimeout(){handler.post(timeout);}
 private void accept(String h){handler.post(()->{try{String t=new org.json.JSONObject(h).optString("text").trim();if(!t.isEmpty()&&!t.contains("[unk]"))finishVoice(t,null);}catch(Exception ignored){}});}
 });
 handler.postDelayed(timeout,12000);
 }catch(Exception e){finishVoice(null,"No se pudo iniciar la escucha local");}
 }
 private void finishVoice(String text,String error){
 handler.removeCallbacks(timeout);PluginCall call=pending;pending=null;
 if(service!=null){service.stop();service.shutdown();service=null;}
 if(recognizer!=null){recognizer.close();recognizer=null;}
 if(call!=null){if(error!=null)call.reject(error);else{JSObject out=new JSObject();out.put("text",text);call.resolve(out);}}
 }
 private void cancelVoice(){finishVoice(null,"Escucha cancelada");}
 @PluginMethod public void cancelListen(PluginCall call){getActivity().runOnUiThread(()->{cancelVoice();call.resolve();});}
 private TextToSpeech engine;
 private boolean ready=false;
 @Override public void load(){getActivity().runOnUiThread(()->engine=new TextToSpeech(getContext(),status->{if(status==TextToSpeech.SUCCESS&&engine!=null){int result=engine.setLanguage(new Locale("es","AR"));ready=result>=TextToSpeech.LANG_AVAILABLE;}}));}
 @PluginMethod public void speak(PluginCall call){String message=call.getString("text","");getActivity().runOnUiThread(()->{if(!ready||engine==null||message.isEmpty()||message.length()>1000){call.reject("Lectura no disponible");return;}int result=engine.speak(message,TextToSpeech.QUEUE_FLUSH,null,"emp-accessibility");if(result==TextToSpeech.SUCCESS)call.resolve();else call.reject("Lectura no disponible");});}
 @PluginMethod public void stop(PluginCall call){getActivity().runOnUiThread(()->{cancelVoice();if(engine!=null)engine.stop();call.resolve();});}
 @Override protected void handleOnDestroy(){cancelVoice();if(engine!=null){engine.stop();engine.shutdown();engine=null;}if(model!=null){model.close();model=null;}ready=false;super.handleOnDestroy();}
}