package com.emp.emergencias;
import android.content.*;
public class SosBootReceiver extends BroadcastReceiver {
 @Override public void onReceive(Context c,Intent i){if(!Intent.ACTION_BOOT_COMPLETED.equals(i.getAction()))return;String owner=SosNativeSync.owner(c);if(owner==null)return;try{c.startForegroundService(new Intent(c,SosMonitorService.class).putExtra("owner",owner));}catch(RuntimeException ignored){}}
}
