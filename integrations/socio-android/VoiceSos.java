package com.emp.emergencias;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.json.*;

/** Session bound to one active, user-started microphone service. Never persisted. */
final class VoiceSos {
    final String owner,base,dni;
    private final String token,api;
    private final long expires;
    VoiceSos(JSONObject data){
        owner=data.optString("owner","");base=data.optString("base","");
        dni=data.optString("dni","");token=data.optString("token","");api=data.optString("api","");
        expires=data.optLong("expiresAt",0)*1000L;
    }
    boolean valid(){
        return expires>System.currentTimeMillis()+15000L && !token.isEmpty() && !api.isEmpty() &&
            !owner.isEmpty() && !dni.isEmpty() && ("DOLORES".equals(base)||"LA_COSTA".equals(base));
    }
    boolean send() throws Exception {
        if(!valid())return false;
        final String id="inc_voice_"+UUID.randomUUID();
        JSONObject history=new JSONObject().put("status","RECIBIDA_SERVIDOR")
            .put("ts",new java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSSXXX",Locale.US).format(new Date()))
            .put("actor","socio_app").put("detail","SOS confirmado por voz en Compañía 360. Sin GPS actual. Verificar ubicación.");
        JSONObject entry=new JSONObject().put("id",id).put("base_id",base).put("profile_dni",dni)
            .put("status","RECIBIDA_SERVIDOR").put("source","socio_app").put("manual_address","")
            .put("status_history",new JSONArray().put(history));
        byte[] payload=entry.toString().getBytes(StandardCharsets.UTF_8);
        HttpURLConnection conn=(HttpURLConnection)new URL("https://ebrukqxnhfpatoeukaqc.supabase.co/rest/v1/incidents?select=id,status").openConnection();
        try{
            conn.setConnectTimeout(5000);conn.setReadTimeout(7000);conn.setInstanceFollowRedirects(false);
            conn.setRequestMethod("POST");conn.setDoOutput(true);conn.setFixedLengthStreamingMode(payload.length);
            conn.setRequestProperty("Content-Type","application/json");conn.setRequestProperty("Prefer","return=representation");
            conn.setRequestProperty("apikey",api);conn.setRequestProperty("Authorization","Bearer "+token);
            try(OutputStream out=conn.getOutputStream()){out.write(payload);}
            if(conn.getResponseCode()!=201)return false;
            StringBuilder body=new StringBuilder();
            try(BufferedReader r=new BufferedReader(new InputStreamReader(conn.getInputStream(),StandardCharsets.UTF_8))){
                String line;while((line=r.readLine())!=null&&body.length()<8192)body.append(line);
            }
            JSONObject saved=new JSONArray(body.toString()).getJSONObject(0);
            return id.equals(saved.optString("id")) && "RECIBIDA_SERVIDOR".equals(saved.optString("status"));
        }finally{conn.disconnect();}
    }
}
