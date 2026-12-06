package com.emp.emergencias;
import android.content.*;
import android.database.Cursor;
import android.util.AtomicFile;
import java.io.*;
import java.net.*;
import java.security.*;
import javax.crypto.*;
import javax.crypto.spec.*;
import org.json.*;
final class FlicNativeSync {
 static final String ALIAS="emp.flic.sync.v1";
 static AtomicFile file(Context c){return new AtomicFile(new File(c.getNoBackupFilesDir(),"flic-sync.v1"));}
 static javax.crypto.SecretKey key(boolean create)throws Exception{KeyStore k=KeyStore.getInstance("AndroidKeyStore");k.load(null);if(k.containsAlias(ALIAS))return (javax.crypto.SecretKey)k.getKey(ALIAS,null);if(!create)throw new IOException();KeyGenerator g=KeyGenerator.getInstance("AES","AndroidKeyStore");g.init(new android.security.keystore.KeyGenParameterSpec.Builder(ALIAS,3).setBlockModes("GCM").setEncryptionPaddings("NoPadding").setKeySize(256).build());return g.generateKey();}
 static void save(Context c,String owner,String token,String api)throws Exception{if(api.isEmpty())throw new IOException();Cipher x=Cipher.getInstance("AES/GCM/NoPadding");x.init(1,key(true));byte[] data=x.doFinal(new JSONObject().put("owner",owner).put("token",token).put("api",api).toString().getBytes("UTF-8"));AtomicFile f=file(c);FileOutputStream o=f.startWrite();try{o.write(x.getIV());o.write(data);f.finishWrite(o);}catch(Exception e){f.failWrite(o);throw e;}}
 static JSONObject read(Context c)throws Exception{byte[] b=file(c).readFully();Cipher x=Cipher.getInstance("AES/GCM/NoPadding");x.init(2,key(false),new GCMParameterSpec(128,b,0,12));return new JSONObject(new String(x.doFinal(b,12,b.length-12),"UTF-8"));}
 static void enable(Context c,String owner){c.getSharedPreferences("flic-monitor",0).edit().putString("owner",owner).commit();}
 static void disable(Context c){c.getSharedPreferences("flic-monitor",0).edit().clear().commit();file(c).delete();}
 static String owner(Context c){return c.getSharedPreferences("flic-monitor",0).getString("owner",null);}
 static boolean send(JSONObject cred,boolean connected,String id,long time,boolean queued)throws Exception{JSONObject b=new JSONObject().put("p_owner",cred.getString("owner")).put("p_token",cred.getString("token")).put("p_connected",connected);if(id!=null)b.put("p_event",id).put("p_detected",java.time.Instant.ofEpochMilli(time).toString()).put("p_queued",queued);HttpURLConnection h=(HttpURLConnection)new URL("https://ebrukqxnhfpatoeukaqc.supabase.co/rest/v1/rpc/flic_monitor_receive_auto").openConnection();try{h.setConnectTimeout(5000);h.setReadTimeout(5000);h.setRequestMethod("POST");h.setRequestProperty("apikey",cred.getString("api"));h.setRequestProperty("Content-Type","application/json");h.setDoOutput(true);try(OutputStream o=h.getOutputStream()){o.write(b.toString().getBytes("UTF-8"));}if(h.getResponseCode()!=200)return false;try(BufferedReader r=new BufferedReader(new InputStreamReader(h.getInputStream(),"UTF-8"))){return "true".equals(r.readLine());}}finally{h.disconnect();}}
 static void drain(Context c,String owner,boolean connected)throws Exception{
 JSONObject cred=read(c);if(!owner.equals(cred.getString("owner"))||!owner.equals(owner(c)))return;
 if(!send(cred,connected,null,0,false))return;
 java.io.File path=c.getDatabasePath("emp-flic-events.db");if(!path.exists())return;
 try(android.database.sqlite.SQLiteDatabase db=android.database.sqlite.SQLiteDatabase.openDatabase(path.getPath(),null,android.database.sqlite.SQLiteDatabase.OPEN_READWRITE)){
 java.util.ArrayList<Object[]> rows=new java.util.ArrayList<>();
 try(Cursor cur=db.rawQuery("SELECT id,detected_at,queued FROM events WHERE owner=? ORDER BY detected_at LIMIT 20",new String[]{owner})){while(cur.moveToNext())rows.add(new Object[]{cur.getString(0),cur.getLong(1),cur.getInt(2)!=0});}
 for(Object[] row:rows){if(!owner.equals(owner(c))||!send(cred,connected,(String)row[0],(Long)row[1],(Boolean)row[2]))break;db.delete("events","owner=? AND id=?",new String[]{owner,(String)row[0]});}
 }
 }
}
