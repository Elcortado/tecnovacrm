// Comercios: alta/edición, base filtrable, ficha y generador de mensaje de WhatsApp.
import {$,esc,toast,loading,fillSelect,persist,restore,pager,debounce,openModal,closeModal,normWa,waUrl,armarMensaje,getPlantillas,downloadCsv} from "./utils.js";
import {list,add,upd,del} from "./firebase.js";
import {cargarProvincias,cargarLocalidades} from "./ubicaciones.js";
import {registrarContacto,confirmarEnvio} from "./historial.js";
export let comercios=[]; let page=1,editId=null,restored=false; const SIZE=10;
const link=(v,base)=>!v?"—":`<a href="${/^https?:/i.test(v)?esc(v):base+esc(v.replace(/^@/,""))}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${esc(v)}</a>`;

export async function loadComercios(){comercios=await list("comercios");renderBase();document.dispatchEvent(new Event("datos"))}

/* ---------- Formulario ---------- */
function limpiar(){$("#f-com").reset();editId=null;$("#f-title").textContent="Nuevo comercio";$("#f-ciudad").disabled=true;$("#f-ciudad").innerHTML='<option value="">Elegí una provincia</option>'}
async function guardar(e){e.preventDefault();const v=k=>$("#"+k).value.trim();
  const d={provincia:v("f-prov"),ciudad:v("f-ciudad"),rubro:v("f-rubro").replace(/^./,m=>m.toUpperCase()),nombre:v("f-nombre"),instagram:v("f-ig"),facebook:v("f-fb"),whatsapp:v("f-wa")};
  if(!d.nombre||!d.provincia||!d.ciudad||!d.rubro)return toast("Completá nombre, provincia, ciudad y rubro.","err");
  if(d.whatsapp){d.whatsapp=normWa(d.whatsapp);if(!d.whatsapp)return toast("WhatsApp inválido. Usá código de área + número (10 dígitos).","err")}
  const dup=comercios.find(c=>c.id!==editId&&((d.whatsapp&&c.whatsapp===d.whatsapp)||(c.nombre.toLowerCase()===d.nombre.toLowerCase()&&c.ciudad===d.ciudad)));
  if(dup)return toast(`Posible duplicado: "${dup.nombre}" (${dup.ciudad}).`,"err");
  loading(true);try{if(editId){await upd("comercios",editId,d);Object.assign(comercios.find(c=>c.id===editId),d);toast("Comercio actualizado")}
    else{const creado=Date.now(),id=await add("comercios",{...d,creado});comercios.push({id,...d,creado});toast("Comercio guardado")}
    limpiar();renderBase();document.dispatchEvent(new Event("datos"))}catch(err){toast("No se pudo guardar: "+err.message,"err")}loading(false)}
async function editar(c){closeModal();document.querySelector('[data-view="cargar"]').click();editId=c.id;$("#f-title").textContent="Editar comercio";
  for(const[k,f]of Object.entries({rubro:"f-rubro",nombre:"f-nombre",instagram:"f-ig",facebook:"f-fb",whatsapp:"f-wa"}))$("#"+f).value=c[k]||"";
  $("#f-prov").value=c.provincia;await cargarLocalidades($("#f-prov"),$("#f-ciudad"));$("#f-ciudad").value=c.ciudad}

/* ---------- Base ---------- */
function filtrados(){const v=k=>$("#"+k).value,q=v("c-q").toLowerCase();
  const r=comercios.filter(c=>(!v("c-prov")||c.provincia===v("c-prov"))&&(!v("c-ciudad")||c.ciudad===v("c-ciudad"))&&(!v("c-rubro")||c.rubro===v("c-rubro"))&&(!q||c.nombre.toLowerCase().includes(q)));
  r.sort(v("c-sort")==="rec"?(a,b)=>b.creado-a.creado:(a,b)=>a.nombre.localeCompare(b.nombre,"es"));return r}
export function renderBase(){
  fillSelect($("#c-prov"),comercios.map(c=>c.provincia),"Provincia");fillSelect($("#c-ciudad"),comercios.map(c=>c.ciudad),"Ciudad");fillSelect($("#c-rubro"),comercios.map(c=>c.rubro),"Rubro");
  $("#rubros").innerHTML=[...new Set(comercios.map(c=>c.rubro))].map(r=>`<option value="${esc(r)}">`).join("");
  if(!restored&&comercios.length){restore("base",$("#c-filters"));restored=true}
  const r=filtrados(),n=Math.max(1,Math.ceil(r.length/SIZE));if(page>n)page=n;
  $("#c-body").innerHTML=r.slice((page-1)*SIZE,page*SIZE).map(c=>`<tr data-id="${c.id}"><td><b>${esc(c.nombre)}</b></td><td>${esc(c.rubro)}</td><td>${esc(c.provincia)}</td><td>${esc(c.ciudad)}</td><td>${link(c.instagram,"https://instagram.com/")}</td><td>${link(c.facebook,"https://facebook.com/")}</td><td>${esc(c.whatsapp||"—")}</td>
   <td class="acts"><button data-a="edit" title="Editar">✎</button><button data-a="del" title="Eliminar">🗑</button></td></tr>`).join("")||'<tr><td colspan="8" class="muted">No hay comercios con esos filtros. Cargá uno desde “Cargar comercios”.</td></tr>';
  pager($("#c-pager"),r.length,page,SIZE,p=>{page=p;renderBase()})}

