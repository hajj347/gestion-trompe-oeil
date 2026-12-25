// Configuration Supabase : renseigner les deux valeurs publiques après création du projet.
const SUPABASE_URL = "https://zyqmfdompchwjsjlmcjq.supabase.co/rest/v1/";
const SUPABASE_ANON_KEY = "sb_publishable_OfRLMO36OfD1bt0VsbCKxQ_ckFEJPTf";
const TEAM = {
  Majid:   {color:"#3478f6", pin:"3434"},
  Hafsa:   {color:"#e65b9a", pin:"3434"},
  Kawthar: {color:"#239b75", pin:"3434"},
  Halima:  {color:"#9466d8", pin:"3434"}
};
const ITEMS = [
  {name:"Cacahuète",price:7},{name:"Noisette",price:7},
  {name:"Pécan",price:8},{name:"Pistache",price:8},
  {name:"Citron",price:6},{name:"Framboise",price:6}
];
let db=null, current=null, products=[], orders=[], presenceChannel=null, activityChannel=null;
const $=id=>document.getElementById(id);
const money=n=>new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"}).format(n);
const configured=()=>SUPABASE_URL.startsWith("https://") && !SUPABASE_URL.includes("REMPLACER") && SUPABASE_ANON_KEY.length>20 && !SUPABASE_ANON_KEY.includes("REMPLACER");
function log(message){if(!db||!current)return;db.from("activity").insert({actor:current,message}).then(()=>{});}
function renderProducts(){
  $("products").innerHTML=products.map(p=>`<div class="product"><div><strong>${p.name}</strong><span class="price">${money(p.price)} / pièce</span></div><div class="counter"><button class="ghost" data-stock="${p.name}" data-delta="-1">−1</button><b>${p.stock}</b><button data-stock="${p.name}" data-delta="1">+1</button></div></div>`).join("");
  $("productSelect").innerHTML=ITEMS.map(p=>`<option value="${p.name}">${p.name} — ${money(p.price)}</option>`).join("");
}
async function loadAll(){
 const [p,o]=await Promise.all([db.from("products").select("*").order("name"),db.from("orders").select("*").order("created_at",{ascending:false})]);
 if(p.error||o.error){alert("Erreur de lecture Supabase. Vérifie le script SQL et les accès.");return}
 products=p.data;orders=o.data;renderProducts();renderOrders();renderStats();loadHistory();
}
function renderStats(){
 $("revenue").textContent=money(orders.filter(o=>o.status!=="Annulée").reduce((s,o)=>s+o.price*o.quantity,0));
 $("orderCount").textContent=orders.filter(o=>o.status!=="Annulée").length;
}
function renderOrders(){
 $("orders").innerHTML=orders.length?orders.map(o=>`<article class="order"><div><strong>${escapeHtml(o.snap_name)}</strong> · ${o.quantity} × ${escapeHtml(o.product)} <b>${money(o.price*o.quantity)}</b><br><small>${o.delivery?"Livraison":"Retrait"} · ${escapeHtml(o.created_by)} · ${new Date(o.created_at).toLocaleString("fr-FR")}</small><br><span class="pill">${escapeHtml(o.status)}</span>${o.notes?`<span class="pill">${escapeHtml(o.notes)}</span>`:""}</div><div><select data-status="${o.id}">${["À préparer","Prête","Terminée","Annulée"].map(s=>`<option ${o.status===s?"selected":""}>${s}</option>`).join("")}</select></div></article>`).join(""):'<p class="muted">Aucune commande pour le moment.</p>';
}
function escapeHtml(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function loadHistory(){
 const {data}=await db.from("activity").select("*").order("created_at",{ascending:false}).limit(25);
 $("history").innerHTML=(data||[]).map(a=>`<p><b>${escapeHtml(a.actor)}</b> — ${escapeHtml(a.message)} <span class="muted">· ${new Date(a.created_at).toLocaleString("fr-FR")}</span></p>`).join("")||'<p class="muted">Aucune action enregistrée.</p>';
}
function startPresence(){
 presenceChannel=db.channel("team-presence",{config:{presence:{key:current}}});
 presenceChannel.on("presence",{event:"sync"},()=>{const state=presenceChannel.presenceState();const names=Object.keys(state);$("onlineCount").textContent=`${names.length} / 4`;$("onlinePeople").innerHTML=names.map(n=>`<span class="person" style="border-left:3px solid ${TEAM[n]?.color||"#aaa"}">${n}</span>`).join("");$("presence").innerHTML='<i style="background:#239b75"></i> Synchronisé';});
 presenceChannel.subscribe(async status=>{if(status==="SUBSCRIBED")await presenceChannel.track({online_at:new Date().toISOString()});});
 activityChannel=db.channel("db-changes").on("postgres_changes",{event:"*",schema:"public",table:"products"},loadAll).on("postgres_changes",{event:"*",schema:"public",table:"orders"},loadAll).on("postgres_changes",{event:"*",schema:"public",table:"activity"},loadHistory).subscribe();
}
$("loginBtn").onclick=async()=>{
 if(!configured()){$("loginError").textContent="La connexion Supabase n'est pas encore configurée. Suis le guide README.";return}
 const name=$("profile").value,pin=$("pin").value;
 // Les PIN ne sont jamais enregistrés dans le navigateur : vérification côté base via RPC.
 const {data,error}=await db.rpc("verify_team_pin",{p_name:name,p_pin:pin});
 if(error||!data){$("loginError").textContent="Profil ou code PIN incorrect.";return}
 current=name;$("login").hidden=true;$("app").hidden=false;
 $("who").innerHTML=`<span style="color:${TEAM[name].color};font-weight:800">${name}</span> connecté(e)`;
 const {data:sale}=await db.from("settings").select("value").eq("key","sale_date").maybeSingle();
 $("saleDate").value=sale?.value||new Date().toISOString().slice(0,10);
 await loadAll();startPresence();log("s'est connecté(e)");
};
$("logout").onclick=async()=>{if(presenceChannel)await db.removeChannel(presenceChannel);if(activityChannel)await db.removeChannel(activityChannel);current=null;$("app").hidden=true;$("login").hidden=false;$("pin").value="";};
$("products").addEventListener("click",async e=>{const b=e.target.closest("[data-stock]");if(!b)return;const p=products.find(x=>x.name===b.dataset.stock),next=p.stock+Number(b.dataset.delta);if(next<0)return alert("Le stock ne peut pas être négatif.");const {error}=await db.from("products").update({stock:next,updated_by:current}).eq("name",p.name);if(error)alert(error.message);else log(`${b.dataset.delta==="1"?"a ajouté":"a retiré"} 1 ${p.name} (stock : ${next})`);});
$("orderForm").onsubmit=async e=>{e.preventDefault();const product=$("productSelect").value,item=ITEMS.find(x=>x.name===product),quantity=Number($("quantity").value),snap=$("snap").value.trim();const stock=products.find(p=>p.name===product)?.stock??0;if(quantity>stock)return alert(`Stock insuffisant : ${stock} disponible(s).`);const {error}=await db.from("orders").insert({snap_name:snap,product,price:item.price,quantity,delivery:$("delivery").value==="true",notes:$("notes").value,created_by:current,status:"À préparer"});if(error)alert(error.message);else{log(`a créé une commande pour ${snap} : ${quantity} × ${product}`);$("orderForm").reset();$("quantity").value=1;}};
$("orders").addEventListener("change",async e=>{if(!e.target.dataset.status)return;const id=e.target.dataset.status,status=e.target.value;const {error}=await db.from("orders").update({status,updated_by:current}).eq("id",id);if(error)alert(error.message);else log(`a changé le statut d'une commande : ${status}`);});
$("saleDate").onchange=async()=>{const {error}=await db.from("settings").upsert({key:"sale_date",value:$("saleDate").value,updated_by:current});if(error)alert(error.message);else log(`a modifié la date de vente flash : ${$("saleDate").value}`);};
if(configured())db=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
