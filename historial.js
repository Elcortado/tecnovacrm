// Mensajes enviados: registro, estados, filtros, recordatorio de 48 hs y recontacto.
import {$,$$,esc,toast,loading,fillSelect,persist,restore,pager,debounce,EST,RESP,openModal,hoy,waUrl} from "./utils.js";
import {list,add,upd,del} from "./firebase.js";

export let historial=[]; let page=1,restored=false; const SIZE=10,DOS_DIAS=48*60*60*1000;

function recordatorioAt(h){return Number(h.recordatorioAt)||(h.tipo==="inicial"?Number(h.ts||0)+DOS_DIAS:0)}
function esRecontactable(h){return h.tipo==="inicial"&&h.estado==="enviado"&&recordatorioAt(h)>0&&Date.now()>=recordatorioAt(h)}
function recordatorio(h){
  if(h.tipo!=="inicial"||h.estado!=="enviado")return {tipo:"sin",html:'<span class="muted">—</span>'};
  const at=recordatorioAt(h);if(!at)return {tipo:"sin",html:'<span class="muted">—</span>'};
  if(Date.now()>=at)return {tipo:"disponible",html:'<span class="reminder due">Disponible ahora</span>'};
  const horas=Math.ceil((at-Date.now())/(60*60*1000));
  return {tipo:"pendiente",html:`<span class="reminder">En ${horas} hs</span><small>${new Date(at).toLocaleString("es-AR",{dateStyle:"short",timeStyle:"short"})}</small>`};
}

export async function loadHistorial(){historial=await list("historial_contactos");render();document.dispatchEvent(new Event("datos"))}

// Crea un registro nuevo. Los recontactos nunca pisan el mensaje anterior.
export async function registrarContacto(c,mensaje,tipo="inicial"){
  const r={comercioId:c.id,nombre:c.nombre,whatsapp:c.whatsapp,rubro:c.rubro,provincia:c.provincia,ciudad:c.ciudad,...hoy(),mensaje,estado:"pendiente",tipo,ts:Date.now(),actualizado:Date.now()};
  const id=await add("historial_contactos",r);historial.push({id,...r});render();document.dispatchEvent(new Event("datos"));return id
}

export async function confirmarEnvio(id){
  const h=historial.find(x=>x.id===id);if(!h)return;
  const p={estado:h.tipo==="recontacto"?"recontacto":"enviado",actualizado:Date.now()};
  if(h.tipo!=="recontacto")p.recordatorioAt=Date.now()+DOS_DIAS;
  await upd("historial_contactos",id,p);Object.assign(h,p);render();document.dispatchEvent(new Event("datos"))
}

async function clasificarRespuesta(id,respuesta){const h=historial.find(x=>x.id===id);if(!h)return;
  const base=h.prev||(h.estado==="respondio"?(h.tipo==="recontacto"?"recontacto":"enviado"):h.estado);
  const p=respuesta?{estado:"respondio",prev:base,respuesta,fechaRespuesta:hoy().fecha,actualizado:Date.now()}:{estado:base,respuesta:null,actualizado:Date.now()};
  await upd("historial_contactos",id,p);Object.assign(h,p);render();document.dispatchEvent(new Event("datos"))
}

export function reenviar(h){window.open(waUrl(h.whatsapp,h.mensaje),"_blank");
  return registrarContacto({id:h.comercioId,nombre:h.nombre,whatsapp:h.whatsapp,rubro:h.rubro,provincia:h.provincia,ciudad:h.ciudad},h.mensaje,"recontacto")
}

function filtrados(){const v=k=>$("#"+k).value,q=v("h-q").toLowerCase(),wa=v("h-wa").replace(/\D/g,"");
  let r=historial.filter(h=>(!q||h.nombre.toLowerCase().includes(q))&&(!wa||h.whatsapp.includes(wa))&&(!v("h-fecha")||h.fecha===v("h-fecha"))
   &&(!v("h-desde")||h.fecha>=v("h-desde"))&&(!v("h-hasta")||h.fecha<=v("h-hasta"))&&(!v("h-mes")||h.fecha.slice(5,7)===v("h-mes"))&&(!v("h-anio")||h.fecha.slice(0,4)===v("h-anio"))
   &&(!v("h-rubro")||h.rubro===v("h-rubro"))&&(!v("h-prov")||h.provincia===v("h-prov"))&&(!v("h-ciudad")||h.ciudad===v("h-ciudad"))&&(!v("h-estado")||h.estado===v("h-estado"))&&(!v("h-respuesta")||h.respuesta===v("h-respuesta")));
  const rf=v("h-recordatorio");if(rf)r=r.filter(h=>recordatorio(h).tipo===rf);
  const s=v("h-sort");r.sort(s==="nom"?(a,b)=>a.nombre.localeCompare(b.nombre,"es"):s==="fa"?(a,b)=>a.ts-b.ts:(a,b)=>b.ts-a.ts);return r
}

