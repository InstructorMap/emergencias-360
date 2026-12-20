// EMP Red Familiar: server-detected medication reminders without confirmation.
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
if(req.method!=='POST')return new Response('Method not allowed',{status:405});
const proof=req.headers.get('x-emp-medication-worker')||'';
if (!key || !/^[0-9a-f]{64}$/.test(proof)) return new Response('Unauthorized',{status:401});
const sb=createClient(Deno.env.get('SUPABASE_URL')!,key,{auth:{persistSession:false,autoRefreshToken:false}});
const {data:allowed,error:authError}=await sb.rpc('emp_medication_verify_worker',{p_secret:proof});
if(authError) return new Response('Worker unavailable',{status:503});
if(allowed!==true) return new Response('Unauthorized',{status:401});
let eventId:string|null=null,claimed=false,sent=0,failed=0,tokenCount=0;
const retryHashes:string[]=[];
async function hashToken(token:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)))).map(b=>b.toString(16).padStart(2,'0')).join('');}
try{
const body=await req.json();eventId=typeof body.event_id==='string'?body.event_id:null;
if(!eventId||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(eventId))return Response.json({error:'Invalid event'},{status:400});
const {data:e,error}=await sb.rpc('emp_family_claim_medication_push',{p_event:eventId});
if(error)throw error;if(!e)return Response.json({skipped:true});claimed=true;
const tokens:string[]=Array.isArray(e.tokens)?e.tokens:[];
tokenCount=tokens.length;
if(tokens.length){
 let sa:any,access:string;
 try{sa=JSON.parse(Deno.env.get('FCM_SERVICE_ACCOUNT')||'{}');access=await getGoogleAccessToken(sa);}catch{failed=tokens.length;for(const token of tokens)retryHashes.push(await hashToken(token));throw Error('FCM authentication unavailable');}
 const labels:Record<string,string>={RECIBIDA:'recibida',EN_EVALUACION:'en evaluación',CONFIRMADA:'confirmada',UNIDAD_ASIGNADA:'con unidad asignada',EN_CURSO:'en curso',FINALIZADA:'finalizada',CANCELADA:'cancelada',RECHAZADA:'rechazada'};
 for(const token of new Set(tokens)){
 try{const res=await fetch('https://fcm.googleapis.com/v1/projects/'+sa.project_id+'/messages:send',{method:'POST',headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify({message:{token,notification:{title:'EMP Red Familiar · Medicación',body:'Hay una toma sin confirmar de un socio vinculado. Consultá Medicación.'},data:{kind:'MEDICACION',event_id:eventId,deep_link:'familiar.html'},android:{priority:'HIGH',ttl:'3600s',notification:{channel_id:'emp_medication_channel',sound:'default',tag:'family-medication-'+eventId,visibility:'PRIVATE'}}}}),signal:AbortSignal.timeout(12000)});if(res.ok)sent++;else{failed++;if([429,500,502,503,504].includes(res.status))retryHashes.push(await hashToken(token));}}catch{failed++;/* Ambiguous transport failure: do not risk replaying an accepted message. */}
 }
}
const status=tokens.length===0?'NO_DEVICE':failed===0?'SENT':sent>0?'PARTIAL':'FAILED';
const {data:finished,error:finishError}=await sb.rpc('emp_family_finish_medication_push',{p_event:eventId,p_sent:sent,p_failed:failed,p_retry_hashes:retryHashes,p_no_device:tokenCount===0});
if(finishError||finished!==true)throw Error('Could not record delivery result');
return Response.json({sent,failed,status},{status:failed?502:200});
}catch(e){if(claimed&&eventId)await sb.rpc('emp_family_finish_medication_push',{p_event:eventId,p_sent:sent,p_failed:Math.max(failed,1),p_retry_hashes:retryHashes,p_no_device:false});console.error('Family medication push failed');return Response.json({error:'Delivery failed'},{status:500});}
});