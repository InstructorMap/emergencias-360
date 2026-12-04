#include "../include/wifi_manager.hpp"
#include <cassert>
struct Driver:asari::WifiDriver{bool up=false;int starts=0,cancels=0;bool configured()const override{return true;}bool connected()const override{return up;}void start_connection()override{starts++;}void cancel_connection()override{cancels++;}};
int main(){Driver d;asari::WifiManager m(d);m.tick(0);assert(d.starts==1);m.tick(15000);assert(d.cancels==1);m.tick(15999);assert(d.starts==1);m.tick(16000);assert(d.starts==2);d.up=true;m.tick(17000);d.up=false;m.tick(18000);assert(d.starts==3);}
