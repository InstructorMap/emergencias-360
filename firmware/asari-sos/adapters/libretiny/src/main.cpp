#include <Arduino.h>
#include <FreeRTOS.h>
#include <task.h>
#include "split_runtime.hpp"
namespace asari {
class Tasks {
 SplitRuntime& runtime;
 static void capture_task(void* p){auto& self=*static_cast<Tasks*>(p);for(;;){self.runtime.capture(millis());vTaskDelay(pdMS_TO_TICKS(10)?pdMS_TO_TICKS(10):1);}}
 static void network_task(void* p){auto& self=*static_cast<Tasks*>(p);for(;;){self.runtime.network(millis());vTaskDelay(pdMS_TO_TICKS(100)?pdMS_TO_TICKS(100):1);}}
public:
 explicit Tasks(SplitRuntime& r):runtime(r){}
 bool start(){TaskHandle_t capture=nullptr;if(xTaskCreate(capture_task,"sos-input",1024,this,2,&capture)!=pdPASS)return false;if(xTaskCreate(network_task,"sos-net",4096,this,1,nullptr)!=pdPASS){vTaskDelete(capture);return false;}return true;}
};
}
// No board GPIO or credentials selected. Do not start tasks on unidentified hardware.
void setup(){Serial.begin(115200);Serial.println("ASARI LibreTiny task adapter: disabled pending board configuration");}
void loop(){delay(1000);}