export function render(){
  fillSelect($("#h-anio"),historial.map(h=>h.fecha.slice(0,4)),"Año");fillSelect($("#h-rubro"),historial.map(h=>h.rubro),"Rubro");
  fillSelect($("#h-prov"),historial.map(h=>h.provincia),"Provincia");fillSelect($("#h-ciudad"),historial.map(h=>h.ciudad),"Ciudad");
  if(!restored&&historial.length){restore("hist",$("#h-filters"));restored=true}
  const r=filtrados(),n=Math.max(1,Math.ceil(r.length/SIZE));if(page>n)page=n;
  $("#h-body").innerHTML=r.slice((page-1)*SIZE,page*SIZE).map(h=>{const rem=recordatorio(h),wait=!esRecontactable(h)&&rem.tipo==="pendiente",respuesta=`<select class="response-select" data-a="respuesta" aria-label="Resultado de respuesta"><option value="">Sin clasificar</option>${Object.entries(RESP).map(([k,v])=>`<option value="${k}" ${h.respuesta===k?"selected":""}>${v}</option>`).join("")}</select>`;
    return `<tr data-id="${h.id}"><td>${esc(h.nombre)}${h.tipo==="recontacto"?' <small>(recontacto)</small>':""}</td><td>${esc(h.whatsapp)}</td><td>${esc(h.rubro)}</td><td>${esc(h.provincia)}</td><td>${esc(h.ciudad)}</td><td>${h.fecha} ${h.hora}</td>
   <td><span class="st ${h.estado}">${EST[h.estado]}</span></td><td>${respuesta}</td><td class="reminder-cell">${rem.html}</td><td class="acts"><button data-a="ver">VER</button>${esRecontactable(h)?'<button data-a="re">ENVIAR RECONTACTO</button>':wait?`<button data-a="re" disabled title="Disponible cuando se cumplan 48 horas">RECONTACTO EN ${Math.ceil((recordatorioAt(h)-Date.now())/(60*60*1000))} HS</button>`:""}${h.estado==="pendiente"?'<button data-a="ok">Confirmar envío</button>':""}<button data-a="del" class="danger-action">ELIMINAR</button></td></tr>`}).join("")||'<tr><td colspan="10" class="muted">Todavía no hay contactos registrados.</td></tr>';
  pager($("#h-pager"),r.length,page,SIZE,p=>{page=p;render()})
}

function exportCsv(){const q=s=>`"${String(s??"").replace(/"/g,'""')}"`;
  const rows=[["Comercio","WhatsApp","Rubro","Provincia","Ciudad","Fecha","Hora","Estado","Respuesta","Recordatorio","Mensaje"],...filtrados().map(h=>{const rem=recordatorio(h);return [h.nombre,h.whatsapp,h.rubro,h.provincia,h.ciudad,h.fecha,h.hora,EST[h.estado],RESP[h.respuesta]||"Sin clasificar",rem.tipo==="disponible"?"Disponible ahora":rem.tipo==="pendiente"?new Date(recordatorioAt(h)).toLocaleString("es-AR"):"—",h.mensaje]})];
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\ufeff"+rows.map(r=>r.map(q).join(";")).join("\n")],{type:"text/csv;charset=utf-8"}));a.download=`historial_tecnova_${hoy().fecha}.csv`;a.click()
}

export function initHistorial(){
  persist("hist",$("#h-filters"),debounce(()=>{page=1;render()}));$("#h-csv").onclick=exportCsv;
  const act=async(e,id,a)=>{const h=historial.find(x=>x.id===id);if(!h)return;if(a==="del"&&!confirm(`¿Eliminar el mensaje de ${h.nombre}? Esta acción no se puede deshacer.`))return;loading(true);
    try{if(a==="ver")openModal(`<h2>${esc(h.nombre)}</h2><dl><dt>Estado</dt><dd>${EST[h.estado]}</dd><dt>Respuesta</dt><dd>${RESP[h.respuesta]||"Sin clasificar"}</dd><dt>WhatsApp</dt><dd>${esc(h.whatsapp)}</dd><dt>Rubro</dt><dd>${esc(h.rubro)}</dd><dt>Ubicación</dt><dd>${esc(h.ciudad)}, ${esc(h.provincia)}</dd><dt>Contacto</dt><dd>${h.fecha} ${h.hora}</dd><dt>Recordatorio</dt><dd>${recordatorio(h).tipo==="disponible"?"Disponible para recontactar":recordatorio(h).tipo==="pendiente"?new Date(recordatorioAt(h)).toLocaleString("es-AR"):"No corresponde"}</dd><dt>Actualizado</dt><dd>${new Date(h.actualizado).toLocaleString("es-AR")}</dd></dl><div class="msg"><h3>Mensaje utilizado</h3><textarea rows="10" readonly>${esc(h.mensaje)}</textarea></div>`);
     else if(a==="re"){if(!esRecontactable(h)){toast("El recontacto estará disponible al cumplirse 48 horas.","err");return}await reenviar(h);toast("Recontacto registrado como pendiente. Confirmá el envío cuando lo mandes.")}
     else if(a==="ok"){await confirmarEnvio(id);toast("Envío confirmado. Recordatorio creado para dentro de 48 horas.")}
     else if(a==="respuesta"){await clasificarRespuesta(id,e.target.value);toast(e.target.value?`Respuesta guardada: ${RESP[e.target.value]}`:"Clasificación quitada")}
     else if(a==="del"){await del("historial_contactos",id);historial=historial.filter(x=>x.id!==id);render();document.dispatchEvent(new Event("datos"));toast("Mensaje eliminado")}
    }catch(err){toast("Error: "+err.message,"err")}finally{loading(false)}};
  $("#h-body").addEventListener("click",e=>{const b=e.target.closest("button[data-a]");if(b&&!b.disabled)act(e,b.closest("tr").dataset.id,b.dataset.a)});
  $("#h-body").addEventListener("change",e=>{if(e.target.dataset.a==="respuesta")act(e,e.target.closest("tr").dataset.id,"respuesta")});
  setInterval(()=>{if(!$("#v-historial").hidden)render()},60000)
}