function exportCsv(){
  const rows=[...comercios].sort((a,b)=>a.nombre.localeCompare(b.nombre,"es")).map(c=>[
    c.id,c.nombre,c.rubro,c.provincia,c.ciudad,c.instagram,c.facebook,c.whatsapp,c.creado
  ]);
  downloadCsv(`comercios_tecnova_${new Date().toLocaleDateString("sv-SE")}.csv`,["ID","Comercio","Rubro","Provincia","Ciudad","Instagram","Facebook","WhatsApp","Creado"],rows);
  toast(`${rows.length} comercios exportados`);
}

/* ---------- Ficha + mensaje ---------- */
function ficha(c){const plantillas=getPlantillas();openModal(`<h2>${esc(c.nombre)}</h2><dl><dt>Rubro</dt><dd>${esc(c.rubro)}</dd><dt>Ubicación</dt><dd>${esc(c.ciudad)}, ${esc(c.provincia)}</dd><dt>Instagram</dt><dd>${link(c.instagram,"https://instagram.com/")}</dd><dt>Facebook</dt><dd>${link(c.facebook,"https://facebook.com/")}</dd><dt>WhatsApp</dt><dd>${esc(c.whatsapp||"Sin número")}</dd></dl>
  <div class="row"><button class="sm" id="m-edit-c">✎ Editar comercio</button><button class="sm" id="m-del-c">🗑 Eliminar</button></div>
  <div class="msg"><h3>MENSAJE COMERCIAL PARA WHATSAPP</h3><label class="message-picker">Elegí una plantilla<select id="m-template">${plantillas.map(p=>`<option value="${esc(p.id)}">${esc(p.nombre)}</option>`).join("")}</select></label><textarea id="m-msg" rows="12" readonly></textarea>
  <div class="row"><button class="btn ghost" id="m-copy">COPIAR MENSAJE</button><button class="btn ghost" id="m-edit">EDITAR MENSAJE</button><button class="btn" id="m-send">ENVIAR POR WHATSAPP</button></div><div id="m-conf"></div></div>`);
  const ta=$("#m-msg"),picker=$("#m-template"),setMessage=()=>{const p=plantillas.find(x=>x.id===picker.value)||plantillas[0];ta.value=armarMensaje(c,p.contenido);ta.readOnly=true};setMessage();picker.onchange=setMessage;
  $("#m-edit-c").onclick=()=>editar(c);$("#m-del-c").onclick=()=>borrar(c);
  $("#m-edit").onclick=()=>{ta.readOnly=false;ta.focus();toast("Ya podés editar el mensaje")};
  $("#m-copy").onclick=()=>navigator.clipboard.writeText(ta.value).then(()=>toast("Mensaje copiado"),()=>{ta.select();document.execCommand("copy");toast("Mensaje copiado")});
  $("#m-send").onclick=async()=>{if(!c.whatsapp)return toast("Este comercio no tiene WhatsApp cargado.","err");
    window.open(waUrl(c.whatsapp,ta.value),"_blank"); // abre WhatsApp con el mensaje listo; el envío lo confirma la persona
    try{const rid=await registrarContacto(c,ta.value,"inicial");
      $("#m-conf").innerHTML='<div class="confirm">Contacto registrado como pendiente. ¿Ya lo enviaste en WhatsApp? <button class="btn" id="m-ok">Confirmar envío</button></div>';
      $("#m-ok").onclick=async()=>{await confirmarEnvio(rid);$("#m-conf").innerHTML="";toast("Envío confirmado")}}catch(err){toast("No se pudo registrar: "+err.message,"err")}}}
async function borrar(c){if(!confirm(`¿Eliminar "${c.nombre}"? El historial de contactos se conserva.`))return;
  loading(true);try{await del("comercios",c.id);comercios=comercios.filter(x=>x.id!==c.id);closeModal();renderBase();document.dispatchEvent(new Event("datos"));toast("Comercio eliminado")}catch(err){toast(err.message,"err")}loading(false)}

export async function initComercios(){
  $("#f-com").onsubmit=guardar;$("#f-clear").onclick=limpiar;
  $("#c-csv").onclick=exportCsv;
  $("#f-prov").onchange=()=>cargarLocalidades($("#f-prov"),$("#f-ciudad")).catch(e=>toast("No se pudieron cargar las localidades: "+e.message,"err"));
  persist("base",$("#c-filters"),debounce(()=>{page=1;renderBase()}));
  $("#c-body").onclick=e=>{const tr=e.target.closest("tr[data-id]");if(!tr)return;const c=comercios.find(x=>x.id===tr.dataset.id),a=e.target.closest("button")?.dataset.a;
    if(a==="edit")editar(c);else if(a==="del")borrar(c);else ficha(c)};
  try{await cargarProvincias($("#f-prov"))}catch(e){toast("No se pudo conectar con GeoRef: "+e.message,"err")}}
