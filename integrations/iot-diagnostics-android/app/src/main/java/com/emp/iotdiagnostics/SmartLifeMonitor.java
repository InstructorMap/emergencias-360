package com.emp.iotdiagnostics;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.app.Notification;
import android.content.Context;
public class SmartLifeMonitor extends NotificationListenerService {
 static final String PREF="smartlife_test";
 @Override public void onNotificationPosted(StatusBarNotification s){
 if(!"com.tuya.smartlife".equals(s.getPackageName()))return;
 android.content.SharedPreferences p=getSharedPreferences(PREF,Context.MODE_PRIVATE);
 if(System.currentTimeMillis()>p.getLong("until",0))return;
 Notification n=s.getNotification(); if(n==null||n.extras==null||(n.flags&Notification.FLAG_GROUP_SUMMARY)!=0)return;
 CharSequence title=n.extras.getCharSequence(Notification.EXTRA_TITLE),body=n.extras.getCharSequence(Notification.EXTRA_BIG_TEXT);
 if(body==null)body=n.extras.getCharSequence(Notification.EXTRA_TEXT);
 String line=new java.text.SimpleDateFormat("HH:mm:ss.SSS",java.util.Locale.ROOT).format(new java.util.Date())+" | "+title+" | "+body+"\n";
 String log=p.getString("log","");if(log.length()<16000)p.edit().putString("log",log+line.substring(0,Math.min(1000,line.length()))).apply();
 }
}
