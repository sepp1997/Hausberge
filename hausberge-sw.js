"use strict";
// Skimo: nimmt geteilte Dateien an und merkt sich angesehene Kartenteile
const APP="app",KARTE="karte",MAX=1500;
const DATEIEN=["hausberge.html","hausberge-manifest.json","skimo-192.png","skimo-512.png"];
self.addEventListener("install",e=>{self.skipWaiting();e.waitUntil(caches.open(APP).then(c=>c.addAll(DATEIEN)));});
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));

async function annehmen(anfrage){
  try{
    const d=await anfrage.formData(),c=await caches.open("eingang");let n=0;
    const ab=(inhalt,name)=>c.put(new Request("eingang/"+Date.now()+"-"+n++),new Response(inhalt,{headers:{"x-name":encodeURIComponent(name)}}));
    for(const f of d.getAll("dateien"))if(f&&f.size)await ab(f,f.name||"Tour.gpx");
    const text=[d.get("url"),d.get("text")].filter(Boolean).join(" ");
    if(!n&&text)await ab(text,"Geteilter Text.txt");
  }catch(x){}
  return Response.redirect("hausberge.html?geteilt=1",303);
}
async function app(anfrage){
  const c=await caches.open(APP),k=new URL(anfrage.url);k.search="";
  try{const a=await fetch(anfrage);if(a.ok)await c.put(k.href,a.clone());return a;}
  catch(x){const a=await c.match(k.href);if(a)return a;throw x;}
}
let zaehler=0;
async function karte(anfrage){
  // "reload" kommt vom Offline-Speichern: die Seite legt das Ergebnis selbst ab
  if(anfrage.cache==="reload")return fetch(anfrage);
  const fest=await(await caches.open("offline")).match(anfrage.url);if(fest)return fest;
  const c=await caches.open(KARTE),da=await c.match(anfrage.url);if(da)return da;
  const a=await fetch(anfrage);
  if(a.ok&&a.type!=="opaque"){
    c.put(anfrage.url,a.clone()).then(async()=>{if(++zaehler%50)return;const k=await c.keys();for(const x of k.slice(0,Math.max(0,k.length-MAX)))await c.delete(x);}).catch(()=>{});
  }
  return a;
}
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(e.request.method==="POST"&&u.origin===location.origin&&u.searchParams.has("teilen"))return e.respondWith(annehmen(e.request));
  if(e.request.method!=="GET")return;
  if(u.origin===location.origin)return e.respondWith(app(e.request));
  if(u.hostname==="tiles.mapterhorn.com"||u.hostname==="geoservices.buergernetz.bz.it")return e.respondWith(karte(e.request));
});
