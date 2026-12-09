// Comercios: alta/edición, base filtrable, clientes y generador de mensajes.
import {$,esc,toast,loading,fillSelect,persist,restore,pager,debounce,openModal,closeModal,normWa,waUrl,armarMensaje,getPlantillas,downloadCsv,hoy} from "./utils.js";
import {list,add,upd,del} from "./firebase.js";
import {cargarProvincias,cargarLocalidades} from "./ubicaciones.js";
import {registrarContacto,confirmarEnvio} from "./historial.js";

export let comercios=[]; let page=1,clientPage=1,editId=null,restored=false,clientsRestored=false;
const SIZE=10;
const PLANES={un_pago:1,"2_cuotas":2,"3_cuotas":3};
const PLAN_LABELS={un_pago:"Un solo pago","2_cuotas":"Plan de 2 cuotas","3_cuotas":"Plan de 3 cuotas"};
const CATEGORY_LABELS={mantenimiento_mensual:"Mantenimiento mensual",cambio_unico:"Cambio único"};
const link=(v,base)=>!v?"—":`<a href="${/^https?:/i.test(v)?esc(v):base+esc(v.replace(/^@/,""))}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${esc(v)}</a>`;

const isoToday=()=>hoy().fecha;
function addDays(date,days){if(!date)return"";const d=new Date(`${date}T12:00:00`);d.setDate(d.getDate()+days);return d.toLocaleDateString("sv-SE")}
function dateLabel(date){return date?new Date(`${date}T12:00:00`).toLocaleDateString("es-AR"):"—"}
function planTotal(c){return Number(c.cuotasTotales)||PLANES[c.planPago]||1}
function paidCount(c){return Math.min(Math.max(Number(c.cuotasPagadas)||0,0),planTotal(c))}
function nextDate(c){return c.proximoPago||((paidCount(c)<planTotal(c)&&c.fechaPago)?addDays(c.fechaPago,30):"")}
function paymentStatus(c){if(paidCount(c)>=planTotal(c))return"completo";const next=nextDate(c);return !next||next<=isoToday()?"pendiente":"proximo"}
function paymentStatusLabel(c){return {completo:"Plan completo",pendiente:"Pago pendiente",proximo:"Próximo vencimiento"}[paymentStatus(c)]}
function reminderHtml(c){const status=paymentStatus(c),next=nextDate(c);if(status==="completo")return '<span class="payment-complete">Completo</span>';if(status==="pendiente")return `<span class="reminder due">Vencido${next?` · ${dateLabel(next)}`:""}</span>`;return `<span class="reminder">${dateLabel(next)}</span><small>En ${Math.max(0,Math.ceil((new Date(`${next}T12:00:00`)-new Date())/86400000))} días</small>`}

export async function loadComercios(){comercios=await list("comercios");renderBase();renderClientes();document.dispatchEvent(new Event("datos"))}

