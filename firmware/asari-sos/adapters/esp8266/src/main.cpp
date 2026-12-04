#include <Arduino.h>
#include <ESP8266WiFi.h>
#include <WiFiClientSecureBearSSL.h>
#include <ESP8266HTTPClient.h>
#include <ArduinoJson.h>
#include "asari_sos.hpp"
namespace asari {
Result send_simulation(const Event& e,const char* token,const char* root_ca){
 if(!token||strlen(token)<43||!root_ca||!*root_ca||WiFi.status()!=WL_CONNECTED)return Result::retry;
 BearSSL::X509List trust(root_ca);BearSSL::WiFiClientSecure tls;tls.setTrustAnchors(&trust);
 HTTPClient http;http.setTimeout(5000);
 if(!http.begin(tls,"https://ebrukqxnhfpatoeukaqc.supabase.co/functions/v1/iot-tuya-test"))return Result::retry;
 http.addHeader("Content-Type","application/json");http.addHeader("Authorization",String("Bearer ")+token);
 JsonDocument body;body["device_id"]="EMP-IOT-PILOT-001";body["event_id"]=e.id;body["detected_at"]=e.detected_at;
 String payload;serializeJson(body,payload);int status=http.POST(payload);Result result=Result::retry;
 if(status==200){JsonDocument ack;if(!deserializeJson(ack,http.getString())&&ack["simulation"].as<bool>()&&strcmp(ack["event_id"]|"",e.id)==0)result=Result::acknowledged;}
 else if(status==400||status==401||status==403)result=Result::rejected;
 http.end();return result;
}
}
void setup(){Serial.begin(115200);Serial.println("ASARI development transport; hardware disabled");}
void loop(){delay(1000);}
