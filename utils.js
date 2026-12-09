// Utilidades compartidas: DOM, avisos, paginación, filtros persistentes, teléfonos, plantilla.
export const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
export const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export const state={cfg:{}};
export const EST={pendiente:"Pendiente de confirmación",enviado:"Mensaje enviado",respondio:"Cliente respondió",recontacto:"Recontacto realizado"};
export const RESP={positivo:"Contacto positivo",duda:"Está en duda",negativo:"Contacto negativo"};
export const DEFAULT_TPL=`Hola equipo de {{NOMBRE}} ! 👋✨ ¿Cómo están? Estuve viendo el Instagram del centro y me encantó cómo trabajan. Soy Alejandro, de Tecnova 💻; hacemos páginas web a medida para centros de estética y belleza, con un gestor de turnos que llega directo a su WhatsApp 📲.

Les dejo este video de 1 minuto 🎥 de un nuevo cliente, Estética Mantra de Neuquén, para que vean en acción cómo queda la web y cómo llegan los turnos al WhatsApp.{{VIDEO}}

Se adapta 100% a su local, sale $120.000 (se abona cuando está terminada ✅) e incluye 3 meses de soporte remoto sin cargo 🛠️.

¡Cuéntenme si les gustaría ver cómo quedaría para ustedes!`;
export function getPlantillas(cfg=state.cfg){
  const list=Array.isArray(cfg.plantillas)?cfg.plantillas:[];
  if(list.length)return list.map((p,i)=>({id:p.id||`tpl-${i}`,nombre:p.nombre||`Mensaje ${i+1}`,contenido:p.contenido||p.plantilla||""}));
  return [{id:"principal",nombre:"Mensaje principal",contenido:cfg.plantilla||DEFAULT_TPL}];
}
export const armarMensaje=(c,contenido)=>{const tpl=contenido??(getPlantillas()[0].contenido||DEFAULT_TPL);return tpl.split("{{NOMBRE}}").join(c.nombre).split("{{VIDEO}}").join(state.cfg.videoUrl?"\n"+state.cfg.videoUrl:"")};

export function toast(msg,type="ok"){const t=document.createElement("div");t.className="toast "+type;t.textContent=msg;$("#toasts").append(t);setTimeout(()=>t.remove(),4000)}
export const loading=on=>{$("#loader").hidden=!on};
export const debounce=(f,ms=200)=>{let t;return(...a)=>{clearTimeout(t);t=setTimeout(()=>f(...a),ms)}};
export function openModal(html){const m=$("#modal");m.innerHTML=`<div class="box"><button class="x" data-close aria-label="Cerrar">✕</button>${html}</div>`;m.hidden=false;return m}
export const closeModal=()=>{$("#modal").hidden=true};
document.addEventListener("click",e=>{if(e.target.closest("[data-close]")||e.target.id==="modal")closeModal()});

export function fillSelect(sel,vals,ph){const v=sel.value;sel.innerHTML=`<option value="">${ph}</option>`+[...new Set(vals.filter(Boolean))].sort((a,b)=>String(a).localeCompare(String(b),"es")).map(x=>`<option>${esc(x)}</option>`).join("");sel.value=v}
export function pager(el,total,page,size,go){const n=Math.max(1,Math.ceil(total/size));el.innerHTML=`<span>${total} resultados</span><button ${page<=1?"disabled":""}>‹</button><span>${page} / ${n}</span><button ${page>=n?"disabled":""}>›</button>`;const[a,b]=$$("button",el);a.onclick=()=>go(page-1);b.onclick=()=>go(page+1)}
// Persistencia de filtros en localStorage
export function persist(key,root,cb){root.addEventListener("input",()=>{const o={};$$("input,select",root).forEach(e=>o[e.id]=e.value);localStorage.setItem("f:"+key,JSON.stringify(o));cb()})}
export function restore(key,root){try{const o=JSON.parse(localStorage.getItem("f:"+key)||"{}");for(const id in o){const e=$("#"+id,root);if(e)e.value=o[id]}}catch{}}
// WhatsApp Argentina → formato internacional 549 + área + número (sin 0 ni 15). Devuelve "" si es inválido.
export function normWa(raw){let d=String(raw).replace(/\D/g,"");if(d.startsWith("54"))d=d.slice(2);if(d.startsWith("9"))d=d.slice(1);d=d.replace(/^0/,"");
  if(d.length===10)return"549"+d;
  const m=d.match(/^(\d{2,4})15(\d{6,8})$/);if(m&&(m[1]+m[2]).length===10)return"549"+m[1]+m[2];return""}
export const waUrl=(num,msg)=>`https://wa.me/${num}?text=${encodeURIComponent(msg)}`;
export const hoy=()=>{const n=new Date();return{fecha:n.toLocaleDateString("sv-SE"),hora:n.toLocaleTimeString("es-AR",{hour:"2-digit",minute:"2-digit",hour12:false})}};
export function downloadCsv(filename,headers,rows){const quote=v=>`"${String(v??"").replace(/"/g,'""')}"`;const csv="\ufeff"+[headers,...rows].map(row=>row.map(quote).join(";")).join("\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
