package com.emp.iotdiagnostics;
import android.app.Activity;
import android.os.Bundle;
import android.widget.*;
import java.net.*;
public class MainActivity extends Activity {
 // Discovery framing reference: github.com/jasonacox/tinytuya (scanner.py, message_helper.py, udp_helper.py).
 static byte[] discoveryKey() throws Exception {return java.security.MessageDigest.getInstance("MD5").digest("yGAdlopoPVldABfn".getBytes("UTF-8"));}
 static byte[] request(String ip) throws Exception {
 byte[] body=new org.json.JSONObject().put("from","app").put("ip",ip).toString().getBytes("UTF-8");
 byte[] h=java.nio.ByteBuffer.allocate(18).putInt(0x6699).putShort((short)0).putInt(0).putInt(0x25).putInt(body.length+28).array();
 byte[] nonce=new byte[12];new java.security.SecureRandom().nextBytes(nonce);
 javax.crypto.Cipher cipher=javax.crypto.Cipher.getInstance("AES/GCM/NoPadding");
 cipher.init(javax.crypto.Cipher.ENCRYPT_MODE,new javax.crypto.spec.SecretKeySpec(discoveryKey(),"AES"),new javax.crypto.spec.GCMParameterSpec(128,nonce));
 cipher.updateAAD(h,4,14);byte[] encrypted=cipher.doFinal(body);
 return java.nio.ByteBuffer.allocate(18+12+encrypted.length+4).put(h).put(nonce).put(encrypted).putInt(0x9966).array();
 }
 static String decode(byte[] data,int n) throws Exception {
 if(n<50||java.nio.ByteBuffer.wrap(data).getInt()!=0x6699)throw new IllegalArgumentException("Formato distinto de 6699");
 int len=java.nio.ByteBuffer.wrap(data).getInt(14);if(len<28||len!=n-22||java.nio.ByteBuffer.wrap(data).getInt(n-4)!=0x9966)throw new IllegalArgumentException("Longitud o cierre incorrecto: "+len+" / "+n);
 javax.crypto.Cipher cipher=javax.crypto.Cipher.getInstance("AES/GCM/NoPadding");
 cipher.init(javax.crypto.Cipher.DECRYPT_MODE,new javax.crypto.spec.SecretKeySpec(discoveryKey(),"AES"),new javax.crypto.spec.GCMParameterSpec(128,data,18,12));
 cipher.updateAAD(data,4,14);byte[] plain=cipher.doFinal(data,30,n-34);
 String s=new String(plain,"UTF-8");int start=s.indexOf('{'),end=s.lastIndexOf('}');if(start<0||end<start)throw new IllegalArgumentException("AES-GCM válido, sin JSON");
 org.json.JSONObject j=new org.json.JSONObject(s.substring(start,end+1));return " | version="+j.optString("version","?")+" | productKey="+j.optString("productKey","?")+" | gwId="+j.optString("gwId","?");
 }
 public void onCreate(Bundle b){super.onCreate(b); LinearLayout l=new LinearLayout(this);l.setOrientation(1);l.setPadding(32,64,32,32);ScrollView scroll=new ScrollView(this);scroll.addView(l);setContentView(scroll);
 TextView title=new TextView(this);title.setText("Emergencias 360 | IoT tester v0.4\nSimulación: sin alertas ni cambios de dispositivo");title.setTextSize(20);l.addView(title);
 EditText ip=new EditText(this);ip.setSingleLine(true);ip.setText("192.168.1.48");l.addView(ip);
 Button test=new Button(this);test.setText("Comprobar TCP 6668");l.addView(test);TextView out=new TextView(this);
 test.setOnClickListener(v->{String host=ip.getText().toString().trim();if(!host.matches("192\\.168\\.\\d{1,3}\\.\\d{1,3}")){out.setText("Ingresá una IP privada 192.168.x.x");return;}for(String p:host.split("\\.")){if(Integer.parseInt(p)>255){out.setText("IP inválida");return;}}test.setEnabled(false);out.setText("Comprobando...");new Thread(()->{String result;try(Socket s=new Socket()){s.connect(new InetSocketAddress(host,6668),3000);result="TCP 6668 accesible. No confirma protocolo ni identidad."; }catch(Exception e){result="Sin conexión TCP: "+e.getClass().getSimpleName();}final String msg=result;runOnUiThread(()->{out.setText(msg);test.setEnabled(true);});}).start();});
 Button scan=new Button(this);scan.setText("Diagnóstico integral (120 s)");l.addView(scan);
 Button self=new Button(this);self.setText("Autoprueba criptográfica");l.addView(self);self.setOnClickListener(v->{try{byte[] frame=request("192.168.1.48");out.append("Autoprueba: "+decode(frame,frame.length)+" | AES-GCM OK\n");}catch(Exception e){out.append("Autoprueba: "+e.getClass().getSimpleName()+"\n");}});Button share=new Button(this);share.setText("Compartir diagnóstico");l.addView(share);l.addView(out);
 share.setOnClickListener(v->{android.content.Intent i=new android.content.Intent(android.content.Intent.ACTION_SEND);i.setType("text/plain");i.putExtra(android.content.Intent.EXTRA_TEXT,out.getText().toString());startActivity(android.content.Intent.createChooser(i,"Exportar diagnóstico"));});
 scan.setOnClickListener(v->{scan.setEnabled(false);test.setEnabled(false);out.setText("Escuchando anuncios UDP 6666, 6667 y 7000. Se enviará una consulta de identificación al pulsador.\n");String target=ip.getText().toString().trim();getWindow().addFlags(128);new Thread(()->{ android.net.wifi.WifiManager.MulticastLock lock=null; try { android.net.wifi.WifiManager wifi=(android.net.wifi.WifiManager)getApplicationContext().getSystemService(WIFI_SERVICE); lock=wifi.createMulticastLock("e360-diagnostics"); lock.setReferenceCounted(false); lock.acquire(); runOnUiThread(()->out.append("Multicast habilitado.\n")); } catch(Exception e){runOnUiThread(()->out.append("Multicast no disponible.\n"));}
 java.util.concurrent.ExecutorService pool=java.util.concurrent.Executors.newFixedThreadPool(3);
 java.util.concurrent.atomic.AtomicInteger received=new java.util.concurrent.atomic.AtomicInteger(),decodedCount=new java.util.concurrent.atomic.AtomicInteger(); long end=android.os.SystemClock.elapsedRealtime()+120000;
 new Thread(()->{try{Thread.sleep(1200);}catch(InterruptedException e){return;}try(DatagramSocket sender=new DatagramSocket()){if(!target.matches("192\\.168\\.\\d{1,3}\\.\\d{1,3}"))throw new IllegalArgumentException();for(String part:target.split("\\."))if(Integer.parseInt(part)>255)throw new IllegalArgumentException();InetAddress dst=InetAddress.getByName(target);sender.connect(dst,7000);byte[] req=request(sender.getLocalAddress().getHostAddress());sender.send(new DatagramPacket(req,req.length,dst,7000));runOnUiThread(()->out.append("Consulta de identificación enviada a IP objetivo.\n"));sender.setSoTimeout(8000);byte[] buf=new byte[4096];DatagramPacket reply=new DatagramPacket(buf,buf.length);sender.receive(reply);String msg="Respuesta directa: "+reply.getLength()+" bytes"+decode(buf,reply.getLength())+"\n";runOnUiThread(()->out.append(msg));}catch(Exception e){runOnUiThread(()->out.append("Consulta directa: "+e.getClass().getSimpleName()+"\n"));}}).start();
 for(int port:new int[]{6666,6667,7000})pool.submit(()->{try(DatagramSocket sock=new DatagramSocket(null)){sock.setReuseAddress(true);sock.bind(new InetSocketAddress(port));sock.setSoTimeout(1000);byte[] buf=new byte[4096];while(android.os.SystemClock.elapsedRealtime()<end){DatagramPacket packet=new DatagramPacket(buf,buf.length);try{sock.receive(packet);}catch(SocketTimeoutException e){continue;}String source=packet.getAddress().getHostAddress();StringBuilder hex=new StringBuilder();for(int j=0;j<Math.min(packet.getLength(),16);j++)hex.append(String.format(java.util.Locale.ROOT,"%02x",buf[j]&255));String decoded="";if(source.equals(target)){received.incrementAndGet();int n=packet.getLength();if(n>=18){java.nio.ByteBuffer h=java.nio.ByteBuffer.wrap(buf);decoded=" | cmd="+Integer.toHexString(h.getInt(10))+" | len="+h.getInt(14)+" | cierre="+Integer.toHexString(h.getInt(n-4));}try{decoded+=decode(buf,n);decodedCount.incrementAndGet();}catch(Exception e){decoded+=" | decoder: "+e.getClass().getSimpleName()+" "+(e instanceof IllegalArgumentException?e.getMessage():"");}} final String detail=decoded;String msg="UDP "+source+(source.equals(target)?" (IP objetivo)":" (sin identificar)")+" | "+port+" | "+packet.getLength()+" bytes | cabecera "+hex+detail+"\n";runOnUiThread(()->{if(out.length()<12000)out.append(msg);});}}catch(Exception e){runOnUiThread(()->out.append("UDP "+port+": "+e.getClass().getSimpleName()+"\n"));}});
 pool.shutdown();try{pool.awaitTermination(125,java.util.concurrent.TimeUnit.SECONDS);}catch(InterruptedException e){Thread.currentThread().interrupt();}if(lock!=null && lock.isHeld())lock.release();runOnUiThread(()->{out.append("Fin: paquetes objetivo="+received.get()+" | decodificados="+decodedCount.get()+"\n");getWindow().clearFlags(128);scan.setEnabled(true);test.setEnabled(true);});}).start();});

 }
}
