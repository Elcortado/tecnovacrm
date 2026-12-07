// Punto de entrada: autenticación, navegación, menú lateral y configuración.
import {login,logout,onAuth,getCfg,setCfg,configurado} from "./firebase.js";
import {$,$$,toast,loading,state,DEFAULT_TPL} from "./utils.js";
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

$("#cfg-form").onsubmit=async e=>{e.preventDefault();loading(true);
  try{state.cfg={videoUrl:$("#cfg-video").value.trim(),plantilla:$("#cfg-tpl").value};await setCfg(state.cfg);toast("Configuración guardada")}catch(err){toast(err.message,"err")}loading(false)};
$("#cfg-reset").onclick=()=>{$("#cfg-tpl").value=DEFAULT_TPL};

initComercios();initHistorial();
onAuth(async u=>{$("#login").hidden=!!u;$("#app").hidden=!u;if(!u)return;
  $("#user").textContent=u.email;show(localStorage.getItem("view")||"dashboard");loading(true);
  try{state.cfg=await getCfg();$("#cfg-video").value=state.cfg.videoUrl||"";$("#cfg-tpl").value=state.cfg.plantilla||DEFAULT_TPL;await Promise.all([loadComercios(),loadHistorial()])}
  catch(e){toast("Error al cargar datos: "+e.message+" (¿reglas de Firestore?)","err")}loading(false)});
