// Provincias y localidades desde la API oficial GeoRef Argentina (datos.gob.ar). Cacheado en localStorage.
const API="https://apis.datos.gob.ar/georef/api";
const mem={};
async function get(url){if(mem[url])return mem[url];const k="geo:"+url,s=localStorage.getItem(k);if(s)return mem[url]=JSON.parse(s);
  const r=await fetch(url);if(!r.ok)throw new Error("GeoRef respondió "+r.status);const j=await r.json();mem[url]=j;try{localStorage.setItem(k,JSON.stringify(j))}catch{}return j}
export async function cargarProvincias(sel){const j=await get(`${API}/provincias?orden=nombre&max=30&campos=id,nombre`);
  sel.innerHTML='<option value="">Seleccioná provincia</option>'+j.provincias.map(p=>`<option value="${p.nombre}" data-id="${p.id}">${p.nombre}</option>`).join("")}
export async function cargarLocalidades(provSel,citySel){const id=provSel.selectedOptions[0]?.dataset.id;
  if(!id){citySel.innerHTML='<option value="">Elegí una provincia</option>';citySel.disabled=true;return}
  citySel.disabled=true;citySel.innerHTML='<option value="">Cargando localidades…</option>';
  let nombres=[],inicio=0,total=1;
  while(inicio<total){const j=await get(`${API}/localidades?provincia=${id}&orden=nombre&max=1000&inicio=${inicio}&campos=nombre`);total=j.total;nombres.push(...j.localidades.map(l=>l.nombre));inicio+=1000}
  nombres=[...new Set(nombres)].sort((a,b)=>a.localeCompare(b,"es"));
  citySel.innerHTML='<option value="">Seleccioná ciudad</option>'+nombres.map(n=>`<option>${n}</option>`).join("");citySel.disabled=false}
