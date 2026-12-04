#pragma once
#include "../../include/asari_sos.hpp"
#include <cstring>
namespace asari {
struct HttpReply { int status; bool parsed; bool simulation; char event_id[37]; };
class SecureHttp {
public:
 virtual bool ready()=0;
 // Implementation must validate hostname and certificate, bound response size and timeout.
 virtual HttpReply post(const char* url,const char* bearer,const char* device,const Event& event)=0;
 virtual ~SecureHttp()=default;
};
inline Result deliver(SecureHttp& http,const char* token,const char* device,const Event& event){
 if(!token||strlen(token)<43||!device||!*device||!http.ready())return Result::retry;
 auto reply=http.post("https://ebrukqxnhfpatoeukaqc.supabase.co/functions/v1/iot-tuya-test",token,device,event);
 if(reply.status==200&&reply.parsed&&reply.simulation&&strncmp(reply.event_id,event.id,37)==0)return Result::acknowledged;
 if(reply.status==400||reply.status==401||reply.status==403)return Result::rejected;
 return Result::retry;
}
}
