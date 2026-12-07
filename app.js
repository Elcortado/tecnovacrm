// Punto de entrada: autenticación, navegación, menú lateral y configuración.
import {login,logout,onAuth,getCfg,setCfg,configurado} from "./firebase.js";
import {$,$$,esc,toast,loading,state,DEFAULT_TPL,getPlantillas} from "./utils.js";
import {initComercios,loadComercios} from "./comercios.js";
import {initHistorial,loadHistorial} from "./historial.js";
import "./dashboard.js";

function show(v){$$(".view").forEach(s=>s.hidden=s.id!=="v-"+v);const b=$(`#side [data-view="${v}"]`);
  $$("#side nav button").forEach(x=>x.classList.toggle("on",x===b));$("#title").textContent=$("span",b).textContent;document.body.classList.remove("open");localStorage.setItem("view",v)}
$$("#side nav button").forEach(b=>b.onclick=()=>show(b.dataset.view));
$("#burger").onclick=()=>innerWidth<=820?document.body.classList.toggle("open"):document.body.classList.toggle("collapsed");
$("#logout").onclick=logout;

$("#login-form").onsubmit=async e=>{e.preventDefault();$("#l-err").textContent="";
  if(!configurado)return $("#l-err").textContent="Falta completar firebase-config.js (ver README).";
  try{await login($("#l-mail").value,$("#l-pass").value)}catch{$("#l-err").textContent="Email o contraseña incorrectos."}};

function renderPlantillas(){
  const list=getPlantillas(state.cfg);state.cfg.plantillas=list;
  $("#cfg-templates").innerHTML=list.map((p,i)=>`<article class="template-card" data-tpl data-id="${esc(p.id)}"><div class="template-card-head"><label>Nombre de la plantilla<input data-tpl-name value="${esc(p.nombre)}" placeholder="Ej: Primer contacto"></label>${list.length>1?`<button type="button" class="sm danger-action" data-tpl-del="${esc(p.id)}">ELIMINAR</button>`:""}</div><label>Mensaje <span class="muted">· podés usar {{NOMBRE}} y {{VIDEO}}</span><textarea data-tpl-body rows="9" placeholder="Escribí el mensaje…">${esc(p.contenido)}</textarea></label></article>`).join("");
}
$("#cfg-add").onclick=()=>{state.cfg.plantillas=[...getPlantillas(state.cfg),{id:`tpl-${Date.now()}`,nombre:`Mensaje ${getPlantillas(state.cfg).length+1}`,contenido:DEFAULT_TPL}];renderPlantillas();toast("Nueva plantilla agregada")};
$("#cfg-templates").onclick=e=>{const b=e.target.closest("[data-tpl-del]");if(!b)return;state.cfg.plantillas=getPlantillas(state.cfg).filter(p=>p.id!==b.dataset.tplDel);renderPlantillas()};
$("#cfg-form").onsubmit=async e=>{e.preventDefault();loading(true);
  try{const plantillas=$$("[data-tpl]",$("#cfg-templates")).map((card,i)=>({id:card.dataset.id||getPlantillas(state.cfg)[i]?.id||`tpl-${i}`,nombre:$("[data-tpl-name]",card).value.trim()||`Mensaje ${i+1}`,contenido:$("[data-tpl-body]",card).value.trim()})).filter(p=>p.contenido);
    if(!plantillas.length){toast("Debe existir al menos una plantilla con contenido.","err");return}
    state.cfg={...state.cfg,videoUrl:$("#cfg-video").value.trim(),plantilla:plantillas[0].contenido,plantillas};await setCfg(state.cfg);renderPlantillas();toast("Configuración guardada")
  }catch(err){toast(err.message,"err")}finally{loading(false)}};
$("#cfg-reset").onclick=()=>{state.cfg.plantillas=[{id:"principal",nombre:"Mensaje principal",contenido:DEFAULT_TPL}];renderPlantillas();toast("Plantilla principal restaurada")};

initComercios();initHistorial();
onAuth(async u=>{$("#login").hidden=!!u;$("#app").hidden=!u;if(!u)return;
  $("#user").textContent=u.email;show(localStorage.getItem("view")||"dashboard");loading(true);
  try{state.cfg=await getCfg();$("#cfg-video").value=state.cfg.videoUrl||"";renderPlantillas();await Promise.all([loadComercios(),loadHistorial()])}
  catch(e){toast("Error al cargar datos: "+e.message+" (¿reglas de Firestore?)","err")}loading(false)});
