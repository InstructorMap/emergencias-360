package com.emp.emergencias;

import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

/** Local clips only. Neither the caller nor the network supplies a path or URL. */
final class EmmaVoice {
 private static final String DIR="public/assets/compania360/voz/";
 private final Handler main=new Handler(Looper.getMainLooper());
 private JSONObject index;
 private MediaPlayer active;
 private long started;
 private final Runnable position=new Runnable(){
  public void run(){
   MediaPlayer player=active;
   if(player==null||started==0||events==null)return;
   try{events.progress(player.getCurrentPosition());}catch(RuntimeException ignored){return;}
   main.postDelayed(this,180);
  }
 };
 private final Runnable stalled=()->finish(false);
 private Events events;
 interface Events {
  default void start(JSONObject clip){}
  default void progress(int ms){}
  void done(boolean ok,boolean began);
 }
 private JSONObject find(Context context,String text){
  try{
   if(index==null){
    try(InputStream in=context.getAssets().open(DIR+"indice.json")){
     ByteArrayOutputStream bytes=new ByteArrayOutputStream();
     byte[] buf=new byte[4096];int n;
     while((n=in.read(buf))!=-1)bytes.write(buf,0,n);
     index=new JSONObject(new String(bytes.toByteArray(),StandardCharsets.UTF_8));
    }
   }
   return index.optJSONObject(text);
  }catch(Exception e){return null;}
 }
 boolean available(Context context,String text){return find(context,text)!=null;}
 boolean busy(){return active!=null;}
 void stop(){
  main.removeCallbacks(stalled);main.removeCallbacks(position);
  MediaPlayer player=active;active=null;events=null;started=0;
  if(player!=null)player.release();
 }
 private void finish(boolean ok){
  Events callback=events;
  boolean began=started!=0;
  stop();
  if(callback!=null)callback.done(ok,began);
 }
 boolean play(Context context,String text,boolean track,Events callback){
  stop();
  JSONObject clip=find(context,text);
  if(clip==null)return false;
  String name=clip.optString("id","");
  int duration=clip.optInt("ms",0);
  if(!name.matches("[A-Za-z0-9]+")||duration<200||duration>20000)return false;
  try(AssetFileDescriptor file=context.getAssets().openFd(DIR+name+".ogg")){
   MediaPlayer player=new MediaPlayer();active=player;events=callback;
   player.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA)
     .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
   player.setDataSource(file.getFileDescriptor(),file.getStartOffset(),file.getLength());
   player.setOnErrorListener((p,what,extra)->{if(p==active)finish(false);return true;});
   player.setOnCompletionListener(p->{
    // An error, aborted player or truncated question must never arm the microphone.
    if(p==active)finish(started!=0&&SystemClock.elapsedRealtime()-started>=duration-170);
   });
   player.setOnPreparedListener(p->{
    if(p!=active)return;
    try{
     if(Math.abs(p.getDuration()-duration)>180){finish(false);return;}
     main.removeCallbacks(stalled);
     p.start();started=SystemClock.elapsedRealtime();
     main.postDelayed(stalled,duration+2200);
     if(track){callback.start(clip);main.post(position);}
    }catch(RuntimeException e){if(p==active)finish(false);}
   });
   main.postDelayed(stalled,1300);
   player.prepareAsync();return true;
  }catch(Exception e){stop();return false;}
 }
}
