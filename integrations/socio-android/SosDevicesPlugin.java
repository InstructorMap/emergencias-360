package com.emp.emergencias;
import com.getcapacitor.*;
import io.flic.flic2libandroid.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.net.*;
import java.io.*;
import java.util.*;
import javax.crypto.*;
import javax.crypto.spec.*;
@CapacitorPlugin(name="SosDevices", permissions={
 @com.getcapacitor.annotation.Permission(alias="flicNearby",strings={"android.permission.BLUETOOTH_SCAN","android.permission.BLUETOOTH_CONNECT"}),
 @com.getcapacitor.annotation.Permission(alias="flicLegacy",strings={"android.permission.ACCESS_FINE_LOCATION"})
})
public class SosDevicesPlugin extends Plugin {
 static android.content.SharedPreferences alertPrefs(android.content.Context c){return c.getSharedPreferences("emp_device_alert_preferences",0);}
 @PluginMethod public void getAlertPreferences(PluginCall call){
 android.content.SharedPreferences p=alertPrefs(getContext());JSObject out=new JSObject();out.put("tones",p.getBoolean("tones",true));out.put("voice",p.getBoolean("voice",false));call.resolve(out);
 }
 @PluginMethod public void setAlertPreferences(PluginCall call){
 Boolean tones=call.getBoolean("tones"),voice=call.getBoolean("voice");if(tones==null||voice==null){call.reject("Preferencias inválidas");return;}
 if(!alertPrefs(getContext()).edit().putBoolean("tones",tones).putBoolean("voice",voice).commit()){call.reject("No se pudieron guardar las preferencias");return;}call.resolve();
 }
 // Optional local speech; never announce dispatch or server acknowledgement here.
 static final class ConnectionVoice {
 private final android.content.Context context;
 private final android.os.Handler main=new android.os.Handler(android.os.Looper.getMainLooper());
 private android.speech.tts.TextToSpeech engine;private boolean ready=false,closed=false;private String pending;
 ConnectionVoice(android.content.Context c){context=c.getApplicationContext();}
 void announce(String message){main.post(()->{
 if(closed||!alertPrefs(context).getBoolean("voice",false))return;
 pending=message;
 if(engine==null){engine=new android.speech.tts.TextToSpeech(context,result->{main.post(()->{
 if(closed||engine==null)return;
 if(result==android.speech.tts.TextToSpeech.SUCCESS){ready=engine.setLanguage(new Locale("es","AR"))>=android.speech.tts.TextToSpeech.LANG_AVAILABLE;if(ready)engine.setAudioAttributes(new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_NOTIFICATION).setContentType(android.media.AudioAttributes.CONTENT_TYPE_SPEECH).build());}
 flush();
 });});}else if(ready)flush();
 });}
 private void flush(){if(!closed&&ready&&pending!=null&&alertPrefs(context).getBoolean("voice",false)){engine.speak(pending,android.speech.tts.TextToSpeech.QUEUE_FLUSH,null,"emp-device-state");}pending=null;}
 void close(){main.post(()->{closed=true;pending=null;if(engine!=null){engine.stop();engine.shutdown();engine=null;}});}
 }

 private String flicPermission(){return android.os.Build.VERSION.SDK_INT>=31?"flicNearby":"flicLegacy";}
 @PluginMethod public void prepareFlic(PluginCall call){
 if(android.os.Build.VERSION.SDK_INT>=23 && getPermissionState(flicPermission())!=PermissionState.GRANTED){
 requestPermissionForAlias(flicPermission(),call,"flicPermissionResult");return;
 }
 initFlic(call);
 }
 @com.getcapacitor.annotation.PermissionCallback private void flicPermissionResult(PluginCall call){
 if(getPermissionState(flicPermission())!=PermissionState.GRANTED){call.reject("Permiso Bluetooth denegado");return;}
 initFlic(call);
 }
 private void initFlic(PluginCall call){
 new android.os.Handler(android.os.Looper.getMainLooper()).post(()->{
 try{
 android.bluetooth.BluetoothManager bm=getContext().getSystemService(android.bluetooth.BluetoothManager.class);if(bm==null||bm.getAdapter()==null||!bm.getAdapter().isEnabled()){call.reject("Activá Bluetooth en Android antes de continuar.");return;}
 io.flic.flic2libandroid.Flic2Manager.initAndGetInstance(getContext().getApplicationContext(),new android.os.Handler(android.os.Looper.getMainLooper()));
 JSObject result=new JSObject();result.put("ready",true);result.put("sdk","2.1.1");call.resolve(result);
 }catch(Exception e){call.reject("No se pudo inicializar el pulsador Bluetooth");}
 });
 }
 private boolean flicScanning=false;
 private android.content.SharedPreferences flicBindings(){return getContext().getSharedPreferences("emp_flic_bindings",0);}
 private Flic2Manager flicManager(){return Flic2Manager.initAndGetInstance(getContext().getApplicationContext(),new android.os.Handler(android.os.Looper.getMainLooper()));}
 private void flicMain(PluginCall call,Runnable action){
 new android.os.Handler(android.os.Looper.getMainLooper()).post(()->{try{if(android.os.Build.VERSION.SDK_INT>=23&&getPermissionState(flicPermission())!=PermissionState.GRANTED){call.reject("Permiso Bluetooth requerido");return;}owner(call);action.run();}catch(Exception e){call.reject("Operación Bluetooth no disponible");}});
 }
 @PluginMethod public void pairFlic(PluginCall call){flicMain(call,()->{
 final String id=call.getString("owner").toLowerCase(Locale.ROOT);
 if(flicScanning||flicBindings().contains("owner")){call.reject("Ya existe una vinculación o búsqueda activa");return;}
 Flic2Manager manager=flicManager();flicScanning=true;
 try{manager.startScan(new Flic2ScanCallback(){
 @Override public void onDiscoveredAlreadyPairedButton(Flic2Button b){}
 @Override public void onDiscovered(String address){}
 @Override public void onConnected(){}
 @Override public void onAskToAcceptPairRequest(){JSObject e=new JSObject();e.put("message","Aceptá la solicitud de vinculación Android");notifyListeners("flicPairProgress",e);}
 @Override public void onComplete(int result,int subCode,Flic2Button b){
 flicScanning=false;
 if(result!=Flic2ScanCallback.RESULT_SUCCESS||b==null){String message;switch(result){case 2:message="Bluetooth apagado. Activá Bluetooth en Android y reintentá.";break;case 4:message="No se encontró el pulsador Bluetooth. Mantené presionado el pulsador al menos 6 segundos.";break;case 5:message="Pulsador Bluetooth conectado a otro dispositivo o aplicación. Desconectalo antes de vincular.";break;case 8:message="Aceptá la solicitud de vinculación de Android.";break;default:message="Vinculación Bluetooth fallida ("+result+"/"+subCode+").";}call.reject(message);return;}
 if(!flicBindings().edit().putString("owner",id).putString("address",b.getBdAddr()).commit()){manager.forgetButton(b);call.reject("No se pudo guardar la vinculación");return;}
 JSObject out=new JSObject();out.put("bound",true);out.put("name",b.getName());out.put("state",b.getConnectionState());call.resolve(out);
 }
 });}catch(Exception e){flicScanning=false;call.reject("No se pudo buscar el pulsador Bluetooth");}
 });}
 @PluginMethod public void flicStatus(PluginCall call){flicMain(call,()->{
 String id=call.getString("owner").toLowerCase(Locale.ROOT);JSObject out=new JSObject();
 boolean own=id.equals(flicBindings().getString("owner",""));Flic2Button b=own?flicManager().getButtonByBdAddr(flicBindings().getString("address","")):null;
 out.put("bound",b!=null);out.put("reserved",flicBindings().contains("owner")&&!own);
 if(b!=null){out.put("name",b.getName());out.put("state",b.getConnectionState());}call.resolve(out);
 });}
 @PluginMethod public void pendingFlicEvents(PluginCall call){worker.execute(()->{
 try{String id=owner(call);JSArray rows=new JSArray();java.io.File file=getContext().getDatabasePath("emp-flic-events.db");
 if(file.exists())try(android.database.sqlite.SQLiteDatabase db=android.database.sqlite.SQLiteDatabase.openDatabase(file.getPath(),null,android.database.sqlite.SQLiteDatabase.OPEN_READONLY);android.database.Cursor c=db.rawQuery("SELECT id,detected_at,queued FROM events WHERE owner=? ORDER BY detected_at LIMIT 100",new String[]{id})){
 while(c.moveToNext()){JSObject row=new JSObject();row.put("event_id",c.getString(0));row.put("detected_at",c.getLong(1));row.put("queued",c.getInt(2)!=0);rows.put(row);}
 }
 JSObject out=new JSObject();out.put("events",rows);call.resolve(out);
 }catch(Exception e){call.reject("No se pudo leer el registro Bluetooth");}
 });}
 @PluginMethod public void acknowledgeFlicEvent(PluginCall call){worker.execute(()->{
 try{String id=owner(call);String event=java.util.UUID.fromString(call.getString("event_id","")).toString();
 try(android.database.sqlite.SQLiteDatabase db=android.database.sqlite.SQLiteDatabase.openDatabase(getContext().getDatabasePath("emp-flic-events.db").getPath(),null,android.database.sqlite.SQLiteDatabase.OPEN_READWRITE)){db.delete("events","owner=? AND id=?",new String[]{id,event});}call.resolve();
 }catch(Exception e){call.reject("No se pudo confirmar el evento Bluetooth");}
 });}
 @PluginMethod public void prepareFlicMonitor(PluginCall call){worker.execute(()->{try{
 String id=owner(call);if(!id.equals(flicBindings().getString("owner","")))throw new IOException();
 byte[] random=new byte[32];new java.security.SecureRandom().nextBytes(random);String token=hex(random);Arrays.fill(random,(byte)0);
 FlicNativeSync.save(getContext(),id,token,call.getString("apiKey",""));JSObject out=new JSObject();out.put("hash",hex(java.security.MessageDigest.getInstance("SHA-256").digest(token.getBytes("UTF-8"))));call.resolve(out);
 }catch(Exception e){call.reject("No se pudo preparar credencial Bluetooth");}});}
 @PluginMethod public void startFlicMonitor(PluginCall call){flicMain(call,()->{
 String id=call.getString("owner").toLowerCase(Locale.ROOT);
 if(!id.equals(flicBindings().getString("owner",""))||flicManager().getButtonByBdAddr(flicBindings().getString("address",""))==null){call.reject("Vinculá el pulsador primero");return;}
 FlicNativeSync.enable(getContext(),id);getContext().startForegroundService(new android.content.Intent(getContext(),FlicMonitorService.class).putExtra("owner",id));call.resolve();
 });}
 @PluginMethod public void stopFlicMonitor(PluginCall call){FlicNativeSync.disable(getContext());getContext().stopService(new android.content.Intent(getContext(),FlicMonitorService.class));call.resolve();}
 @PluginMethod public void unlinkFlic(PluginCall call){flicMain(call,()->{
 String id=call.getString("owner").toLowerCase(Locale.ROOT);
 if(flicScanning||!id.equals(flicBindings().getString("owner",""))){call.reject("Vinculación no pertenece a esta cuenta");return;}
 FlicNativeSync.disable(getContext());getContext().stopService(new android.content.Intent(getContext(),FlicMonitorService.class));
 Flic2Manager m=flicManager();Flic2Button b=m.getButtonByBdAddr(flicBindings().getString("address",""));if(b!=null){b.disconnectOrAbortPendingConnection();m.forgetButton(b);}
 if(!flicBindings().edit().clear().commit()){call.reject("No se pudo eliminar la vinculación");return;}call.resolve();
 });}
 private final java.util.concurrent.ExecutorService worker=java.util.concurrent.Executors.newSingleThreadExecutor();
 @PluginMethod public void discover(PluginCall call){
 worker.execute(()->{JSArray result=new JSArray();Set<String> seen=new HashSet<>();
 try(DatagramSocket socket=new DatagramSocket(null)){
 socket.setReuseAddress(true);socket.bind(new InetSocketAddress(7000));socket.setBroadcast(true);socket.setSoTimeout(500);
 for(NetworkInterface ni:Collections.list(NetworkInterface.getNetworkInterfaces())){if(!ni.isUp()||ni.isLoopback())continue;for(InterfaceAddress a:ni.getInterfaceAddresses()){if(!(a.getAddress() instanceof Inet4Address)||!a.getAddress().isSiteLocalAddress()||a.getBroadcast()==null)continue;byte[] req=TuyaProtocol.request(a.getAddress().getHostAddress());socket.send(new DatagramPacket(req,req.length,a.getBroadcast(),7000));}}
 long until=android.os.SystemClock.elapsedRealtime()+20000;
 while(android.os.SystemClock.elapsedRealtime()<until){byte[] buf=new byte[4096];DatagramPacket p=new DatagramPacket(buf,buf.length);try{socket.receive(p);}catch(SocketTimeoutException e){continue;}if(!p.getAddress().isSiteLocalAddress())continue;try{String d=TuyaProtocol.decode(buf,p.getLength());String ip=p.getAddress().getHostAddress();if(d.contains("version=3.5")&&d.contains("gwId=")&&seen.add(ip)){JSObject item=new JSObject();item.put("ip",ip);item.put("description",d);result.put(item);}}catch(Exception ignored){}}
 JSObject out=new JSObject();out.put("devices",result);call.resolve(out);
 }catch(Exception e){call.reject("No se pudo completar el descubrimiento local");}});
 }
 // Discovery is only a locator hint. Every recovered address must pass the existing
 // authenticated Tuya handshake and DP1 validation before becoming active.
 static android.content.SharedPreferences wifiLocator(android.content.Context c){return c.getSharedPreferences("emp_wifi_locator_v1",0);}
 static String knownWifiId(android.content.Context c,String owner){android.content.SharedPreferences p=wifiLocator(c);return owner.equals(p.getString("owner",""))?p.getString("device",""): "";}
 static String recoveredWifiHost(android.content.Context c,String owner,String original){android.content.SharedPreferences p=wifiLocator(c);return owner.equals(p.getString("owner",""))?p.getString("host",original):original;}
 static void rememberWifiLocator(android.content.Context c,String owner,String id,String host){wifiLocator(c).edit().putString("owner",owner).putString("device",id).putString("host",host).commit();}
 static Map<String,String> wifiAnnouncements(long durationMs){
 Map<String,String> found=new HashMap<>();
 try(DatagramSocket socket=new DatagramSocket(null)){
 socket.setReuseAddress(true);socket.bind(new InetSocketAddress(7000));socket.setBroadcast(true);socket.setSoTimeout(300);
 for(NetworkInterface ni:Collections.list(NetworkInterface.getNetworkInterfaces())){if(!ni.isUp()||ni.isLoopback())continue;for(InterfaceAddress a:ni.getInterfaceAddresses()){if(!(a.getAddress() instanceof Inet4Address)||!a.getAddress().isSiteLocalAddress()||a.getBroadcast()==null)continue;try{byte[] req=TuyaProtocol.request(a.getAddress().getHostAddress());socket.send(new DatagramPacket(req,req.length,a.getBroadcast(),7000));}catch(Exception ignored){}}}
 long until=android.os.SystemClock.elapsedRealtime()+durationMs;
 while(android.os.SystemClock.elapsedRealtime()<until&&!Thread.currentThread().isInterrupted()){
 byte[] buf=new byte[4096];DatagramPacket p=new DatagramPacket(buf,buf.length);try{socket.receive(p);}catch(SocketTimeoutException e){continue;}
 if(!(p.getAddress() instanceof Inet4Address)||!p.getAddress().isSiteLocalAddress())continue;
 try{String d=TuyaProtocol.decode(buf,p.getLength());if(!d.contains(" | version=3.5"))continue;java.util.regex.Matcher m=java.util.regex.Pattern.compile(" \\| gwId=([A-Za-z0-9_-]{6,128})(?: \\||$)").matcher(d);if(m.find()){String ip=p.getAddress().getHostAddress(),id=m.group(1);String previous=found.get(ip);found.put(ip,previous==null||previous.equals(id)?id:"");}}catch(Exception ignored){}
 }
 }catch(Exception ignored){}return found;
 }
 @PluginMethod public void recoveryStatus(PluginCall call){
 try{String id=owner(call);android.content.Context c=getContext();android.os.PowerManager pm=c.getSystemService(android.os.PowerManager.class);android.bluetooth.BluetoothManager bm=c.getSystemService(android.bluetooth.BluetoothManager.class);JSObject o=new JSObject();
 boolean permission=android.os.Build.VERSION.SDK_INT<23||getPermissionState(flicPermission())==PermissionState.GRANTED;
 o.put("bluetoothPermission",permission);boolean bt=false;try{bt=permission&&bm!=null&&bm.getAdapter()!=null&&bm.getAdapter().isEnabled();}catch(SecurityException ignored){}o.put("bluetoothEnabled",bt);
 o.put("notificationsEnabled",c.getSystemService(android.app.NotificationManager.class).areNotificationsEnabled());
 o.put("batteryExempt",pm!=null&&pm.isIgnoringBatteryOptimizations(c.getPackageName()));
 o.put("wifiConfigured",id.equals(SosNativeSync.owner(c)));o.put("bluetoothConfigured",id.equals(FlicNativeSync.owner(c)));o.put("wifiIdentityKnown",!knownWifiId(c,id).isEmpty());call.resolve(o);
 }catch(Exception e){call.reject("No se pudo consultar la recuperación");}
 }
 @PluginMethod public void resumeMonitors(PluginCall call){worker.execute(()->{try{
 String id=owner(call);android.content.Context c=getContext();JSObject out=new JSObject();boolean wifi=false,ble=false;
 if(id.equals(SosNativeSync.owner(c))){try{byte[] p=readVault(c,id);Arrays.fill(p,(byte)0);if(id.equals(SosNativeSync.read(c).getString("owner"))){c.startForegroundService(new android.content.Intent(c,SosMonitorService.class).putExtra("owner",id));wifi=true;}}catch(Exception ignored){}}
 if(id.equals(FlicNativeSync.owner(c))&&id.equals(flicBindings().getString("owner",""))){try{if(id.equals(FlicNativeSync.read(c).getString("owner"))){c.startForegroundService(new android.content.Intent(c,FlicMonitorService.class).putExtra("owner",id));ble=true;}}catch(Exception ignored){}}
 out.put("wifi",wifi);out.put("bluetooth",ble);call.resolve(out);
 }catch(Exception e){call.reject("No se pudo restaurar la supervisión");}});}
 private static final String ALIAS="emp.sos.local.v1";
 private File vault(){return new File(getContext().getNoBackupFilesDir(),"sos-device.v1");}
 private java.security.KeyStore store() throws Exception {java.security.KeyStore k=java.security.KeyStore.getInstance("AndroidKeyStore");k.load(null);return k;}
 private javax.crypto.SecretKey vaultKey(boolean create)throws Exception{
 java.security.KeyStore k=store();if(k.containsAlias(ALIAS))return (javax.crypto.SecretKey)k.getKey(ALIAS,null);
 if(!create)throw new IOException("Missing key");
 KeyGenerator g=KeyGenerator.getInstance("AES","AndroidKeyStore");
 g.init(new android.security.keystore.KeyGenParameterSpec.Builder(ALIAS,android.security.keystore.KeyProperties.PURPOSE_ENCRYPT|android.security.keystore.KeyProperties.PURPOSE_DECRYPT).setBlockModes("GCM").setEncryptionPaddings("NoPadding").setKeySize(256).build());return g.generateKey();
 }
 private void saveBinding(String owner,String host,byte[] key)throws Exception{
 byte[] ip=host.getBytes(java.nio.charset.StandardCharsets.UTF_8);
 byte[] plain=java.nio.ByteBuffer.allocate(1+ip.length+key.length).put((byte)ip.length).put(ip).put(key).array();
 try{Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,vaultKey(true));c.updateAAD(("emp.sos.binding.v1:"+owner).getBytes("UTF-8"));byte[] enc=c.doFinal(plain),iv=c.getIV();
 android.util.AtomicFile file=new android.util.AtomicFile(vault());FileOutputStream out=file.startWrite();try{out.write(iv.length);out.write(iv);out.write(enc);file.finishWrite(out);}catch(Exception e){file.failWrite(out);throw e;}
 }finally{Arrays.fill(plain,(byte)0);}
 }
 static byte[] readVault(android.content.Context context,String owner)throws Exception{
 byte[] data=new android.util.AtomicFile(new File(context.getNoBackupFilesDir(),"sos-device.v1")).readFully();if(data.length<30||data.length>128||data[0]!=12)throw new IOException("Invalid vault");
 Cipher c=Cipher.getInstance("AES/GCM/NoPadding");java.security.KeyStore ks=java.security.KeyStore.getInstance("AndroidKeyStore");ks.load(null);c.init(Cipher.DECRYPT_MODE,(javax.crypto.SecretKey)ks.getKey(ALIAS,null),new GCMParameterSpec(128,data,1,12));c.updateAAD(("emp.sos.binding.v1:"+owner).getBytes("UTF-8"));return c.doFinal(data,13,data.length-13);
 }
 private byte[] readBinding(String owner)throws Exception{return readVault(getContext(),owner);}
 @PluginMethod public void prepareMonitor(PluginCall call){worker.execute(()->{try{String id=owner(call);byte[] p=readBinding(id);Arrays.fill(p,(byte)0);byte[] random=new byte[32];new java.security.SecureRandom().nextBytes(random);String token=hex(random);Arrays.fill(random,(byte)0);SosNativeSync.save(getContext(),id,token,call.getString("apiKey",""));JSObject out=new JSObject();out.put("hash",hex(java.security.MessageDigest.getInstance("SHA-256").digest(token.getBytes("UTF-8"))));call.resolve(out);}catch(Exception e){call.reject("No se pudo preparar credencial");}});}
 static String hex(byte[] b){StringBuilder s=new StringBuilder();for(byte x:b)s.append(String.format(java.util.Locale.ROOT,"%02x",x&255));return s.toString();}
 @PluginMethod public void startMonitor(PluginCall call){worker.execute(()->{byte[] p=null;try{String id=owner(call);p=readBinding(id);android.content.Intent i=new android.content.Intent(getContext(),SosMonitorService.class).putExtra("owner",id);SosNativeSync.enable(getContext(),id);getContext().startForegroundService(i);call.resolve();}catch(Exception e){call.reject("No se pudo iniciar la supervisión");}finally{if(p!=null)Arrays.fill(p,(byte)0);}});}
 @PluginMethod public void stopMonitor(PluginCall call){SosNativeSync.disable(getContext());getContext().stopService(new android.content.Intent(getContext(),SosMonitorService.class));call.resolve();}
 @PluginMethod public void pendingEvents(PluginCall call){worker.execute(()->{try(SosEventQueue q=new SosEventQueue(getContext());android.database.Cursor c=q.getReadableDatabase().rawQuery("SELECT id,detected_at FROM events WHERE owner=? AND acknowledged=0 ORDER BY detected_at LIMIT 50",new String[]{owner(call)})){JSArray rows=new JSArray();while(c.moveToNext()){JSObject row=new JSObject();row.put("id",c.getString(0));row.put("detectedAt",c.getLong(1));rows.put(row);}JSObject out=new JSObject();out.put("events",rows);call.resolve(out);}catch(Exception e){call.reject("No se pudo leer la cola");}});}
 @PluginMethod public void acknowledgeEvent(PluginCall call){worker.execute(()->{try(SosEventQueue q=new SosEventQueue(getContext())){android.content.ContentValues v=new android.content.ContentValues();v.put("acknowledged",1);q.getWritableDatabase().update("events",v,"owner=? AND id=?",new String[]{owner(call),call.getString("id","")});call.resolve();}catch(Exception e){call.reject("No se pudo confirmar el evento");}});}
 @PluginMethod public void bindingStatus(PluginCall call){worker.execute(()->{JSObject out=new JSObject();byte[] plain=null;try{if(!vault().exists()){out.put("bound",false);}else{plain=readBinding(owner(call));int n=plain[0]&255;if(n<7||n>15||plain.length!=1+n+16)throw new IOException();out.put("bound",true);out.put("ip",recoveredWifiHost(getContext(),owner(call),new String(plain,1,n,"UTF-8")));}out.put("monitoring",SosMonitorService.isMonitoring(owner(call)));call.resolve(out);}catch(Exception e){call.reject("Vinculación no recuperable; desvinculá y volvé a vincular");}finally{if(plain!=null)Arrays.fill(plain,(byte)0);}});}
 @PluginMethod public void unlink(PluginCall call){worker.execute(()->{try{if(vault().exists()){byte[] p=readBinding(owner(call));Arrays.fill(p,(byte)0);}SosNativeSync.disable(getContext());getContext().stopService(new android.content.Intent(getContext(),SosMonitorService.class));wifiLocator(getContext()).edit().clear().commit();store().deleteEntry(ALIAS);new android.util.AtomicFile(vault()).delete();JSObject out=new JSObject();out.put("bound",false);call.resolve(out);}catch(Exception e){call.reject("No se pudo eliminar la vinculación");}});}
 @PluginMethod public void verify(PluginCall call){authenticate(call,false);}
 @PluginMethod public void bind(PluginCall call){authenticate(call,true);}
 private String owner(PluginCall call)throws IOException{String id=call.getString("owner","");if(!id.matches("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"))throw new IOException("Missing account");return id.toLowerCase(java.util.Locale.ROOT);}
 private void authenticate(PluginCall call,boolean persist){
 String host=call.getString("ip","");byte[] key=call.getString("key","").getBytes(java.nio.charset.StandardCharsets.UTF_8);
 if(!host.matches("[0-9.]{7,15}")||key.length!=16){Arrays.fill(key,(byte)0);call.reject("IP o clave inválida");return;}
 worker.execute(()->{byte[] session=null;try(Socket s=new Socket()){
 InetAddress address=InetAddress.getByName(host);if(!(address instanceof Inet4Address)||!address.isSiteLocalAddress())throw new IOException();
 s.connect(new InetSocketAddress(address,6668),3000);s.setSoTimeout(5000);
 DataInputStream in=new DataInputStream(s.getInputStream());OutputStream os=s.getOutputStream();
 byte[] local=new byte[16];new java.security.SecureRandom().nextBytes(local);
 os.write(TuyaProtocol.frame(key,1,3,local));os.flush();TuyaProtocol.Reply reply=TuyaProtocol.read(in,key);
 if(reply.cmd!=4||reply.body.length!=52||!java.security.MessageDigest.isEqual(TuyaProtocol.mac(key,local),Arrays.copyOfRange(reply.body,20,52)))throw new IOException();
 byte[] remote=Arrays.copyOfRange(reply.body,4,20);os.write(TuyaProtocol.frame(key,2,5,TuyaProtocol.mac(key,remote)));os.flush();
 byte[] xor=new byte[16];for(int i=0;i<16;i++)xor[i]=(byte)(local[i]^remote[i]);Cipher x=Cipher.getInstance("AES/GCM/NoPadding");x.init(1,new SecretKeySpec(key,"AES"),new GCMParameterSpec(128,Arrays.copyOf(local,12)));session=Arrays.copyOf(x.doFinal(xor),16);
 os.write(TuyaProtocol.frame(session,3,16,"{}".getBytes("UTF-8")));os.flush();TuyaProtocol.Reply q=TuyaProtocol.read(in,session);String raw=new String(q.body,"UTF-8");int a=raw.indexOf('{'),z=raw.lastIndexOf('}');if(a<0||z<a)throw new IOException();org.json.JSONObject j=new org.json.JSONObject(raw.substring(a,z+1));org.json.JSONObject d=j.optJSONObject("dps");if(d==null&&j.optJSONObject("data")!=null)d=j.optJSONObject("data").optJSONObject("dps");if(d==null||!(d.opt("1") instanceof Boolean))throw new IOException();
 if(persist){String id=owner(call);if(SosNativeSync.owner(getContext())!=null)throw new IOException("Stop monitor before rebind");if(vault().exists()){byte[] old=readBinding(id);Arrays.fill(old,(byte)0);}saveBinding(id,host,key);wifiLocator(getContext()).edit().clear().commit();}
 JSObject out=new JSObject();out.put("bound",persist);out.put("verified",true);out.put("switchState",d.optBoolean("1"));out.put("monitoring",false);call.resolve(out);
 }catch(Exception e){call.reject("No se pudo autenticar o consultar el pulsador");}finally{Arrays.fill(key,(byte)0);if(session!=null)Arrays.fill(session,(byte)0);}});
 }
}
