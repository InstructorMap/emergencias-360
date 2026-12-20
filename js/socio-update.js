/* Solo Socio estable y firmado. No ejecutar descargas al buscar novedades. */
(()=>{
  const $=id=>document.getElementById(id);
  if(!$('empUpdateCard')||!window.Capacitor?.isNativePlatform?.())return;
  const status=$('empUpdateStatus'),button=$('empCheckUpdate'),link=$('empDownloadUpdate');
  $('empUpdateCard').hidden=false;
  const version=v=>/^v1\.1\.(\d+)$/.exec(v||'');
  let last=0;
  async function check(manual=false){
    if(button.disabled||(!manual&&Date.now()-last<6*3600000))return;
    button.disabled=true;status.textContent='Consultando la versión oficial…';
    const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),12000);
    const opts={signal:abort.signal,cache:'no-store',credentials:'omit'};
    try{
      const [local,remote]=await Promise.all([fetch('emp-build.json',opts),fetch('https://api.github.com/repos/InstructorMap/emergencias-360/releases?per_page=30',opts)]);
      if(!local.ok||!remote.ok)throw Error();
      const current=await local.json(),releases=await remote.json(),a=version(current.tag);
      const latest=releases.filter(v=>version(v.tag_name)&&!v.draft&&!v.prerelease)
        .sort((x,y)=>Number(version(y.tag_name)[1])-Number(version(x.tag_name)[1]))[0];
      if(!a||!latest)throw Error();
      const tag=latest.tag_name,url='https://github.com/InstructorMap/emergencias-360/releases/download/'+tag+'/EMP-socio-release.apk';
      if(!latest.assets?.some(x=>x.name==='EMP-socio-release.apk'&&x.browser_download_url===url&&x.size>0))throw Error();
      const newer=Number(version(tag)[1])>Number(a[1]);
      status.textContent=newer?'Hay una actualización de EMP Socio · '+tag:'Tu app está actualizada · '+current.tag;
      if(newer)link.href=url;else link.removeAttribute('href');
      link.hidden=!newer;window.SocioUI.update(newer?tag:null);last=Date.now();
    }catch{status.textContent='No se pudo verificar la versión. Intentá de nuevo con conexión.';}
    finally{clearTimeout(timer);button.disabled=false;}
  }
  button.onclick=()=>check(true);window.EMPUpdates={check};
})();