/* ---------- Formulario ---------- */
function syncClientForm(){
  const active=$("#f-cliente").checked,data=$("#f-client-data");data.hidden=!active;if(!active)return;
  const total=PLANES[$("#f-plan").value]||1,paid=Math.min(Math.max(Number($("#f-cuotas-pagadas").value)||1,1),total),date=$("#f-fecha-pago").value;
  $("#f-cuotas-pagadas").max=total;$("#f-cuotas-pagadas").value=paid;
  const next=paid<total&&date?addDays(date,30):"";$("#f-proximo-pago").value=next;
  $("#f-payment-help").textContent=paid>=total?"Este plan está completo. Si se acuerda un nuevo pago, podés cambiar el plan antes de guardar.":`Faltan ${total-paid} cuota${total-paid===1?"":"s"}. El próximo recordatorio queda para ${next?dateLabel(next):"30 días después del último pago"}.`;
}
function limpiar(){$("#f-com").reset();editId=null;$("#f-title").textContent="Nuevo comercio";$("#f-ciudad").disabled=true;$("#f-ciudad").innerHTML='<option value="">Elegí una provincia</option>';$("#f-client-data").hidden=true;$("#f-cuotas-pagadas").value=1}
async function guardar(e){e.preventDefault();const v=k=>$("#"+k).value.trim();
  const esCliente=$("#f-cliente").checked,plan=$("#f-plan").value,total=PLANES[plan]||1,fechaPago=v("f-fecha-pago");
  const d={provincia:v("f-prov"),ciudad:v("f-ciudad"),rubro:v("f-rubro").replace(/^./,m=>m.toUpperCase()),nombre:v("f-nombre"),instagram:v("f-ig"),facebook:v("f-fb"),whatsapp:v("f-wa"),esCliente};
  if(esCliente)Object.assign(d,{categoriaCliente:v("f-categoria"),planPago:plan,cuotasTotales:total,cuotasPagadas:Math.min(Math.max(Number(v("f-cuotas-pagadas"))||1,1),total),fechaPago,proximoPago:""});
  if(esCliente)d.proximoPago=d.cuotasPagadas<total&&fechaPago?addDays(fechaPago,30):"";
  if(!d.nombre||!d.provincia||!d.ciudad||!d.rubro)return toast("Completá nombre, provincia, ciudad y rubro.","err");
  if(esCliente&&!fechaPago)return toast("Indicá la fecha del último pago del cliente.","err");
  if(d.whatsapp){d.whatsapp=normWa(d.whatsapp);if(!d.whatsapp)return toast("WhatsApp inválido. Usá código de área + número (10 dígitos).","err")}
  const dup=comercios.find(c=>c.id!==editId&&((d.whatsapp&&c.whatsapp===d.whatsapp)||(c.nombre.toLowerCase()===d.nombre.toLowerCase()&&c.ciudad===d.ciudad)));
  if(dup)return toast(`Posible duplicado: "${dup.nombre}" (${dup.ciudad}).`,"err");
  loading(true);try{if(editId){await upd("comercios",editId,d);Object.assign(comercios.find(c=>c.id===editId),d);toast("Comercio actualizado")}
    else{const creado=Date.now(),id=await add("comercios",{...d,creado});comercios.push({id,...d,creado});toast(esCliente?"Cliente adherido":"Comercio guardado")}
    limpiar();renderBase();renderClientes();document.dispatchEvent(new Event("datos"))}catch(err){toast("No se pudo guardar: "+err.message,"err")}loading(false)}
async function editar(c){closeModal();document.querySelector('[data-view="cargar"]').click();editId=c.id;$("#f-title").textContent="Editar comercio";
  for(const[k,f]of Object.entries({rubro:"f-rubro",nombre:"f-nombre",instagram:"f-ig",facebook:"f-fb",whatsapp:"f-wa"}))$("#"+f).value=c[k]||"";
  $("#f-cliente").checked=!!c.esCliente;$("#f-categoria").value=c.categoriaCliente||"mantenimiento_mensual";$("#f-plan").value=c.planPago||"un_pago";$("#f-fecha-pago").value=c.fechaPago||"";$("#f-cuotas-pagadas").value=c.cuotasPagadas||1;syncClientForm();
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
  $("#c-body").innerHTML=r.slice((page-1)*SIZE,page*SIZE).map(c=>`<tr data-id="${c.id}"><td><b>${esc(c.nombre)}</b>${c.esCliente?'<small class="client-badge">CLIENTE</small>':""}</td><td>${esc(c.rubro)}</td><td>${esc(c.provincia)}</td><td>${esc(c.ciudad)}</td><td>${link(c.instagram,"https://instagram.com/")}</td><td>${link(c.facebook,"https://facebook.com/")}</td><td>${esc(c.whatsapp||"—")}</td>
   <td class="acts"><button data-a="edit" title="Editar">✎</button><button data-a="del" title="Eliminar">🗑</button></td></tr>`).join("")||'<tr><td colspan="8" class="muted">No hay comercios con esos filtros. Cargá uno desde “Cargar comercios”.</td></tr>';
  pager($("#c-pager"),r.length,page,SIZE,p=>{page=p;renderBase()})}

