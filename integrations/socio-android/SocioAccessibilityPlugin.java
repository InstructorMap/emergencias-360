package com.emp.emergencias;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import android.speech.tts.TextToSpeech;
import java.util.Locale;
@CapacitorPlugin(name="SocioAccessibility")
public class SocioAccessibilityPlugin extends Plugin {
 @PluginMethod public void listen(PluginCall call){
 getActivity().runOnUiThread(()->{
 try{if(engine!=null)engine.stop();android.content.Intent intent=new android.content.Intent(android.speech.RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
 intent.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE_MODEL,android.speech.RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
 intent.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE,"es-AR");intent.putExtra(android.speech.RecognizerIntent.EXTRA_MAX_RESULTS,1);intent.putExtra(android.speech.RecognizerIntent.EXTRA_PREFER_OFFLINE,true);
 intent.putExtra(android.speech.RecognizerIntent.EXTRA_PROMPT,"Decí un comando de Emergencias 360");
 startActivityForResult(call,intent,"voiceResult");
 }catch(Exception e){call.reject("Reconocimiento de voz no disponible");}
 });}
 @com.getcapacitor.annotation.ActivityCallback private void voiceResult(PluginCall call,androidx.activity.result.ActivityResult result){
 if(call==null)return;
 if(result.getResultCode()!=android.app.Activity.RESULT_OK||result.getData()==null){call.reject("Reconocimiento cancelado");return;}
 java.util.ArrayList<String> words=result.getData().getStringArrayListExtra(android.speech.RecognizerIntent.EXTRA_RESULTS);
 if(words==null||words.isEmpty()){call.reject("No se reconoció un comando");return;}
 JSObject out=new JSObject();out.put("text",words.get(0));call.resolve(out);
 }
 private TextToSpeech engine;
 private boolean ready=false;
 @Override public void load(){getActivity().runOnUiThread(()->engine=new TextToSpeech(getContext(),status->{if(status==TextToSpeech.SUCCESS&&engine!=null){int result=engine.setLanguage(new Locale("es","AR"));ready=result>=TextToSpeech.LANG_AVAILABLE;}}));}
 @PluginMethod public void speak(PluginCall call){String message=call.getString("text","");getActivity().runOnUiThread(()->{if(!ready||engine==null||message.isEmpty()||message.length()>1000){call.reject("Lectura no disponible");return;}int result=engine.speak(message,TextToSpeech.QUEUE_FLUSH,null,"emp-accessibility");if(result==TextToSpeech.SUCCESS)call.resolve();else call.reject("Lectura no disponible");});}
 @PluginMethod public void stop(PluginCall call){getActivity().runOnUiThread(()->{if(engine!=null)engine.stop();call.resolve();});}
 @Override protected void handleOnDestroy(){if(engine!=null){engine.stop();engine.shutdown();engine=null;}ready=false;super.handleOnDestroy();}
}