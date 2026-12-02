{
const P=window.PRICING,SIZES=P.sizes,S=P;
const MATS=["Household junk","Remodel / construction","Roofing","Yard waste","Dirt / concrete / asphalt"];
const PLACES=["Driveway / private property","Street (city permit may be needed)"];
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=n=>"$"+Number(n||0).toLocaleString("en-US");
const O={zip:"",zone:null,size:null,mat:null,place:0,sent:false,ok:false};
const findZone=z=>S.zones.find(x=>x.zips.includes(z))||null;
function check(){
  const z=$("zip").value.trim();O.zip=z;
  if(!/^\d{5}$/.test(z)){O.zone=null;$("zmsg").innerHTML='<div class="msg bad">Please enter a 5-digit ZIP code.</div>';return render()}
  O.zone=findZone(z);
  $("zmsg").innerHTML=O.zone?`<div class="msg ok">Good news — we deliver to ${esc(z)}. You're in our <b>${esc(O.zone.name)}</b> area.</div>`:`<div class="msg bad">${esc(S.outMsg)}</div>`;
  if(!O.zone)O.size=null;render();
}
function render(){
  const on=!!O.zone;["s2","s3","s4"].forEach(i=>$(i).classList.toggle("lock",!on));
  const heavy=O.mat===4;
  $("sizes").innerHTML=SIZES.map((s,i)=>{const dis=heavy&&i!==2;return `<button type="button" class="sz" data-i="${i}" aria-pressed="${O.size===i}" ${dis?"disabled":""}><span class="y">${s.y}<small> yard</small></span><span class="u">${esc(s.short)}</span><span class="p">${on?money(O.zone.p[i]):"Enter ZIP"}</span></button>`}).join("");
  $("mats").innerHTML=MATS.map((m,i)=>`<button type="button" class="chip" data-m="${i}" aria-pressed="${O.mat===i}">${m}</button>`).join("");
  $("matnote").textContent=heavy?"Heavy material goes in the 10-yard low-boy only, so we've selected it for you.":(O.size===2&&O.mat!==null)?"The 10-yard low-boy is for clean dirt, concrete and asphalt — mixed debris costs more to dispose of.":"";
  $("place").innerHTML=PLACES.map((p,i)=>`<button type="button" class="chip" data-p="${i}" aria-pressed="${O.place===i}">${p}</button>`).join("");
  $("plnote").textContent=O.place===1?"We'll confirm whether your street needs a city permit before delivery.":"Larger sizes need about 3–4 car lengths of clear space.";
  // hidden fields for Netlify Forms
  $("f-zone").value=O.zone?O.zone.name:"";$("f-size").value=O.size!==null?SIZES[O.size].y+" yard":"";
  $("f-price").value=O.zone&&O.size!==null?O.zone.p[O.size]:"";$("f-material").value=O.mat!==null?MATS[O.mat]:"";$("f-placement").value=PLACES[O.place];
  ticket();
}
function ready(){return O.zone&&O.size!==null&&O.mat!==null&&$("d1").value&&$("addr").value.trim()&&$("nm").value.trim()&&$("ph").value.trim()}
function ticket(){
  const t=$("ticket");
  if(O.sent){const nm=esc($("nm").value.split(" ")[0]||""),sz=SIZES[O.size].y,pr=money(O.zone.p[O.size]);
    t.innerHTML=O.ok?`<div class="done"><span class="stamp">Request received</span><h2>Thanks, ${nm}!</h2><p>We'll call or text <b>${esc($("ph").value)}</b> shortly to confirm your ${sz}-yard dumpster (${pr}).</p><button type="button" class="btn line sm" id="again">Start over</button></div>`
    :`<div class="done"><span class="stamp">Almost done</span><h2>Your quote: ${pr}</h2><p>${sz}-yard dumpster to ${esc(O.zip)}. Call or text <b>${esc(S.phone)}</b> and we'll lock in your delivery.</p><a class="btn" href="tel:${esc(S.tel)}">Call ${esc(S.phone)}</a> <button type="button" class="btn line sm" id="again">Start over</button></div>`;return}
  const z=O.zone,s=O.size;
  const rows=[["ZIP",O.zip||"—"],["Area",z?z.name:"—"],["Size",s!==null?SIZES[s].y+" yard":"—"],["Material",O.mat!==null?MATS[O.mat]:"—"],["Delivery",$("d1").value||"—"],["Placement",PLACES[O.place].split(" (")[0]]];
  const r=ready();
  t.innerHTML=`${z?'<span class="stamp">'+esc(z.name)+'</span>':''}<h3>Your order</h3>${rows.map(x=>`<div class="row"><span>${x[0]}</span><span>${esc(x[1])}</span></div>`).join("")}
  <div class="total"><span>Total</span><b>${z&&s!==null?money(z.p[s]):"—"}</b></div>
  <p class="fine">Includes delivery, pickup and ${esc(S.incDays)} days. Extra days ${money(S.extraDay)} each; weight over the limit ${money(S.perTon)}/ton.</p>
  <button type="submit" form="orderform" class="btn" id="send" ${r?"":"disabled"}>Request this dumpster</button>
  <p class="fine">${r?"No payment now — we confirm every order personally.":"Complete the steps to send your request."}</p>`;
}
async function submit(e){
  e.preventDefault();if(!ready())return;
  const b=$("send");if(b){b.disabled=true;b.textContent="Sending…"}
  try{const r=await fetch(location.pathname,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams(new FormData($("orderform"))).toString()});O.ok=r.ok}catch(err){O.ok=false}
  O.sent=true;ticket();
}
document.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b)return;
  if(b.id==="chk")return check();
  if(b.dataset.i!==undefined&&!b.disabled){O.size=+b.dataset.i;return render()}
  if(b.dataset.m!==undefined){O.mat=+b.dataset.m;if(O.mat===4)O.size=2;return render()}
  if(b.dataset.p!==undefined){O.place=+b.dataset.p;return render()}
  if(b.id==="again"){Object.assign(O,{zip:"",zone:null,size:null,mat:null,place:0,sent:false,ok:false});$("orderform").reset();$("zmsg").innerHTML="";return render()}
});
$("orderform").addEventListener("submit",submit);
$("zip").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();check()}});
$("zip").addEventListener("input",e=>{e.target.value=e.target.value.replace(/\D/g,"");if(e.target.value.length===5)check()});
["d1","addr","nm","ph"].forEach(i=>$(i).addEventListener("input",ticket));
$("d1").min=new Date().toISOString().slice(0,10);
const m=location.hash.match(/^#zip-(\d{5})$/);
if(m){$("zip").value=m[1];check()}else render();
}
