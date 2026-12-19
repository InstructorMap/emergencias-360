// Vida 360 daily digest. No mood, steps, names or clinical data in push.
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
 const workerSecret=req.headers.get('x-vida360-worker-key')||'';
 if(!key||!/^([0-9a-f]{64})$/.test(workerSecret))return new Response('Unauthorized',{status:401});
 const sb=createClient(Deno.env.get('SUPABASE_URL')!,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:authorized,error:authError}=await sb.rpc('vida360_verify_worker',{p_secret:workerSecret});
 if(authError||authorized!==true)return new Response('Unauthorized',{status:401});
 let access:string|null=null,project:string|null=null,processed=0;
 const deadline=Date.now()+45000;
 try {
  for(let i=0;i<12&&Date.now()<deadline;i++){
   const {data:e,error}=await sb.rpc('vida360_claim_push');
   if(error)throw error;
   if(!e)break;
   const tokens:string[]=[...new Set<string>(Array.isArray(e.tokens)?e.tokens:[])];
   let sent=0,failed=0;
   try{
    if(tokens.length&&!access){
     const sa=JSON.parse(Deno.env.get('FCM_SERVICE_ACCOUNT')||'{}');
     if(typeof sa.project_id!=='string'||!sa.project_id)throw Error('FCM configuration');
     project=sa.project_id;access=await getGoogleAccessToken(sa);
    }
    for(const token of tokens){
     if(Date.now()>=deadline){failed++;continue;}
     try {
      const res=await fetch('https://fcm.googleapis.com/v1/projects/'+project+'/messages:send',{
       method:'POST',headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},
       body:JSON.stringify({message:{token,notification:{title:'EMP · Vida 360',body:'Ya podés consultar el resumen diario de bienestar en Red Familiar.'},
        data:{kind:'VIDA360',event_id:String(e.id),deep_link:'familiar.html'},android:{priority:'NORMAL',ttl:'7200s',notification:{channel_id:'emp_vida360_family',tag:'vida360-'+e.id,visibility:'PRIVATE'}}}}),
       signal:AbortSignal.timeout(8000)});
      if(res.ok)sent++;else failed++;
     }catch{failed++;} // Ambiguous transport failure: no automatic duplicate.
    }
   }catch{failed=Math.max(failed,tokens.length-sent);}
   const {data:finished,error:finishError}=await sb.rpc('vida360_finish_push',{p_event:e.id,p_sent:sent,p_failed:failed});
   if(finishError||finished!==true)throw Error('Delivery state unavailable');
   processed++;
  }
  return Response.json({processed});
 }catch{console.error('Vida 360 daily worker unavailable');return Response.json({error:'Worker unavailable'},{status:500});}
});
