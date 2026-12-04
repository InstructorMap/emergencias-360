#include "../include/persistent_queue.hpp"
#include <cassert>
struct Store:asari::QueueStorage<4>{
 asari::QueueState<4> saved{};bool fail=false;
 bool load(asari::QueueState<4>&s)override{s=saved;return true;}
 bool commit(const asari::QueueState<4>&s)override{if(fail)return false;saved=s;return true;}
};
int main(){Store s;asari::PersistentQueue<4> q(s);assert(q.begin());asari::Event a{},b{};strcpy(a.id,"a");strcpy(b.id,"b");assert(q.enqueue(a));assert(q.enqueue(b));asari::PersistentQueue<4> reboot(s);assert(reboot.begin());asari::Event e{};assert(reboot.peek(e)&&strcmp(e.id,"a")==0);assert(!reboot.remove(b));s.fail=true;assert(!reboot.remove(a));assert(reboot.peek(e)&&strcmp(e.id,"a")==0);s.fail=false;assert(reboot.remove(a));assert(reboot.peek(e)&&strcmp(e.id,"b")==0);}
