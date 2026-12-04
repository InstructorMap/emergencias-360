package com.emp.emergencias;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import android.speech.tts.TextToSpeech;
import java.util.Locale;
@CapacitorPlugin(name="SocioAccessibility")
public class SocioAccessibilityPlugin extends Plugin {
 private TextToSpeech engine;
 private boolean ready=false;
 @Override public void load(){getActivity().runOnUiThread(()->engine=new TextToSpeech(getContext(),status->{if(status==TextToSpeech.SUCCESS&&engine!=null){int result=engine.setLanguage(new Locale("es","AR"));ready=result>=TextToSpeech.LANG_AVAILABLE;}}));}
 @PluginMethod public void speak(PluginCall call){String message=call.getString("text","");getActivity().runOnUiThread(()->{if(!ready||engine==null||message.isEmpty()||message.length()>1000){call.reject("Lectura no disponible");return;}int result=engine.speak(message,TextToSpeech.QUEUE_FLUSH,null,"emp-accessibility");if(result==TextToSpeech.SUCCESS)call.resolve();else call.reject("Lectura no disponible");});}
 @PluginMethod public void stop(PluginCall call){getActivity().runOnUiThread(()->{if(engine!=null)engine.stop();call.resolve();});}
 @Override protected void handleOnDestroy(){if(engine!=null){engine.stop();engine.shutdown();engine=null;}ready=false;super.handleOnDestroy();}
}