Deno.serve(async (req) => {
const reply=(status:number,data:unknown)=>Response.json(data,{status});
if(req.method!=="POST")return reply(405,{error:"POST required"});
const token=req.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9_-]{32,128})$/)?.[1];
if(!token)return reply(401,{error:"Unauthorized"});
try{
const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token)))).map(x=>x.toString(16).padStart(2,"0")).join("");
const base=Deno.env.get("SUPABASE_URL")+"/rest/v1/";
const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const headers={apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"};
const lookup=await fetch(base+"flic_sim_devices?select=id&enabled=eq.true&token_hash=eq."+hash,{headers});
if(!lookup.ok)return reply(503,{error:"Unavailable"});
const devices=await lookup.json();
if(devices.length!==1)return reply(401,{error:"Unauthorized"});
const raw=await req.text(); if(raw.length>4096)return reply(413,{error:"Payload too large"});
let b;try{b=JSON.parse(raw)}catch{return reply(400,{error:"Invalid JSON"})}
if(!b||typeof b!=="object"||Array.isArray(b)|| (b.simulation!==undefined&&b.simulation!==true))return reply(400,{error:"Simulation only"});
const lat=b.latitude??null,lon=b.longitude??null;
if((lat===null)!==(lon===null)|| (lat!==null&&(typeof lat!=="number"||typeof lon!=="number"||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)))return reply(400,{error:"Invalid GPS"});
const result=await fetch(base+"flic_sim_events",{method:"POST",headers:{...headers,Prefer:"return=representation"},body:JSON.stringify({device_id:devices[0].id,latitude:lat,longitude:lon,simulation:true})});
if(!result.ok)return reply(503,{error:"Event not recorded"});
const rows=await result.json();return reply(201,{simulation:true,event_id:rows[0].id});
}catch{return reply(503,{error:"Unavailable"})}
});