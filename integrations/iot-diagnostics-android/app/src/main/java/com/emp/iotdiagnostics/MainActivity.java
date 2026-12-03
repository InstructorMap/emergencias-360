package com.emp.iotdiagnostics;
import android.app.Activity;
import android.os.Bundle;
import android.widget.*;
import java.net.*;
public class MainActivity extends Activity {
 public void onCreate(Bundle b){super.onCreate(b); LinearLayout l=new LinearLayout(this);l.setOrientation(1);l.setPadding(32,64,32,32);ScrollView scroll=new ScrollView(this);scroll.addView(l);setContentView(scroll);
 TextView title=new TextView(this);title.setText("Emergencias 360 | IoT diagnóstico v0.3\nSimulación: sin alertas ni cambios de dispositivo");title.setTextSize(20);l.addView(title);
 EditText ip=new EditText(this);ip.setSingleLine(true);ip.setText("192.168.1.48");l.addView(ip);
 Button test=new Button(this);test.setText("Comprobar TCP 6668");l.addView(test);TextView out=new TextView(this);
 test.setOnClickListener(v->{String host=ip.getText().toString().trim();if(!host.matches("192\\.168\\.\\d{1,3}\\.\\d{1,3}")){out.setText("Ingresá una IP privada 192.168.x.x");return;}for(String p:host.split("\\.")){if(Integer.parseInt(p)>255){out.setText("IP inválida");return;}}test.setEnabled(false);out.setText("Comprobando...");new Thread(()->{String result;try(Socket s=new Socket()){s.connect(new InetSocketAddress(host,6668),3000);result="TCP 6668 accesible. No confirma protocolo ni identidad."; }catch(Exception e){result="Sin conexión TCP: "+e.getClass().getSimpleName();}final String msg=result;runOnUiThread(()->{out.setText(msg);test.setEnabled(true);});}).start();});
 Button scan=new Button(this);scan.setText("Escuchar descubrimiento UDP (120 s)");l.addView(scan);
 Button share=new Button(this);share.setText("Compartir diagnóstico");l.addView(share);l.addView(out);
 share.setOnClickListener(v->{android.content.Intent i=new android.content.Intent(android.content.Intent.ACTION_SEND);i.setType("text/plain");i.putExtra(android.content.Intent.EXTRA_TEXT,out.getText().toString());startActivity(android.content.Intent.createChooser(i,"Exportar diagnóstico"));});
 scan.setOnClickListener(v->{scan.setEnabled(false);test.setEnabled(false);out.setText("Escuchando anuncios UDP 6666, 6667 y 7000. No se envían paquetes.\n");String target=ip.getText().toString().trim();new Thread(()->{ android.net.wifi.WifiManager.MulticastLock lock=null; try { android.net.wifi.WifiManager wifi=(android.net.wifi.WifiManager)getApplicationContext().getSystemService(WIFI_SERVICE); lock=wifi.createMulticastLock("e360-diagnostics"); lock.setReferenceCounted(false); lock.acquire(); runOnUiThread(()->out.append("Multicast habilitado.\n")); } catch(Exception e){runOnUiThread(()->out.append("Multicast no disponible.\n"));}
 java.util.concurrent.ExecutorService pool=java.util.concurrent.Executors.newFixedThreadPool(3);
 long end=android.os.SystemClock.elapsedRealtime()+120000;
 for(int port:new int[]{6666,6667,7000})pool.submit(()->{try(DatagramSocket sock=new DatagramSocket(null)){sock.setReuseAddress(true);sock.bind(new InetSocketAddress(port));sock.setSoTimeout(1000);byte[] buf=new byte[4096];while(android.os.SystemClock.elapsedRealtime()<end){DatagramPacket packet=new DatagramPacket(buf,buf.length);try{sock.receive(packet);}catch(SocketTimeoutException e){continue;}String source=packet.getAddress().getHostAddress();StringBuilder hex=new StringBuilder();for(int j=0;j<Math.min(packet.getLength(),16);j++)hex.append(String.format(java.util.Locale.ROOT,"%02x",buf[j]&255));String msg="UDP "+source+(source.equals(target)?" (IP objetivo)":" (sin identificar)")+" | "+port+" | "+packet.getLength()+" bytes | cabecera "+hex+"\n";runOnUiThread(()->{if(out.length()<12000)out.append(msg);});}}catch(Exception e){runOnUiThread(()->out.append("UDP "+port+": "+e.getClass().getSimpleName()+"\n"));}});
 pool.shutdown();try{pool.awaitTermination(125,java.util.concurrent.TimeUnit.SECONDS);}catch(InterruptedException e){Thread.currentThread().interrupt();}if(lock!=null && lock.isHeld())lock.release();runOnUiThread(()->{out.append("Fin de escucha. Ausencia de anuncios no descarta Tuya.\n");scan.setEnabled(true);test.setEnabled(true);});}).start();});

 }
}
