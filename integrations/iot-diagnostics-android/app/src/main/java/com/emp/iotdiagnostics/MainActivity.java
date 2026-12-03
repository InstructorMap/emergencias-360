package com.emp.iotdiagnostics;
import android.app.Activity;
import android.os.Bundle;
import android.widget.*;
import java.net.*;
public class MainActivity extends Activity {
 public void onCreate(Bundle b){super.onCreate(b); LinearLayout l=new LinearLayout(this);l.setOrientation(1);l.setPadding(32,64,32,32);setContentView(l);
 TextView title=new TextView(this);title.setText("Emergencias 360 | IoT diagnóstico\nSimulación: sin alertas ni cambios de dispositivo");title.setTextSize(20);l.addView(title);
 EditText ip=new EditText(this);ip.setSingleLine(true);ip.setText("192.168.1.48");l.addView(ip);
 Button test=new Button(this);test.setText("Comprobar TCP 6668");l.addView(test);TextView out=new TextView(this);l.addView(out);
 test.setOnClickListener(v->{String host=ip.getText().toString().trim();if(!host.matches("192\\.168\\.\\d{1,3}\\.\\d{1,3}")){out.setText("Ingresá una IP privada 192.168.x.x");return;}for(String p:host.split("\\.")){if(Integer.parseInt(p)>255){out.setText("IP inválida");return;}}test.setEnabled(false);out.setText("Comprobando...");new Thread(()->{String result;try(Socket s=new Socket()){s.connect(new InetSocketAddress(host,6668),3000);result="TCP 6668 accesible. No confirma protocolo ni identidad."; }catch(Exception e){result="Sin conexión TCP: "+e.getClass().getSimpleName();}final String msg=result;runOnUiThread(()->{out.setText(msg);test.setEnabled(true);});}).start();});
 }
}