function exportCsv(){const rows=[...comercios].sort((a,b)=>a.nombre.localeCompare(b.nombre,"es")).map(c=>[c.id,c.nombre,c.rubro,c.provincia,c.ciudad,c.instagram,c.facebook,c.whatsapp,c.esCliente?"Sí":"No",CATEGORY_LABELS[c.categoriaCliente]||"",PLAN_LABELS[c.planPago]||"",c.cuotasPagadas||"",c.fechaPago||"",c.proximoPago||"",c.creado]);downloadCsv(`comercios_tecnova_${isoToday()}.csv`,["ID","Comercio","Rubro","Provincia","Ciudad","Instagram","Facebook","WhatsApp","Cliente","Categoría","Plan","Cuotas abonadas","Último pago","Próximo vencimiento","Creado"],rows);toast(`${rows.length} comercios exportados`)}

/* ---------- Clientes ---------- */
function clientesFiltrados(){const v=k=>$("#"+k).value,q=v("cl-q").toLowerCase();let r=comercios.filter(c=>c.esCliente&&(!q||[c.nombre,c.rubro,c.ciudad,c.provincia].some(x=>String(x||"").toLowerCase().includes(q)))&&(!v("cl-categoria")||c.categoriaCliente===v("cl-categoria"))&&(!v("cl-plan")||c.planPago===v("cl-plan"))&&(!v("cl-pago")||paymentStatus(c)===v("cl-pago"))&&(!v("cl-prov")||c.provincia===v("cl-prov"))&&(!v("cl-ciudad")||c.ciudad===v("cl-ciudad")));r.sort(v("cl-sort")==="vencimiento"?(a,b)=>(nextDate(a)||"9999").localeCompare(nextDate(b)||"9999"):v("cl-sort")==="reciente"?(a,b)=>(b.fechaPago||"").localeCompare(a.fechaPago||""):((a,b)=>a.nombre.localeCompare(b.nombre,"es")));return r}
export function renderClientes(){if(!$("#cl-body"))return;const clients=comercios.filter(c=>c.esCliente);fillSelect($("#cl-prov"),clients.map(c=>c.provincia),"Provincia");fillSelect($("#cl-ciudad"),clients.map(c=>c.ciudad),"Ciudad");
  $("#cl-total").textContent=clients.length;$("#cl-monthly").textContent=clients.filter(c=>c.categoriaCliente==="mantenimiento_mensual").length;$("#cl-due").textContent=clients.filter(c=>paymentStatus(c)==="pendiente").length;$("#cl-complete").textContent=clients.filter(c=>paymentStatus(c)==="completo").length;
  if(!clientsRestored&&clients.length){restore("clientes",$("#cl-filters"));clientsRestored=true}const r=clientesFiltrados(),n=Math.max(1,Math.ceil(r.length/SIZE));if(clientPage>n)clientPage=n;
  $("#cl-body").innerHTML=r.slice((clientPage-1)*SIZE,clientPage*SIZE).map(c=>{const total=planTotal(c),paid=paidCount(c),remaining=total-paid;return `<tr data-id="${c.id}"><td><b>${esc(c.nombre)}</b><small class="muted">${esc(c.rubro)} · ${esc(c.ciudad)}</small></td><td>${esc(CATEGORY_LABELS[c.categoriaCliente]||"Sin categoría")}</td><td>${esc(PLAN_LABELS[c.planPago]||"Un solo pago")}<small class="muted">${paid}/${total} cuotas</small></td><td><span class="st ${paymentStatus(c)}">${paymentStatusLabel(c)}</span></td><td>${dateLabel(c.fechaPago)}</td><td class="reminder-cell">${reminderHtml(c)}</td><td class="acts"><button data-a="edit">EDITAR</button>${remaining?'<button data-a="pay">REGISTRAR CUOTA</button>':""}</td></tr>`}).join("")||'<tr><td colspan="7" class="muted">Todavía no hay clientes adheridos. Usá “Adherir comercio” para seleccionar uno de la base.</td></tr>';
  pager($("#cl-pager"),r.length,clientPage,SIZE,p=>{clientPage=p;renderClientes()})}
