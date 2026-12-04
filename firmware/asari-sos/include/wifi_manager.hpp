#pragma once
#include <stdint.h>
namespace asari {
class WifiDriver {
public:
 virtual bool configured() const=0;
 virtual bool connected() const=0;
 virtual void start_connection()=0;
 virtual void cancel_connection()=0;
 virtual ~WifiDriver()=default;
};
class WifiManager {
 WifiDriver& driver; uint32_t since=0,wait=1000; enum State{idle,connecting,backoff,online} state=idle;
public:
 explicit WifiManager(WifiDriver& d):driver(d){}
 void tick(uint32_t now){
  if(!driver.configured()){if(state==connecting)driver.cancel_connection();state=idle;return;}
  if(driver.connected()){state=online;wait=1000;return;}
  if(state==online)state=idle;
  if(state==connecting){if(uint32_t(now-since)<15000)return;driver.cancel_connection();state=backoff;since=now;return;}
  if(state==backoff){if(uint32_t(now-since)<wait)return;wait=wait>=30000?60000:wait*2;}
  driver.start_connection();since=now;state=connecting;
 }
};
}
