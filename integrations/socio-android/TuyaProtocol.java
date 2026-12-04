package com.emp.emergencias;
import java.net.*;
final class TuyaProtocol {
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
 org.json.JSONObject j=new org.json.JSONObject(s.substring(start,end+1));StringBuilder report=new StringBuilder();for(String k:new String[]{"version","productKey","gwId","ip","active","ability","encrypt","mode","schema","firmwareVersion","module","model","protocol","tokenType","wf_cfg"})if(j.has(k))report.append(" | ").append(k).append("=").append(j.optString(k));java.util.Iterator<String> fields=j.keys();report.append(" | campos disponibles: ");while(fields.hasNext())report.append(fields.next()).append(" ");return report.toString();
 }
 static byte[] mac(byte[] key,byte[] data)throws Exception{javax.crypto.Mac m=javax.crypto.Mac.getInstance("HmacSHA256");m.init(new javax.crypto.spec.SecretKeySpec(key,"HmacSHA256"));return m.doFinal(data);}
 static byte[] frame(byte[] key,int seq,int cmd,byte[] body)throws Exception{byte[] h=java.nio.ByteBuffer.allocate(18).putInt(0x6699).putShort((short)0).putInt(seq).putInt(cmd).putInt(body.length+28).array();byte[] nonce=new byte[12];new java.security.SecureRandom().nextBytes(nonce);javax.crypto.Cipher x=javax.crypto.Cipher.getInstance("AES/GCM/NoPadding");x.init(1,new javax.crypto.spec.SecretKeySpec(key,"AES"),new javax.crypto.spec.GCMParameterSpec(128,nonce));x.updateAAD(h,4,14);byte[] enc=x.doFinal(body);return java.nio.ByteBuffer.allocate(34+enc.length).put(h).put(nonce).put(enc).putInt(0x9966).array();}
 static class Reply{int cmd;byte[] body;Reply(int c,byte[] b){cmd=c;body=b;}}
 static Reply read(java.io.DataInputStream in,byte[] key)throws Exception{byte[] h=new byte[18];in.readFully(h);java.nio.ByteBuffer b=java.nio.ByteBuffer.wrap(h);if(b.getInt()!=0x6699)throw new java.io.IOException("Formato TCP no compatible");int cmd=b.getInt(10),n=b.getInt(14);if(n<28||n>65536)throw new java.io.IOException("Longitud TCP inválida");byte[] tail=new byte[n+4];in.readFully(tail);if(java.nio.ByteBuffer.wrap(tail).getInt(n)!=0x9966)throw new java.io.IOException("Cierre inválido");javax.crypto.Cipher x=javax.crypto.Cipher.getInstance("AES/GCM/NoPadding");x.init(2,new javax.crypto.spec.SecretKeySpec(key,"AES"),new javax.crypto.spec.GCMParameterSpec(128,tail,0,12));x.updateAAD(h,4,14);return new Reply(cmd,x.doFinal(tail,12,n-12));}

}
