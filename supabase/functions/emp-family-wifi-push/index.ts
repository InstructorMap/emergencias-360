// ============================================================
// Edge Function: send-push (Deno / Supabase)
// Dispara notificaciones Push FCM HTTP v1 a todos los operadores/admins
// con profiles.on_duty = true cuando ingresa un incidente SOS.
// Requiere Secret: FCM_SERVICE_ACCOUNT (JSON del Service Account de Firebase)
// ============================================================

import { serve } from 'https://deno.land/std@0.192.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function base64UrlEncode(input: Uint8Array | string): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const b64 = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

async function getGoogleAccessToken(serviceAccount: {
  client_email: string;
  private_key: string;
  token_uri?: string;
}): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const tokenUri = serviceAccount.token_uri || 'https://oauth2.googleapis.com/token';

  const header = { alg: 'RS256', typ: 'JWT' };
  const claimSet = {
    iss: serviceAccount.client_email,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: tokenUri,
    iat: now,
    exp: now + 3600,
  };

  const unsignedJwt = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(JSON.stringify(claimSet))}`;
  const keyBuffer = pemToArrayBuffer(serviceAccount.private_key);

  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    keyBuffer,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    new TextEncoder().encode(unsignedJwt)
  );

  const signedJwt = `${unsignedJwt}.${base64UrlEncode(new Uint8Array(signature))}`;

  const res = await fetch(tokenUri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: signedJwt,
    }),
  });

  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error('Error obteniendo OAuth token de Google: ' + JSON.stringify(data));
  }
  return data.access_token;
}

serve(async(req)=>{
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
if(req.method!=='POST'||!key||req.headers.get('apikey')!==key)return new Response('Unauthorized',{status:401});
try{
const sb=createClient(Deno.env.get('SUPABASE_URL')!,key);
const {data:jobs,error}=await sb.rpc('wifi_family_claim');if(error)throw error;
if(!jobs.length)return Response.json({processed:0});
const sa=JSON.parse(Deno.env.get('FCM_SERVICE_ACCOUNT')!);const access=await getGoogleAccessToken(sa);
let processed=0;
for(const j of jobs){
let status='pending';
try{
const {data:a,error:ae}=await sb.from('wifi_technical_alerts').select('owner,state').eq('id',j.alert_id).single();if(ae)throw ae;
const {data:c,error:ce}=await sb.from('emp_family_contacts').select('id').eq('owner_user_id',a.owner).eq('family_user_id',j.family_user_id).eq('activo',true).eq('consentimiento_titular',true).eq('estado_vinculacion','ACEPTADA').eq('aviso_tecnico_wifi',true).limit(1);if(ce)throw ce;
if(!c.length)status='cancelled';else{
const {data:d,error:de}=await sb.from('device_tokens').select('token').eq('user_id',j.family_user_id).eq('platform','android-family');if(de)throw de;
if(!d.length)status='no_device';else{
let failed=0;const messages={offline:'Se perdió la comunicación con el sistema de protección de un familiar.',local_disconnected:'El pulsador WiFi de un familiar dejó de responder.',restored:'Se restableció la conexión del pulsador WiFi de un familiar.'};
for(const token of new Set(d.map(x=>x.token))){
const res=await fetch('https://fcm.googleapis.com/v1/projects/'+sa.project_id+'/messages:send',{method:'POST',headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify({message:{token,notification:{title:'EMP Red Familiar — Aviso técnico',body:messages[a.state]||'Consultá el estado de protección.'},data:{technical_alert_id:String(j.alert_id),deep_link:'familiar.html'},android:{priority:'HIGH',ttl:'300s',notification:{tag:'wifi-'+j.alert_id,visibility:'PRIVATE'}}}})});
if(!res.ok)failed++;
}status=failed?'pending':'sent';
}}
}catch{status='pending';}
const {error:ue}=await sb.from('wifi_family_delivery').update({status,finished_at:status==='pending'?null:new Date().toISOString()}).eq('alert_id',j.alert_id).eq('family_user_id',j.family_user_id).eq('status','sending');if(ue)throw ue;processed++;
}return Response.json({processed});
}catch{return Response.json({error:'Delivery failed'},{status:500});}
});