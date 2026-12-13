{
const P=window.PRICING,SIZES=P.sizes,S=P,C=window.ORDERCFG||{pay:false,img:{}};
const MATS=["Household junk","Remodel / construction","Roofing","Yard waste","Dirt / concrete / asphalt"];
const PLACES=["Driveway","Street (permit may be needed)"];
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=n=>"$"+Number(n||0).toLocaleString("en-US");
const uuid=()=>(crypto.randomUUID?crypto.randomUUID():"10000000-1000-4000-8000-100000000000".replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16)));
const O={zip:"",zone:null,size:null,mat:null,place:0,sent:false,ok:false,demo:false,card:false,busy:false,err:"",txn:null,ref:"",id:uuid()};
let stax=null;
const findZone=z=>S.zones.find(x=>x.zips.includes(z))||null;
function check(){
  const z=$("zip").value.trim();O.zip=z;
  if(!/^\d{5}$/.test(z)){O.zone=null;$("zmsg").innerHTML='<div class="msg bad">Please enter a 5-digit ZIP code.</div>';return render()}
  O.zone=findZone(z);
  $("zmsg").innerHTML=O.zone?`<div class="msg ok">Good news — we deliver to ${esc(z)}. You're in our <b>${esc(O.zone.name)}</b> area.</div>`:`<div class="msg bad">${esc(S.outMsg)}</div>`;
  if(!O.zone)O.size=null;render();
}
function render(){
  const on=!!O.zone;["s2","s3","s4","s5"].forEach(i=>$(i).classList.toggle("lock",!on));
  const heavy=O.mat===4;
  $("sizes").innerHTML=SIZES.map((s,i)=>{const dis=heavy&&i!==2;return `<button type="button" class="sz" data-i="${i}" aria-pressed="${O.size===i}" ${dis?"disabled":""}><span class="pic" style="background-image:url('${esc(C.img[s.y]||"")}')"></span><span class="y">${s.y}<small> yard</small></span><span class="u">${esc(s.short)}</span><span class="p">${on?money(O.zone.p[i]):"Enter ZIP"}</span></button>`}).join("");
  $("mats").innerHTML=MATS.map((m,i)=>`<button type="button" class="chip" data-m="${i}" aria-pressed="${O.mat===i}">${m}</button>`).join("");
  $("matnote").textContent=heavy?"Heavy material goes in the 10-yard low-boy only, so we've selected it for you.":(O.size===2&&O.mat!==null)?"The 10-yard low-boy is for clean dirt, concrete and asphalt — mixed debris costs more to dispose of.":"";
  $("place").innerHTML=PLACES.map((p,i)=>`<button type="button" class="chip" data-p="${i}" aria-pressed="${O.place===i}">${p}</button>`).join("");
  $("plnote").textContent=O.place===1?"We'll confirm whether your street needs a city permit before delivery.":"Larger sizes need about 3–4 car lengths of clear space.";
  $("f-zone").value=O.zone?O.zone.name:"";$("f-size").value=O.size!==null?SIZES[O.size].y+" yard":"";
  $("f-price").value=O.zone&&O.size!==null?O.zone.p[O.size]:"";$("f-material").value=O.mat!==null?MATS[O.mat]:"";$("f-placement").value=PLACES[O.place];
  ticket();
}
const filled=()=>O.zone&&O.size!==null&&O.mat!==null&&$("d1").value&&$("addr").value.trim()&&$("city").value.trim()&&$("nm").value.trim().includes(" ")&&$("ph").value.replace(/\D/g,"").length>=10&&/\S+@\S+\.\S+/.test($("em").value);
const cardOk=()=>O.demo||(O.card&&$("cmo").value&&$("cyr").value);
function missing(){
  if(!O.zone)return"Enter your ZIP code";if(O.size===null)return"Pick a size";if(O.mat===null)return"Tell us what's going in it";
  if(!$("d1").value||!$("addr").value.trim()||!$("city").value.trim())return"Add the delivery date and address";
  if(!$("nm").value.trim().includes(" "))return"Add your first and last name";if($("ph").value.replace(/\D/g,"").length<10)return"Add your mobile number";
  if(!/\S+@\S+\.\S+/.test($("em").value))return"Add your email for the receipt";if(!cardOk())return"Enter your card details";if(!$("agree1").checked)return"Agree to the rental agreement";if(!$("agree2").checked)return"Authorize the card";return"";
}
function ticket(){
  const t=$("ticket");
  if(O.sent){const nm=esc($("nm").value.split(" ")[0]||""),sz=SIZES[O.size].y,pr=money(O.zone.p[O.size]);
    t.innerHTML=`<div class="done">${O.demo?'<span class="stamp">Preview only — no card charged</span>':'<span class="paid">Paid '+pr+'</span>'}<h2>You're booked, ${nm}!</h2><p class="ref">Order #${esc(O.ref)}</p><p>Your ${sz}-yard dumpster is set for ${esc($("d1").value)} at ${esc($("addr").value)}, ${esc($("city").value)}. We'll call or text <b>${esc($("ph").value)}</b> to confirm the delivery window${O.demo?"":", and your receipt is on its way to "+esc($("em").value)}.</p>${O.ok?"":`<p class="fine">Your payment went through, but we couldn't save the order details. Please call or text ${esc(S.phone)} with order #${esc(O.ref)}.</p>`}<button type="button" class="btn line sm" id="again">Start over</button></div>`;return}
  const z=O.zone,s=O.size,m=missing(),r=!m&&!O.busy,pr=z&&s!==null?money(z.p[s]):"—";
  const rows=[["Area",z?z.name+" · "+O.zip:"—"],["Size",s!==null?SIZES[s].y+" yard":"—"],["Material",O.mat!==null?MATS[O.mat]:"—"],["Delivery",$("d1").value||"—"],["Placement",PLACES[O.place].split(" (")[0]]];
  t.innerHTML=`${s!==null?`<div class="tpic" style="background-image:url('${esc(C.img[SIZES[s].y]||"")}')"></div>`:""}<h3>Your order</h3>${rows.map(x=>`<div class="row"><span>${x[0]}</span><span>${esc(x[1])}</span></div>`).join("")}
  <div class="total"><span>Total</span><b>${pr}</b></div>
  <p class="fine">Includes delivery, pickup and ${esc(S.incDays)} days. Extra weeks ${money(S.extraWeek)} each; ${z?"weight over the limit "+money(z.perTon)+"/ton":"weight over the limit is billed per ton"}.</p>
  ${O.err?`<div class="msg bad" style="margin-top:12px">${esc(O.err)}</div>`:""}
  <button type="submit" form="orderform" class="btn" id="send" ${r?"":"disabled"}>${O.busy?"Processing…":z&&s!==null?"Pay "+pr+" &amp; book":"Pay &amp; book"}</button>
  <p class="fine">${m?esc(m)+" to continue.":O.demo?"Preview mode — the card form goes live once Stax is connected.":"Your card is charged when you book."}</p>`;
}
function setupPayment(){
  const now=new Date(),y=now.getFullYear();
  $("cmo").innerHTML='<option value="">MM</option>'+Array.from({length:12},(_,i)=>`<option>${String(i+1).padStart(2,"0")}</option>`).join("");
  $("cyr").innerHTML='<option value="">YYYY</option>'+Array.from({length:12},(_,i)=>`<option>${y+i}</option>`).join("");
  ["cmo","cyr"].forEach(i=>$(i).addEventListener("change",ticket));
  if(C.pay&&C.token&&typeof StaxJs==="function"){
    const st={"font-size":"17px","font-family":"Barlow, Arial, sans-serif",width:"100%",height:"40px",border:"none",outline:"none"};
    stax=new StaxJs(C.token,{number:{id:"card-number",placeholder:"1234 5678 9012 3456",style:st,format:"prettyFormat"},cvv:{id:"card-cvv",placeholder:"123",style:st}});
    stax.showCardForm().then(()=>{$("paynote").textContent="Card details go straight to Stax. We never see or store your card number."}).catch(()=>{$("paynote").textContent="The card form didn't load. Please refresh, or call or text "+S.phone+"."});
    stax.on("card_form_complete",()=>{O.card=true;ticket()});stax.on("card_form_uncomplete",()=>{O.card=false;ticket()});
  }else{
    O.demo=true;
    $("card-number").textContent="Secure card field (loads from Stax)";$("card-cvv").textContent="CVV";
    $("paynote").textContent="Preview: online payment turns on once your Stax account is connected.";
  }
}
async function saveForm(){
  try{const r=await fetch(location.pathname,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams(new FormData($("orderform"))).toString()});return r.ok}catch(e){return false}
}
async function submit(e){
  e.preventDefault();if(missing()||O.busy)return;
  O.busy=true;O.err="";ticket();O.ref=O.id.slice(0,8).toUpperCase();$("f-ref").value=O.ref;$("f-agreedat").value=new Date().toISOString();
  if(O.demo){await new Promise(r=>setTimeout(r,700));O.ok=true;O.sent=true;O.busy=false;return ticket()}
  const parts=$("nm").value.trim().split(/\s+/);
  try{
    const pm=await stax.tokenize({firstname:parts[0].slice(0,50),lastname:parts.slice(1).join(" ").slice(0,50),method:"card",month:$("cmo").value,year:$("cyr").value,
      phone:$("ph").value,email:$("em").value,address_1:$("addr").value,address_city:$("city").value,address_state:"CA",address_zip:O.zip,address_country:"USA"});
    const r=await fetch(C.fn,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({payment_method_id:pm.id,zip:O.zip,size:SIZES[O.size].y,material:MATS[O.mat],order_id:O.id,agreed:$("agree1").checked,card_auth:$("agree2").checked,agreed_at:$("f-agreedat").value})});
    const d=await r.json().catch(()=>({}));
    if(!r.ok||!d.ok)throw new Error(d.error||"Payment didn't go through. You have not been charged.");
    $("f-paystat").value="PAID "+money(d.total);$("f-txn").value=d.transaction_id||"";$("f-pm").value=pm.id||"";$("f-cust").value=pm.customer_id||(pm.customer&&pm.customer.id)||"";
    O.ok=await saveForm();O.sent=true;
  }catch(err){O.err=(err&&err.message)||"Please check your card details and try again.";}
  O.busy=false;ticket();
}
document.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b)return;
  if(b.id==="chk")return check();
  if(b.dataset.i!==undefined&&!b.disabled){O.size=+b.dataset.i;return render()}
  if(b.dataset.m!==undefined){O.mat=+b.dataset.m;if(O.mat===4)O.size=2;return render()}
  if(b.dataset.p!==undefined){O.place=+b.dataset.p;return render()}
  if(b.id==="again"){location.reload()}
});
$("orderform").addEventListener("submit",submit);
$("zip").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();check()}});
$("zip").addEventListener("input",e=>{e.target.value=e.target.value.replace(/\D/g,"");if(e.target.value.length===5)check()});
["d1","addr","city","nm","ph","em"].forEach(i=>$(i).addEventListener("input",ticket));
["agree1","agree2"].forEach(i=>$(i).addEventListener("change",ticket));
$("d1").min=new Date().toISOString().slice(0,10);
setupPayment();
const m=location.hash.match(/^#zip-(\d{5})$/);
if(m){$("zip").value=m[1];check()}else render();
}
