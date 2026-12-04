#pragma once
#include "../../include/asari_sos.hpp"
#include "../../include/persistent_queue.hpp"
#include "../../include/wifi_manager.hpp"
#include "transport.hpp"
namespace asari {
class Board:public WifiDriver,public SecureHttp {
public:
 virtual bool configured_input()const=0;
 virtual bool input_pressed()=0;
 virtual uint32_t clock_ms()=0;
 virtual bool new_event(Event&)=0;
 virtual const char* token()=0;
 virtual const char* device_id()=0;
 virtual void fault(const char*)=0;
};
template<size_t N> class Runtime:public Platform {
 Board& b;PersistentQueue<N> queue;WifiManager wifi;Sos sos;bool active=false;
public:
 Runtime(Board& board,QueueStorage<N>& storage):b(board),queue(storage),wifi(board),sos(*this){}
 bool begin(){active=b.configured_input()&&queue.begin();if(!active)b.fault("runtime disabled");return active;}
 void tick(){wifi.tick(b.clock_ms());if(active)sos.tick();}
 bool connected()override{return b.connected();}
 bool pressed()override{return b.input_pressed();}
 uint32_t millis_now()override{return b.clock_ms();}
 bool make_event(Event& e)override{return b.new_event(e);}
 bool enqueue(const Event& e)override{return queue.enqueue(e);}
 bool peek(Event& e)override{return queue.peek(e);}
 bool remove(const Event& e)override{return queue.remove(e);}
 Result transmit(const Event& e)override{return deliver(b,b.token(),b.device_id(),e);}
 void report_fault(const char* msg)override{b.fault(msg);}
};
}