function exportClientes(){const rows=clientesFiltrados().map(c=>[c.nombre,c.rubro,c.provincia,c.ciudad,c.whatsapp,CATEGORY_LABELS[c.categoriaCliente]||"",PLAN_LABELS[c.planPago]||"",`${paidCount(c)}/${planTotal(c)}`,paymentStatusLabel(c),c.fechaPago||"",nextDate(c)||""]);downloadCsv(`clientes_tecnova_${isoToday()}.csv`,["Comercio","Rubro","Provincia","Ciudad","WhatsApp","Categoría","Plan","Cuotas","Estado de pago","Último pago","Próximo vencimiento"],rows);toast(`${rows.length} clientes exportados`)}
function abrirAdherir(){const disponibles=comercios.filter(c=>!c.esCliente);if(!disponibles.length)return toast("Todos los comercios ya están adheridos como clientes.");openModal(`<h2>Adherir comercio como cliente</h2><p class="muted">Seleccioná un comercio de la base. Después vas a completar su categoría y plan de pago.</p><label>Comercio<select id="m-client-select">${disponibles.map(c=>`<option value="${esc(c.id)}">${esc(c.nombre)} · ${esc(c.ciudad)}</option>`).join("")}</select></label><div class="row modal-actions"><button class="btn" id="m-client-next">CONTINUAR</button></div>`);$("#m-client-next").onclick=()=>{const c=comercios.find(x=>x.id===$("#m-client-select").value);if(c)editar(c)}}
async function registrarCuota(c){const total=planTotal(c),paid=paidCount(c);if(paid>=total)return toast("Este plan ya está completo.");if(!confirm(`¿Registrar la cuota ${paid+1} de ${total} para ${c.nombre}?`))return;const fecha=isoToday(),nuevoPago=paid+1,d={cuotasPagadas:nuevoPago,fechaPago:fecha,proximoPago:nuevoPago<total?addDays(fecha,30):""};loading(true);try{await upd("comercios",c.id,d);Object.assign(c,d);renderClientes();renderBase();toast(nuevoPago<total?`Cuota registrada. Próximo recordatorio: ${dateLabel(d.proximoPago)}.`:"Plan de pago completado.")}catch(err){toast("No se pudo registrar la cuota: "+err.message,"err")}finally{loading(false)}}

