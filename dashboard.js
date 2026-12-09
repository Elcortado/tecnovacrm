// Dashboard y estadísticas: todo se calcula con los datos reales cargados desde Firestore.
import {$,esc,RESP} from "./utils.js";
import {comercios} from "./comercios.js";
import {historial} from "./historial.js";
const cnt=(a,f)=>Object.entries(a.reduce((o,x)=>{const k=f(x)||"—";o[k]=(o[k]||0)+1;return o},{})).sort((a,b)=>b[1]-a[1]);
function bars(id,rows,max=10){const el=$("#"+id);if(!el)return;const m=Math.max(1,...rows.map(r=>r[1]));
  el.innerHTML=rows.slice(0,max).map(([k,v])=>`<div class="bar"><span title="${esc(k)}">${esc(k)}</span><i style="--w:${v/m*100}%"></i><b>${v}</b></div>`).join("")||'<p class="muted">Sin datos todavía.</p>'}
function render(){
  const enviados=historial.filter(h=>h.estado!=="pendiente").length,resp=historial.filter(h=>h.estado==="respondio").length,pend=historial.filter(h=>h.estado==="pendiente").length;
  const pct=enviados?Math.round(resp/enviados*100):0;
  $("#k-com").textContent=comercios.length;$("#k-env").textContent=enviados;$("#k-resp").textContent=resp;$("#k-pend").textContent=pend;$("#k-pct").textContent=pct+"%";
  const prov=cnt(comercios,c=>c.provincia),meses=cnt(historial.filter(h=>h.estado!=="pendiente"),h=>h.fecha.slice(0,7)).sort((a,b)=>a[0].localeCompare(b[0]));
  bars("d-prov",prov,8);bars("d-mes",meses,12);bars("s-prov",prov,24);bars("s-rubro",cnt(comercios,c=>c.rubro),15);bars("s-ciudad",cnt(comercios,c=>c.ciudad),10);bars("s-mes",meses,24);
  const resultados=Object.entries(RESP).map(([k,v])=>[v,historial.filter(h=>h.estado==="respondio"&&h.respuesta===k).length]);
  const sinClasificar=historial.filter(h=>h.estado==="respondio"&&!h.respuesta).length;if(sinClasificar)resultados.push(["Sin clasificar",sinClasificar]);
  bars("s-resp-clases",resultados,10);
  $("#s-resp").innerHTML=`<div class="donut" style="--p:${pct}" data-t="${pct}%"></div><div><p>Respondieron: <b>${resp}</b></p><p>Sin respuesta: <b>${enviados-resp}</b></p><p class="muted">Sobre ${enviados} contactos enviados (incluye recontactos).</p></div>`}
document.addEventListener("datos",render);
