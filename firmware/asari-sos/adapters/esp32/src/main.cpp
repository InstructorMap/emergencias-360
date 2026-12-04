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
#include "hardware.hpp"
#include <esp_system.h>
#include <time.h>
#include <mutex>
namespace {
class Pilot:public asari::SplitPort {
 Preferences config;asari::NvsQueue<16> storage;asari::PersistentQueue<16> queue{storage};std::mutex lock;
 String ssid,password,token,ca;int pin=-1;bool activeLow=true;
public:
 bool begin(){
  if(!config.begin("asari-config",true))return false;
  if(!config.getBool("verified",false))return false;
  pin=config.getInt("gpio",-1);activeLow=config.getBool("activeLow",true);
  ssid=config.getString("ssid");password=config.getString("password");token=config.getString("token");ca=config.getString("ca");
  if(pin<0||pin>39||ssid.isEmpty()||token.length()<43||ca.isEmpty())return false;
  if(!storage.begin()||!queue.begin())return false;
  pinMode(pin,INPUT);WiFi.mode(WIFI_STA);WiFi.setAutoReconnect(true);WiFi.begin(ssid.c_str(),password.c_str());configTime(0,0,"pool.ntp.org");return true;
 }
 bool pressed()override{return digitalRead(pin)==(activeLow?LOW:HIGH);}
 bool make_event(asari::Event& e)override{
  uint8_t b[16];esp_fill_random(b,sizeof(b));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;
  snprintf(e.id,sizeof(e.id),"%02x%02x%02x%02x-%02x%02x-%02x%02x-%02x%02x-%02x%02x%02x%02x%02x%02x",b[0],b[1],b[2],b[3],b[4],b[5],b[6],b[7],b[8],b[9],b[10],b[11],b[12],b[13],b[14],b[15]);
  time_t t=time(nullptr);struct tm utc{};if(t<1700000000||!gmtime_r(&t,&utc))return false;
  return strftime(e.detected_at,sizeof(e.detected_at),"%Y-%m-%dT%H:%M:%SZ",&utc)>0;
 }
 bool enqueue(const asari::Event&e)override{std::lock_guard<std::mutex> g(lock);return queue.enqueue(e);}
 bool peek(asari::Event&e)override{std::lock_guard<std::mutex> g(lock);return queue.peek(e);}
 bool remove(const asari::Event&e)override{std::lock_guard<std::mutex> g(lock);return queue.remove(e);}
 bool connected()override{return WiFi.status()==WL_CONNECTED;}
 asari::Result transmit(const asari::Event&e)override{return asari::send_simulation(e,token.c_str(),ca.c_str());}
 void fault(const char* m)override{Serial.println(m);}
};
Pilot pilot;asari::SplitRuntime runtime(pilot);asari::EspTasks tasks(runtime);
}
void setup(){Serial.begin(115200);if(!pilot.begin()||!tasks.start())Serial.println("ASARI pilot disabled: configuration or startup failed");}
void loop(){delay(1000);}
