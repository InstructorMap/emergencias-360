#pragma once
#include "asari_sos.hpp"
namespace asari {
class SplitPort {
public:
 virtual bool pressed()=0;
 virtual bool make_event(Event&)=0;
 // Queue operations must be thread safe and durable; never hold queue lock during HTTPS.
 virtual bool enqueue(const Event&)=0;
 virtual bool peek(Event&)=0;
 virtual bool remove(const Event&)=0;
 virtual bool connected()=0;
 virtual Result transmit(const Event&)=0;
 virtual void fault(const char*)=0;
 virtual ~SplitPort()=default;
};
class SplitRuntime {
 SplitPort& p; bool raw=false,stable=false,armed=false;uint32_t changed=0,next=0;bool scheduled=false;
public:
 explicit SplitRuntime(SplitPort& port):p(port){}
 // Single input task owns these fields.
 void capture(uint32_t now){
  bool v=p.pressed();if(v!=raw){raw=v;changed=now;}
  if(uint32_t(now-changed)<50)return;
  if(!raw)armed=true;
  if(raw==stable)return;
  stable=raw;
  if(stable&&armed){armed=false;Event e{};if(!p.make_event(e)||!p.enqueue(e))p.fault("capture persistence failed");}
 }
 // Single independent network task owns these fields.
 void network(uint32_t now){
  if(!p.connected()||(scheduled&&int32_t(now-next)<0))return;
  Event e{};if(!p.peek(e))return;
  auto result=p.transmit(e);next=now+5000;scheduled=true;
  if(result==Result::acknowledged){if(!p.remove(e))p.fault("ack persistence failed");}
  else if(result==Result::rejected)p.fault("server rejected event");
 }
};
}