/* ---------- Ficha + mensaje ---------- */
function ficha(c){const plantillas=getPlantillas();openModal(`<h2>${esc(c.nombre)}</h2><dl><dt>Rubro</dt><dd>${esc(c.rubro)}</dd><dt>Ubicación</dt><dd>${esc(c.ciudad)}, ${esc(c.provincia)}</dd><dt>Instagram</dt><dd>${link(c.instagram,"https://instagram.com/")}</dd><dt>Facebook</dt><dd>${link(c.facebook,"https://facebook.com/")}</dd><dt>WhatsApp</dt><dd>${esc(c.whatsapp||"Sin número")}</dd>${c.esCliente?`<dt>Cliente</dt><dd>${esc(CATEGORY_LABELS[c.categoriaCliente]||"Sin categoría")} · ${esc(PLAN_LABELS[c.planPago]||"Un solo pago")} · ${paidCount(c)}/${planTotal(c)} cuotas</dd><dt>Pago</dt><dd>${paymentStatusLabel(c)}${nextDate(c)?` · próximo ${dateLabel(nextDate(c))}`:""}</dd>`:""}</dl>
  <div class="row"><button class="sm" id="m-edit-c">✎ Editar comercio</button><button class="sm" id="m-client-c">${c.esCliente?"✎ Editar datos de cliente":"＋ Adherir como cliente"}</button><button class="sm" id="m-del-c">🗑 Eliminar</button></div>
  <div class="msg"><h3>MENSAJE COMERCIAL PARA WHATSAPP</h3><label class="message-picker">Elegí una plantilla<select id="m-template">${plantillas.map(p=>`<option value="${esc(p.id)}">${esc(p.nombre)}</option>`).join("")}</select></label><textarea id="m-msg" rows="12" readonly></textarea>
  <div class="row"><button class="btn ghost" id="m-copy">COPIAR MENSAJE</button><button class="btn ghost" id="m-edit">EDITAR MENSAJE</button><button class="btn" id="m-send">ENVIAR POR WHATSAPP</button></div><div id="m-conf"></div></div>`);
  const ta=$("#m-msg"),picker=$("#m-template"),setMessage=()=>{const p=plantillas.find(x=>x.id===picker.value)||plantillas[0];ta.value=armarMensaje(c,p.contenido);ta.readOnly=true};setMessage();picker.onchange=setMessage;
  $("#m-edit-c").onclick=()=>editar(c);$("#m-client-c").onclick=()=>editar(c);$("#m-del-c").onclick=()=>borrar(c);$("#m-edit").onclick=()=>{ta.readOnly=false;ta.focus();toast("Ya podés editar el mensaje")};
  $("#m-copy").onclick=()=>navigator.clipboard.writeText(ta.value).then(()=>toast("Mensaje copiado"),()=>{ta.select();document.execCommand("copy");toast("Mensaje copiado")});
  $("#m-send").onclick=async()=>{if(!c.whatsapp)return toast("Este comercio no tiene WhatsApp cargado.","err");window.open(waUrl(c.whatsapp,ta.value),"_blank");try{const rid=await registrarContacto(c,ta.value,"inicial");$("#m-conf").innerHTML='<div class="confirm">Contacto registrado como pendiente. ¿Ya lo enviaste en WhatsApp? <button class="btn" id="m-ok">Confirmar envío</button></div>';$("#m-ok").onclick=async()=>{await confirmarEnvio(rid);$("#m-conf").innerHTML="";toast("Envío confirmado")}}catch(err){toast("No se pudo registrar: "+err.message,"err")}}}
async function borrar(c){if(!confirm(`¿Eliminar "${c.nombre}"? El historial de contactos se conserva.`))return;loading(true);try{await del("comercios",c.id);comercios=comercios.filter(x=>x.id!==c.id);closeModal();renderBase();renderClientes();document.dispatchEvent(new Event("datos"));toast("Comercio eliminado")}catch(err){toast(err.message,"err")}loading(false)}

export async function initComercios(){
  $("#f-com").onsubmit=guardar;$("#f-clear").onclick=limpiar;$("#c-csv").onclick=exportCsv;$("#cl-csv").onclick=exportClientes;$("#cl-add").onclick=abrirAdherir;
  $("#f-prov").onchange=()=>cargarLocalidades($("#f-prov"),$("#f-ciudad")).catch(e=>toast("No se pudieron cargar las localidades: "+e.message,"err"));$("#f-cliente").onchange=syncClientForm;["f-plan","f-fecha-pago","f-cuotas-pagadas"].forEach(id=>$("#"+id).oninput=syncClientForm);
  persist("base",$("#c-filters"),debounce(()=>{page=1;renderBase()}));persist("clientes",$("#cl-filters"),debounce(()=>{clientPage=1;renderClientes()}));
  $("#c-body").onclick=e=>{const tr=e.target.closest("tr[data-id]");if(!tr)return;const c=comercios.find(x=>x.id===tr.dataset.id),a=e.target.closest("button")?.dataset.a;if(a==="edit")editar(c);else if(a==="del")borrar(c);else ficha(c)};
  $("#cl-body").onclick=e=>{const b=e.target.closest("button[data-a]"),tr=e.target.closest("tr[data-id]");if(!tr)return;const c=comercios.find(x=>x.id===tr.dataset.id);if(b?.dataset.a==="edit")editar(c);else if(b?.dataset.a==="pay")registrarCuota(c);else ficha(c)};
  try{await cargarProvincias($("#f-prov"))}catch(e){toast("No se pudo conectar con GeoRef: "+e.message,"err")}}
