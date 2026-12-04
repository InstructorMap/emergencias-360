#pragma once
#include "asari_sos.hpp"
#include <cstring>
namespace asari {
template<size_t N> struct QueueState { uint32_t count=0; Event events[N]{}; };
template<size_t N> class QueueStorage {
public:
 virtual bool load(QueueState<N>&)=0;
 // Must atomically replace previous snapshot, preserving it on failure.
 virtual bool commit(const QueueState<N>&)=0;
 virtual ~QueueStorage()=default;
};
template<size_t N> class PersistentQueue {
 QueueStorage<N>& storage; QueueState<N> state{}; bool ready=false;
public:
 explicit PersistentQueue(QueueStorage<N>& s):storage(s){}
 bool begin(){ready=storage.load(state)&&state.count<=N;return ready;}
 bool enqueue(const Event& e){
  if(!ready||state.count>=N)return false;
  auto next=state;next.events[next.count++]=e;
  if(!storage.commit(next))return false;
  state=next;return true;
 }
 bool peek(Event& e)const{if(!ready||!state.count)return false;e=state.events[0];return true;}
 bool remove(const Event& e){
  if(!ready||!state.count||strncmp(state.events[0].id,e.id,37)!=0)return false;
  auto next=state;for(uint32_t i=1;i<next.count;i++)next.events[i-1]=next.events[i];
  next.events[--next.count]=Event{};
  if(!storage.commit(next))return false;
  state=next;return true;
 }
};
}
