package com.emp.emergencias;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.net.*;
import java.io.*;
import java.util.*;
import javax.crypto.*;
import javax.crypto.spec.*;
@CapacitorPlugin(name="SosDevices")
public class SosDevicesPlugin extends Plugin {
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
 @PluginMethod public void verify(PluginCall call){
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
 JSObject out=new JSObject();out.put("verified",true);out.put("switchState",d.optBoolean("1"));out.put("monitoring",false);call.resolve(out);
 }catch(Exception e){call.reject("No se pudo autenticar o consultar el pulsador");}finally{Arrays.fill(key,(byte)0);if(session!=null)Arrays.fill(session,(byte)0);}});
 }
}
