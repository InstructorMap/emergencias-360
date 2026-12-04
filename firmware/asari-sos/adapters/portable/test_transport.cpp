#include "transport.hpp"
#include <cassert>
struct Fake:asari::SecureHttp{
 asari::HttpReply reply{};bool ready()override{return true;}
 asari::HttpReply post(const char*,const char*,const char*,const asari::Event&)override{return reply;}
};
int main(){Fake f;asari::Event e{};strcpy(e.id,"abc");const char* t="abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQ";
 f.reply={200,true,true,"abc"};assert(asari::deliver(f,t,"pilot",e)==asari::Result::acknowledged);
 f.reply={200,true,true,"wrong"};assert(asari::deliver(f,t,"pilot",e)==asari::Result::retry);
 f.reply={200,true,false,"abc"};assert(asari::deliver(f,t,"pilot",e)==asari::Result::retry);
 f.reply={401,false,false,""};assert(asari::deliver(f,t,"pilot",e)==asari::Result::rejected);
}
