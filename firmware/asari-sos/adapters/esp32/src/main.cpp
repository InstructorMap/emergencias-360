#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include "asari_sos.hpp"
namespace asari {
Result send_simulation(const Event& event,const char* token,const char* root_ca){
 if(!token||strlen(token)<43||!root_ca||!*root_ca||WiFi.status()!=WL_CONNECTED)return Result::retry;
 WiFiClientSecure tls;tls.setCACert(root_ca);
 HTTPClient http;http.setTimeout(5000);http.setConnectTimeout(5000);
 if(!http.begin(tls,"https://ebrukqxnhfpatoeukaqc.supabase.co/functions/v1/iot-tuya-test"))return Result::retry;
 http.addHeader("Content-Type","application/json");
 http.addHeader("Authorization",String("Bearer ")+token);
 JsonDocument body;body["device_id"]="EMP-IOT-PILOT-001";body["event_id"]=event.id;body["detected_at"]=event.detected_at;
 String payload;serializeJson(body,payload);
 int status=http.POST(payload);
 Result result=Result::retry;
 if(status==200){JsonDocument ack;if(!deserializeJson(ack,http.getString()) && ack["simulation"].as<bool>() && strcmp(ack["event_id"]|"",event.id)==0)result=Result::acknowledged;}
 else if(status==400||status==401||status==403)result=Result::rejected;
 http.end();return result;
}
}
// Safe development target: no GPIO configuration or network activity until board and provisioning are verified.
void setup(){Serial.begin(115200);Serial.println("ASARI SOS ESP32 development transport; hardware disabled");}
void loop(){delay(1000);}
