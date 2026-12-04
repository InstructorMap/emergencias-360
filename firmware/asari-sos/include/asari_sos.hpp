#pragma once
#include <stdint.h>
#include <stddef.h>
namespace asari {
struct Event { char id[37]; char detected_at[32]; };
enum class Result { retry, acknowledged, rejected };
class Platform {
public:
 virtual bool connected()=0;
 virtual bool pressed()=0;
 virtual uint32_t millis_now()=0;
 virtual bool make_event(Event&)=0;
 virtual bool enqueue(const Event&)=0;
 virtual bool peek(Event&)=0;
 virtual bool remove(const Event&)=0;
 virtual Result transmit(const Event&)=0;
 virtual void report_fault(const char*)=0;
 virtual ~Platform()=default;
};
class Sos {
 Platform& p; bool raw=false,stable=false,armed=false; uint32_t changed=0,next=0;
public:
 explicit Sos(Platform& platform):p(platform){}
 void tick(){
  const uint32_t now=p.millis_now(); const bool current=p.pressed();
  if(current!=raw){raw=current;changed=now;}
  if(uint32_t(now-changed)>=50){
   if(!raw)armed=true;
   if(raw!=stable){stable=raw;if(stable&&armed){armed=false;Event e{};if(!p.make_event(e)||!p.enqueue(e))p.report_fault("event persistence failed");}}
  }
  if(!p.connected()||int32_t(now-next)<0)return;
  Event e{};if(!p.peek(e))return;
  auto result=p.transmit(e);next=now+5000;
  if(result==Result::acknowledged){if(!p.remove(e))p.report_fault("ack persistence failed");}
  else if(result==Result::rejected)p.report_fault("server rejected event");
 }
};
}
