{
const W=document.querySelector(".mapwrap");if(W){
const D=JSON.parse(document.getElementById("mapdata").textContent);
const svg=W.querySelector("svg"),fx=svg.querySelector("#fx"),others=svg.querySelector("#others");
const full=svg.viewBox.baseVal,FW=full.width,FH=full.height,HOME=[0,0,FW,FH];
const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
const out=document.getElementById("zipresult"),inp=document.getElementById("areazip");
let cur=HOME.slice(),raf=0,extra=null;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
function setVB(v){cur=v;svg.setAttribute("viewBox",v.map(n=>n.toFixed(2)).join(" "));const z=v[2]/FW;svg.style.setProperty("--z",z);
  const gb=svg.querySelector("#glowblur");if(gb)gb.setAttribute("stdDeviation",(5*z).toFixed(2));svg.querySelectorAll(".lbl").forEach(g=>{g.setAttribute("transform",`translate(${g.dataset.x} ${g.dataset.y}) scale(${z.toFixed(3)})`);if(!g.classList.contains("city")&&!g.classList.contains("shield"))g.style.opacity=z<.45?0:1})}
function fly(to,ms){return new Promise(res=>{cancelAnimationFrame(raf);if(reduce){setVB(to);return res()}
  const from=cur.slice(),t0=performance.now();
  // zoom out a little mid-flight when travelling far, like a camera move
  const dist=Math.hypot(to[0]-from[0],to[1]-from[1])/FW,bump=Math.min(.35,dist);
  const step=now=>{const t=Math.min(1,(now-t0)/ms),e=ease(t),b=Math.sin(Math.PI*t)*bump;
    const w=from[2]+(to[2]-from[2])*e,h=from[3]+(to[3]-from[3])*e,k=1+b;
    const cx=from[0]+from[2]/2+((to[0]+to[2]/2)-(from[0]+from[2]/2))*e,cy=from[1]+from[3]/2+((to[1]+to[3]/2)-(from[1]+from[3]/2))*e;
    setVB([cx-w*k/2,cy-h*k/2,w*k,h*k]);t<1?raf=requestAnimationFrame(step):res()};raf=requestAnimationFrame(step)})}
function frame(bb){const pad=Math.max(bb.width,bb.height)*1.6+60,w=Math.max(pad,140),h=w*FH/FW;return [bb.x+bb.width/2-w/2,bb.y+bb.height/2-h/2,w,h]}
function clear(){fx.innerHTML="";svg.querySelectorAll(".hit").forEach(p=>p.classList.remove("hit"));delete W.dataset.hl;W.classList.remove("focus");if(extra){extra.remove();extra=null}}
function drop(cx,cy,color){
  const s=cur[2]/FW*1.9;
  fx.innerHTML=`<g transform="translate(${cx} ${cy}) scale(${s})"><ellipse class="dust" rx="26" ry="7" fill="#fff" opacity="0"/>
  <circle class="ring" r="18" fill="none" stroke="${color}" stroke-width="3"/>
  <g class="can"><ellipse cx="0" cy="3" rx="30" ry="5" fill="#000" opacity=".35"/><polygon points="-26,-30 26,-30 26,-4 -18,-4" fill="#c8102e" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/><rect x="-28" y="-33" width="56" height="5" rx="1" fill="#8c0a20"/>
  <text y="-12" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="800" font-size="9.5" fill="#fff">CHAMPION</text>
  <circle cx="-16" cy="-1" r="3.4" fill="#111418"/><circle cx="16" cy="-1" r="3.4" fill="#111418"/></g></g>`;
  if(reduce)fx.querySelector(".can").style.animation="none"}
async function lookup(z){
  clear();
  if(!/^\d{5}$/.test(z)){out.innerHTML='<div class="res bad">Please enter a 5-digit ZIP code.</div>';return}
  const hit=D.zips[z];let path=svg.querySelector(`path[data-zip="${z}"]`);
  if(!hit){ // maybe elsewhere in LA County: load the full county ZIP shapes once
    out.innerHTML='<div class="res">Checking…</div>';
    if(!D.all){try{D.all=await (await fetch(D.allUrl)).json()}catch(e){D.all={}}}
    const d=D.all[z];
    if(!d){await fly(HOME,900);out.innerHTML=`<div class="res bad"><b>We couldn't find ${esc(z)} in Los Angeles County.</b> Double-check the ZIP, or call or text <a href="tel:${D.tel}">${esc(D.phone)}</a>.</div>`;return}
    extra=document.createElementNS("http://www.w3.org/2000/svg","path");extra.setAttribute("d",d);extra.setAttribute("class","outside hit");others.appendChild(extra);path=extra;
  }
  const bb=path.getBBox();W.classList.add("focus");
  const r=svg.getBoundingClientRect();if(r.top<0||r.bottom>innerHeight)svg.scrollIntoView({behavior:reduce?"auto":"smooth",block:"center"});
  out.innerHTML='<div class="res">Finding '+esc(z)+'…</div>';
  if(cur[2]<FW-1)await fly(HOME,700);await fly(frame(bb),1500);
  path.classList.add("hit");
  const c=(hit?D.centers[z]:null)||[bb.x+bb.width/2,bb.y+bb.height/2];
  if(hit){const zn=D.zones[hit.z];W.dataset.hl=hit.z;drop(c[0],c[1],zn.color);
    out.innerHTML=`<div class="res ok" style="--c:${zn.color}"><span class="sw"></span><div><b>Yes — we deliver to ${esc(z)}!</b><p>You're in our <a href="${zn.href}">${esc(zn.name)}</a> area. Dumpsters from <b>${esc(zn.from)}</b>.</p>
      <a class="btn sm" href="${D.order}#zip-${z}">See prices &amp; order</a> <button type="button" class="btn line sm" id="mapreset">Back to full map</button></div></div>`}
  else{drop(c[0],c[1],"#8f99a3");fx.querySelector(".can").style.opacity=.35;
    out.innerHTML=`<div class="res bad"><div><b>${esc(z)} is outside our regular service areas.</b><p>We may still be able to help — call or text <a href="tel:${D.tel}">${esc(D.phone)}</a>.</p><button type="button" class="btn line sm" id="mapreset">Back to full map</button></div></div>`}
}
document.getElementById("zipfind").addEventListener("submit",e=>{e.preventDefault();lookup(inp.value.replace(/\D/g,"").slice(0,5))});
inp.addEventListener("input",()=>{inp.value=inp.value.replace(/\D/g,"").slice(0,5)});
out.addEventListener("click",e=>{if(e.target.id==="mapreset"){clear();out.innerHTML="";fly(HOME,1100);inp.focus()}});
W.querySelectorAll("[data-z]").forEach(el=>{const z=el.dataset.z;const on=()=>{if(!W.classList.contains("focus"))W.dataset.hl=z},off=()=>{if(!W.classList.contains("focus"))delete W.dataset.hl};
  el.addEventListener("mouseenter",on);el.addEventListener("mouseleave",off);el.addEventListener("focus",on);el.addEventListener("blur",off)});
setVB(HOME);
}}
