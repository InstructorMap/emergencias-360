#pragma once
#include <Arduino.h>
#include <Preferences.h>
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>
#include "../../../include/persistent_queue.hpp"
#include "../../../include/split_runtime.hpp"
namespace asari {
template<size_t N> class NvsQueue:public QueueStorage<N>{
 Preferences prefs;bool opened=false;
public:
 bool begin(){opened=prefs.begin("asari-sos",false);return opened;}
 bool load(QueueState<N>& s)override{
  if(!opened)return false;
  if(!prefs.isKey("queue")){s=QueueState<N>{};return true;}
  return prefs.getBytesLength("queue")==sizeof(s)&&prefs.getBytes("queue",&s,sizeof(s))==sizeof(s);
 }
 bool commit(const QueueState<N>& s)override{return opened&&prefs.putBytes("queue",&s,sizeof(s))==sizeof(s);}
};
class EspTasks{
 SplitRuntime& runtime;TaskHandle_t capture=nullptr,network=nullptr;
 static void input(void* p){auto& s=*static_cast<EspTasks*>(p);for(;;){s.runtime.capture(millis());vTaskDelay(pdMS_TO_TICKS(10));}}
 static void net(void* p){auto& s=*static_cast<EspTasks*>(p);for(;;){s.runtime.network(millis());vTaskDelay(pdMS_TO_TICKS(100));}}
public:
 explicit EspTasks(SplitRuntime& r):runtime(r){}
 bool start(){if(capture||network)return false;if(xTaskCreate(input,"sos-input",4096,this,3,&capture)!=pdPASS)return false;if(xTaskCreate(net,"sos-net",8192,this,1,&network)!=pdPASS){vTaskDelete(capture);capture=nullptr;return false;}return true;}
};
}
