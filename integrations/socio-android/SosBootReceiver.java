package com.emp.emergencias;
import android.content.*;
public class SosBootReceiver extends BroadcastReceiver {
 @Override public void onReceive(Context c,Intent i){
 if(!Intent.ACTION_BOOT_COMPLETED.equals(i.getAction()))return;
 String wifi=SosNativeSync.owner(c),ble=FlicNativeSync.owner(c);
 if(wifi!=null)try{c.startForegroundService(new Intent(c,SosMonitorService.class).putExtra("owner",wifi));}catch(RuntimeException e){android.util.Log.w("EMP_BOOT","WiFi restart unavailable");}
 if(ble!=null)try{c.startForegroundService(new Intent(c,FlicMonitorService.class).putExtra("owner",ble));}catch(RuntimeException e){android.util.Log.w("EMP_BOOT","Bluetooth restart unavailable");}
 }
}
