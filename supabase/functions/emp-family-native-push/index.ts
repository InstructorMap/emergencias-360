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
if(!key||req.headers.get('apikey')!==key)return new Response('Unauthorized',{status:401});
try{
const sb=createClient(Deno.env.get('SUPABASE_URL')!,key);
const payload=await req.json();
const {data:i,error:ie}=await sb.from('incidents').select('id,profile_dni,created_at,source,priority').eq('id',String(payload.record?.id||'')).single();if(ie)throw ie;
if(!/socio_app|socio_wifi|socio_flic|sos|panic|rojo|crit/i.test((i.source||'')+' '+(i.priority||'')))return Response.json({sent:0});
const {data:p,error:pe}=await sb.from('profiles').select('user_id').eq('dni',i.profile_dni);if(pe)throw pe;
const owners=p.map(x=>x.user_id).filter(Boolean);if(!owners.length)return Response.json({sent:0});
const {data:l,error:le}=await sb.from('emp_family_contacts').select('family_user_id').in('owner_user_id',owners).eq('activo',true).eq('consentimiento_titular',true).eq('estado_vinculacion','ACEPTADA').eq('aviso_sos',true).lte('updated_at',i.created_at);if(le)throw le;
const ids=l.map(x=>x.family_user_id).filter(Boolean);if(!ids.length)return Response.json({sent:0});
const {data:d,error:de}=await sb.from('device_tokens').select('token').in('user_id',ids).eq('platform','android-family');if(de)throw de;
if(!d.length)return Response.json({sent:0});
const sa=JSON.parse(Deno.env.get('FCM_SERVICE_ACCOUNT')!);const access=await getGoogleAccessToken(sa);
let sent=0,failed=0;
for(const token of new Set(d.map(x=>x.token))){
const res=await fetch('https://fcm.googleapis.com/v1/projects/'+sa.project_id+'/messages:send',{method:'POST',headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify({message:{token,notification:{title:'EMP Red Familiar — SOS',body:'Un familiar vinculado activó una alerta. Consultá la aplicación.'},data:{incident_id:i.id,deep_link:'familiar.html'},android:{priority:'HIGH',ttl:'300s',notification:{channel_id:'emp_sos_channel',sound:'default',tag:'family-'+i.id,visibility:'PRIVATE',default_vibrate_timings:true}}}})});
if(res.ok)sent++;else failed++;
}
console.log('family delivery',i.id,sent,failed);return Response.json({sent,failed},{status:failed?502:200});
}catch(e){console.error(String(e));return Response.json({error:'Delivery failed'},{status:500});}
});