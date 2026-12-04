#include "../include/asari_sos.hpp"
#include <cassert>
#include <deque>
#include <cstring>
struct Fake:asari::Platform{
 bool input=false,online=false;unsigned now=0;int sends=0,created=0;std::deque<asari::Event> q;
 bool connected()override{return online;} bool pressed()override{return input;} uint32_t millis_now()override{return now;}
 bool make_event(asari::Event&e)override{++created;strcpy(e.id,"test");return true;}
 bool enqueue(const asari::Event&e)override{q.push_back(e);return true;}
 bool peek(asari::Event&e)override{if(q.empty())return false;e=q.front();return true;}
 bool remove(const asari::Event&)override{q.pop_front();return true;}
 asari::Result transmit(const asari::Event&)override{return ++sends==1?asari::Result::retry:asari::Result::acknowledged;}
 void report_fault(const char*)override{assert(false);}
};
int main(){Fake f;asari::Sos s(f);s.tick();f.now=60;s.tick();f.input=true;f.now=70;s.tick();f.now=130;s.tick();assert(f.q.size()==1);f.now=200;s.tick();assert(f.created==1);f.online=true;s.tick();assert(f.q.size()==1);f.now=5300;s.tick();assert(f.q.empty());}
