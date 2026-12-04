#include "../include/split_runtime.hpp"
#include <cassert>
#include <deque>
#include <mutex>
#include <condition_variable>
#include <thread>
#include <cstdio>
struct Port:asari::SplitPort{
 bool input=false,entered=false,release=false;int count=0;std::mutex qlock,gate;std::condition_variable cv;std::deque<asari::Event> q;
 bool pressed()override{return input;}
 bool make_event(asari::Event&e)override{snprintf(e.id,sizeof(e.id),"%d",++count);return true;}
 bool enqueue(const asari::Event&e)override{std::lock_guard<std::mutex> l(qlock);q.push_back(e);return true;}
 bool peek(asari::Event&e)override{std::lock_guard<std::mutex> l(qlock);if(q.empty())return false;e=q.front();return true;}
 bool remove(const asari::Event&)override{std::lock_guard<std::mutex> l(qlock);q.pop_front();return true;}
 bool connected()override{return true;}
 asari::Result transmit(const asari::Event&)override{std::unique_lock<std::mutex> l(gate);entered=true;cv.notify_all();cv.wait(l,[&]{return release;});return asari::Result::acknowledged;}
 void fault(const char*)override{assert(false);}
};
int main(){Port p;asari::SplitRuntime r(p);r.capture(0);r.capture(60);p.input=true;r.capture(70);r.capture(130);std::thread worker([&]{r.network(130);});{std::unique_lock<std::mutex> l(p.gate);p.cv.wait(l,[&]{return p.entered;});}p.input=false;r.capture(140);r.capture(200);p.input=true;r.capture(210);r.capture(270);assert(p.count==2);{std::lock_guard<std::mutex> l(p.gate);p.release=true;}p.cv.notify_all();worker.join();assert(p.q.size()==1);}
