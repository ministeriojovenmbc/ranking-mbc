/* Premios Novatos 2026 · votación y resultados en vivo.
   Los votos se guardan en Google Sheets a través de la aplicación web de Apps Script (config.js). */
(function () {
const API = (window.PREMIOS_API || "").trim();
const VISTA = document.body.dataset.vista || "votar";

const CATS = [
  {award:"La persona más alegre", q:"¿Quién es, para ti, la persona más alegre entre los Coordinadores Generales, Asociados y Regionales?"},
  {award:"Las ideas más ocurrentes", q:"¿Quién es, para ti, la coordinadora o el coordinador (General, Asociado o Regional) con las ideas más ocurrentes?"},
  {award:"Elegancia de gala", q:"¿Quién es, para ti, la coordinadora o el coordinador (General, Asociado o Regional) que se viste con más elegancia?"},
  {award:"La mejor voz de mando", q:"¿Quién es, para ti, la coordinadora o el coordinador (General, Asociado o Regional) con la mejor voz de mando?"},
  {award:"El carácter más fuerte", q:"¿Quién es, para ti, la coordinadora o el coordinador (General, Asociado o Regional) con el carácter más fuerte?"},
  {award:"100 puntos en organización", q:"¿Quién es, para ti, la coordinadora o el coordinador (General, Asociado o Regional) que es 100 puntos en organización?"},
  {award:"Experto en campamentos", q:"¿Quién es, para ti, la coordinadora o el coordinador (General, Asociado o Regional) más hábil en todo lo que tiene que ver con campamentos?"},
  {award:"La mente más creativa", q:"¿Quién es, para ti, la coordinadora o el coordinador (General, Asociado o Regional) con más creatividad?"},
  {award:"Los mejores consejos", q:"¿Quién es, para ti, la coordinadora o el coordinador (General, Asociado o Regional) que da los mejores consejos?"},
  {award:"Ejemplo de espiritualidad", q:"¿Quién es, para ti, la coordinadora o el coordinador (General, Asociado o Regional) que más se destaca por su espiritualidad?"},
  {award:"La persona más influyente", q:"¿Quién es, para ti, la coordinadora o el coordinador (General, Asociado o Regional) más influyente?"},
  {award:"La ternura en persona", q:"¿Quién es, para ti, la coordinadora o el coordinador (General, Asociado o Regional) más tierna o tierno?"}
];
const CARGOS = ["Secretaria","Coord. General","Coord. Asociado","Coord. Regional"];
const REGIONES = [...Array.from({length:20},(_,i)=>"Región "+(i+1)),"MBC"];

const $app = document.getElementById("app");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const tidy = s => String(s||"").replace(/\s+/g," ").trim();
const pad = n => String(n).padStart(2,"0");
const store = {
  get(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } },
  set(k,v){ try{ localStorage.setItem(k,v); }catch(e){} },
  del(k){ try{ localStorage.removeItem(k); }catch(e){} }
};
function toTop(){ document.querySelector(".stage").scrollIntoView({behavior:"smooth",block:"start"}); }

/* ---------- Conexión con Google ---------- */
async function apiGet(accion, params){
  const q = new URLSearchParams(Object.assign({accion}, params||{}));
  const r = await fetch(API + "?" + q.toString(), {cache:"no-store"});
  if(!r.ok) throw new Error("http "+r.status);
  return r.json();
}
async function apiPost(data){
  // text/plain evita la consulta previa de CORS que Apps Script no responde
  const r = await fetch(API, {method:"POST", headers:{"Content-Type":"text/plain;charset=utf-8"}, body:JSON.stringify(data)});
  if(!r.ok) throw new Error("http "+r.status);
  return r.json();
}
function showSetup(){
  $app.innerHTML = `<div class="panel reveal"><div class="kicker">Configuración</div><h2>Falta conectar la votación</h2>
  <p class="lede">Pega el enlace de la aplicación web de Google (termina en <b>/exec</b>) en el archivo <b>premios/config.js</b> y vuelve a publicar el sitio.</p></div>`;
}

/* ================= VOTAR ================= */
let device = store.get("pn26-dev");
if(!device){ device = "d"+Date.now().toString(36)+Math.random().toString(36).slice(2,10); store.set("pn26-dev",device); }
let login = null, answers = Array(12).fill(""), names = [];
try{ const d = JSON.parse(store.get("pn26-draft")||"null"); if(d){ login=d.login||null; if(Array.isArray(d.answers)) answers=d.answers.concat(Array(12).fill("")).slice(0,12); } }catch(e){}
const saveDraft = () => store.set("pn26-draft", JSON.stringify({login,answers}));

function showClosed(){
  $app.innerHTML = `<div class="panel final reveal"><div class="kicker">Votación</div><h2>La votación está cerrada</h2>
  <p class="lede">Gracias por tu interés. Los ganadores se anuncian el 6 de diciembre en El Jardín de las Victorias.</p></div>`;
}
function showDone(nombre){
  $app.innerHTML = `<div class="panel final reveal"><div class="seal">✓</div><div class="kicker">Voto registrado</div>
  <h2>${nombre?`¡Gracias, ${esc(nombre.split(" ")[0])}!`:"Ya votaste"}</h2>
  <p class="lede">Tu voto quedó guardado. Cada persona vota una sola vez. Los ganadores de los Premios Novatos se anuncian el 6 de diciembre en El Jardín de las Victorias.</p></div>`;
}
function showOffline(){
  $app.innerHTML = `<div class="panel reveal"><div class="kicker">Conexión</div><h2>No se pudo abrir la votación</h2>
  <p class="lede">Revisa tu conexión a internet y vuelve a cargar la página.</p>
  <button class="btn btn-gold" type="button" onclick="location.reload()">Volver a intentar</button></div>`;
}

function showLogin(){
  const l = login || {};
  $app.innerHTML = `<div class="panel reveal">
    <div class="kicker">Paso 1 de 2 · Identificación</div>
    <h2>¿Quién está votando?</h2>
    <p class="lede">Escribe tus datos tal como te conocen en la MBC. Cada persona puede votar una sola vez.</p>
    <form id="loginForm" novalidate>
      <div class="field"><label for="fNombre">Nombre completo</label>
        <input type="text" id="fNombre" autocomplete="name" autocapitalize="words" placeholder="Nombre y apellidos" value="${esc(l.nombre||"")}"></div>
      <div class="row2">
        <div class="field"><label for="fCargo">Cargo</label>
          <select id="fCargo"><option value="">Selecciona tu cargo</option>${CARGOS.map(c=>`<option ${l.cargo===c?"selected":""}>${c}</option>`).join("")}</select></div>
        <div class="field"><label for="fRegion">Región</label>
          <select id="fRegion"><option value="">Selecciona tu región</option>${REGIONES.map(r=>`<option ${l.region===r?"selected":""}>${r}</option>`).join("")}</select></div>
      </div>
      <div class="actions" style="margin-top:6px"><span class="fine" style="margin:0">Tu voto es confidencial.</span>
        <button class="btn btn-gold" type="submit" id="goBtn">Continuar a la boleta</button></div>
      <div class="msg" id="loginMsg" role="alert"></div>
    </form></div>`;
  document.getElementById("loginForm").addEventListener("submit", async e=>{
    e.preventDefault();
    const nombre = tidy(document.getElementById("fNombre").value);
    const cargo = document.getElementById("fCargo").value;
    const region = document.getElementById("fRegion").value;
    const msg = document.getElementById("loginMsg"), btn = document.getElementById("goBtn");
    msg.textContent = "";
    if(nombre.split(" ").length<2){ msg.textContent="Escribe tu nombre y al menos un apellido."; return; }
    if(!cargo){ msg.textContent="Selecciona tu cargo."; return; }
    if(!region){ msg.textContent="Selecciona tu región."; return; }
    btn.disabled = true; btn.textContent = "Verificando…";
    try{
      const r = await apiGet("revisar", {nombre, dispositivo:device});
      if(!r.abierta){ showClosed(); return; }
      if(r.dispositivoUsado){ store.set("pn26-voted","1"); showDone(""); return; }
      if(r.nombreUsado){ msg.textContent = `“${nombre}” ya registró su voto. Si eres otra persona con el mismo nombre, agrega tu segundo apellido.`; btn.disabled=false; btn.textContent="Continuar a la boleta"; return; }
      login = {nombre, cargo, region}; saveDraft();
      showBallot(); toTop();
    }catch(err){
      msg.textContent = "No se pudo verificar. Revisa tu conexión e inténtalo otra vez.";
      btn.disabled=false; btn.textContent="Continuar a la boleta";
    }
  });
}

function showBallot(){
  $app.innerHTML = `<div class="panel reveal">
    <div class="who"><div><div class="kicker">Paso 2 de 2 · Boleta</div><div class="nm">${esc(login.nombre)}</div><small>${esc(login.cargo)} · ${esc(login.region)}</small></div>
      <button class="linkbtn" id="chg" type="button">Cambiar mis datos</button></div>
    <div class="progress"><div class="bar"><i id="barFill"></i></div><span class="count" id="countTxt"></span></div>
    <datalist id="names">${names.map(n=>`<option value="${esc(n)}"></option>`).join("")}</datalist>
    <ol class="cats">${CATS.map((c,i)=>`
      <li class="cat ${tidy(answers[i])?"done":""}" id="cat${i}">
        <div class="num">${pad(i+1)}</div>
        <div><div class="award">${esc(c.award)}<span class="ok" aria-hidden="true">✓</span></div><h3 id="q${i}">${esc(c.q)}</h3>
        <input type="text" id="ans${i}" list="names" aria-labelledby="q${i}" autocapitalize="words" placeholder="Nombre y apellido de la persona" value="${esc(answers[i])}" autocomplete="off"></div>
      </li>`).join("")}</ol>
    <hr class="rule">
    <div class="actions"><span class="msg" id="ballotMsg" role="alert" style="margin:0"></span>
      <button class="btn btn-gold" id="toReview" type="button">Revisar mi voto</button></div>
    <p class="fine">La lista sugiere nombres de quienes ya votaron, pero puedes escribir cualquier nombre. Usa nombre y apellido para que tu voto se cuente bien.</p></div>`;
  document.getElementById("chg").onclick = ()=>{ showLogin(); toTop(); };
  CATS.forEach((_,i)=>{
    const inp = document.getElementById("ans"+i);
    inp.addEventListener("input",()=>{ answers[i]=inp.value; document.getElementById("cat"+i).classList.toggle("done",!!tidy(inp.value)); progress(); saveDraft(); });
  });
  document.getElementById("toReview").onclick = ()=>{
    const missing = answers.map((a,i)=>tidy(a)?null:i+1).filter(Boolean);
    if(missing.length){ document.getElementById("ballotMsg").textContent = `Falta responder: ${missing.join(", ")}.`; document.getElementById("ans"+(missing[0]-1)).focus(); return; }
    showReview(); toTop();
  };
  progress();
}
function progress(){
  const n = answers.filter(a=>tidy(a)).length;
  const f=document.getElementById("barFill"), t=document.getElementById("countTxt");
  if(f) f.style.width = (n/12*100)+"%";
  if(t) t.textContent = `${n} / 12`;
}

function showReview(){
  $app.innerHTML = `<div class="panel reveal">
    <div class="kicker">Confirmación</div><h2>Revisa tu voto</h2>
    <p class="lede">Una vez enviado no podrás cambiarlo.</p>
    <ul class="review">${CATS.map((c,i)=>`<li><span class="n">${pad(i+1)}</span><span><em>${esc(c.award)}</em><strong>${esc(tidy(answers[i]))}</strong></span></li>`).join("")}</ul>
    <div class="actions"><button class="btn btn-ghost" id="back" type="button">Volver a editar</button>
      <button class="btn btn-red" id="send" type="button">Enviar mi voto</button></div>
    <div class="msg" id="sendMsg" role="alert"></div></div>`;
  document.getElementById("back").onclick = ()=>{ showBallot(); toTop(); };
  document.getElementById("send").onclick = send;
}
async function send(){
  const btn=document.getElementById("send"), msg=document.getElementById("sendMsg");
  btn.disabled=true; btn.textContent="Enviando…"; msg.textContent="";
  try{
    const r = await apiPost({accion:"votar", nombre:login.nombre, cargo:login.cargo, region:login.region, dispositivo:device, respuestas:answers.map(tidy)});
    if(r.ok){ store.set("pn26-voted","1"); store.del("pn26-draft"); showDone(login.nombre); toTop(); return; }
    const textos = {
      cerrada:"La votación ya está cerrada.",
      nombreUsado:"Ese nombre ya registró su voto. Revisa tus datos.",
      dispositivoUsado:"Desde este teléfono ya se registró un voto.",
      incompleto:"Faltan respuestas. Vuelve a editar tu boleta.",
      nombre:"Escribe tu nombre y al menos un apellido.",
      datos:"Revisa tu cargo y tu región."
    };
    if(r.motivo==="dispositivoUsado") store.set("pn26-voted","1");
    msg.textContent = textos[r.motivo] || "No se pudo registrar el voto. Inténtalo otra vez.";
  }catch(e){ msg.textContent="No se pudo enviar. Revisa tu conexión e inténtalo otra vez."; }
  btn.disabled=false; btn.textContent="Enviar mi voto";
}

async function startVoting(){
  if(store.get("pn26-voted")==="1"){ showDone(""); return; }
  try{
    const st = await apiGet("estado");
    if(!st.abierta){ showClosed(); return; }
  }catch(e){ showOffline(); return; }
  if(login && login.nombre) showBallot(); else showLogin();
  apiGet("nombres").then(r=>{
    names = (r && r.nombres) || [];
    const dl=document.getElementById("names");
    if(dl) dl.innerHTML = names.map(n=>`<option value="${esc(n)}"></option>`).join("");
  }).catch(()=>{});
}

/* ================= RESULTADOS EN VIVO ================= */
let prevLeaders = [], clave = "";
function askKey(error){
  $app.innerHTML = `<div class="panel reveal"><div class="kicker">Solo organización</div><h2>Resultados en vivo</h2>
    <p class="lede">${error?"La clave no es correcta. Inténtalo otra vez.":"Escribe la clave de resultados para ver a los más votados."}</p>
    <form id="keyForm" novalidate><div class="field"><label for="fClave">Clave</label>
      <input type="text" id="fClave" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Clave de resultados"></div>
      <div class="actions"><span></span><button class="btn btn-gold" type="submit">Ver resultados</button></div></form></div>`;
  document.getElementById("keyForm").addEventListener("submit", e=>{
    e.preventDefault();
    clave = tidy(document.getElementById("fClave").value);
    if(clave) startBoard();
  });
}
function startResults(){
  document.body.classList.add("wide");
  const q = new URLSearchParams(location.search);
  clave = q.get("clave") || "";
  // Quita la clave de la barra de direcciones para que no se vea al proyectar
  if(clave){ try{ history.replaceState(null, "", location.pathname); }catch(e){} }
  if(!clave){ try{ clave = sessionStorage.getItem("pn26-clave") || ""; }catch(e){} }
  if(clave) startBoard(); else askKey(false);
}
let polling = false;
function startBoard(){
  $app.innerHTML = `<div class="live-head">
      <div class="live-title"><span class="pulse" id="pulse">En vivo</span><h2>Los más votados</h2></div>
      <div class="stats" id="stats"></div>
    </div>
    <div class="board" id="board"><p class="empty">Cargando resultados…</p></div>
    <p class="fine" id="stamp"></p>`;
  if(!polling){ polling = true; poll(); }
}
async function poll(){
  const pulse=document.getElementById("pulse");
  try{
    const r = await apiGet("resultados", {clave});
    if(!r || !r.ok){ polling=false; try{ sessionStorage.removeItem("pn26-clave"); }catch(e){} askKey(true); return; }
    try{ sessionStorage.setItem("pn26-clave", clave); }catch(e){}
    if(pulse){ pulse.className="pulse"; pulse.textContent = r.abierta ? "En vivo" : "Votación cerrada"; }
    renderResults(r);
    const st=document.getElementById("stamp");
    if(st) st.textContent = `Actualizado a las ${r.hora} · se actualiza solo cada 5 segundos.`;
  }catch(e){
    if(pulse){ pulse.className="pulse off"; pulse.textContent="Reconectando"; }
  }
  setTimeout(poll, 5000);
}
function renderResults(r){
  const stats=document.getElementById("stats"), board=document.getElementById("board");
  if(!stats || !board) return;
  stats.innerHTML =
    `<div class="total"><b>${r.total}</b>votos</div>` +
    Object.keys(r.porCargo).map(c=>`<div><b>${r.porCargo[c]}</b>${esc(c)}</div>`).join("");
  board.innerHTML = r.categorias.map((c,i)=>{
    const top=c.top, lead=top[0], max=lead?lead.votos:1;
    const changed = lead && prevLeaders[i] !== undefined && prevLeaders[i] !== lead.nombre;
    return `<article class="rc ${changed?"flash":""}">
      <div class="rc-h"><span class="n">${pad(i+1)}</span><span class="t">${esc(c.titulo)}</span></div>
      ${lead ? `<div class="leader"><span class="nm">${esc(lead.nombre)}</span><span class="v">${lead.votos} voto${lead.votos>1?"s":""}</span></div>
        <div class="leader-bar"><i style="width:${r.total?Math.round(lead.votos/r.total*100):0}%"></i></div>
        <ol class="rank">${top.slice(1).map(x=>`<li><span class="nm">${esc(x.nombre)}</span><span class="v">${x.votos}</span><span class="tr"><i style="width:${Math.round(x.votos/max*100)}%"></i></span></li>`).join("")}</ol>`
      : `<p class="empty">Aún sin votos.</p>`}
    </article>`;
  }).join("");
  prevLeaders = r.categorias.map(c=>c.top[0]?c.top[0].nombre:undefined);
}

/* ================= ARRANQUE ================= */
if(!API) showSetup();
else if(VISTA==="resultados") startResults();
else startVoting();
})();
