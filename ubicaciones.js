// Ubicaciones argentinas: GeoRef como fuente primaria y catálogo local como respaldo.
const API = "https://apis.datos.gob.ar/georef/api/v2.0";
const LOCAL = { provincias: "./georef-provincias.json", localidades: "./georef-localidades.json" };
const mem = {};

async function request(url, timeout = 8000) {
  if (mem[url]) return mem[url];
  const key = "geo:" + url;
  try {
    const cached = localStorage.getItem(key);
    if (cached) return mem[url] = JSON.parse(cached);
  } catch { /* localStorage puede estar bloqueado */ }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`GeoRef respondió ${response.status}`);
    const data = await response.json();
    mem[url] = data;
    try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* cache opcional */ }
    return data;
  } finally { clearTimeout(timer); }
}

async function localCatalog(file) {
  const key = "local:" + file;
  if (mem[key]) return mem[key];
  const response = await fetch(file, { cache: "no-store" });
  if (!response.ok) throw new Error(`No se encontró el catálogo local (${response.status})`);
  return mem[key] = await response.json();
}

function provinceData(item) {
  return { id: item.id || item.code, code: item.code || item.id, name: item.nombre || item.name };
}

function renderProvinces(select, rows) {
  const provinces = rows.map(provinceData).filter(p => p.id && p.name).sort((a, b) => a.name.localeCompare(b.name, "es"));
  select.innerHTML = '<option value="">Seleccioná provincia</option>' + provinces.map(p =>
    `<option value="${p.name}" data-id="${p.id}" data-code="${p.code}">${p.name}</option>`).join("");
}

export async function cargarProvincias(select) {
  try {
    const data = await request(`${API}/provincias?orden=nombre&max=30&campos=id,nombre`);
    renderProvinces(select, data.provincias || []);
  } catch (remoteError) {
    try {
      const data = await localCatalog(LOCAL.provincias);
      renderProvinces(select, Array.isArray(data) ? data : data.provincias || []);
    } catch (localError) {
      throw new Error(`GeoRef no responde y el catálogo local tampoco está disponible: ${remoteError.message}`);
    }
  }
}

function renderCities(select, names) {
  const unique = [...new Set(names.filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));
  select.innerHTML = '<option value="">Seleccioná ciudad</option>' + unique.map(name => `<option>${name}</option>`).join("");
  select.disabled = false;
}

export async function cargarLocalidades(provinceSelect, citySelect) {
  const option = provinceSelect.selectedOptions[0];
  const id = option?.dataset.id;
  const code = option?.dataset.code;
  const provinceName = option?.value;
  if (!id) {
    citySelect.innerHTML = '<option value="">Elegí una provincia</option>';
    citySelect.disabled = true;
    return;
  }

  citySelect.disabled = true;
  citySelect.innerHTML = '<option value="">Cargando localidades…</option>';
  try {
    const names = [];
    let start = 0, total = 1;
    while (start < total) {
      const params = new URLSearchParams({ provincia: id, orden: "nombre", max: "5000", inicio: String(start), campos: "nombre" });
      const data = await request(`${API}/localidades?${params}`);
      total = Number(data.total) || 0;
      names.push(...(data.localidades || []).map(locality => locality.nombre));
      start += Number(data.cantidad) || 5000;
      if (!data.localidades?.length) break;
    }
    renderCities(citySelect, names);
  } catch {
    try {
      const data = await localCatalog(LOCAL.localidades);
      const rows = Array.isArray(data) ? data : data.localidades || [];
      const names = rows.filter(locality =>
        (code && locality.provinceCode === code) ||
        (provinceName && locality.provinceName?.localeCompare(provinceName, "es", { sensitivity: "base" }) === 0)
      ).map(locality => locality.name || locality.nombre);
      renderCities(citySelect, names);
    } catch (localError) {
      citySelect.innerHTML = '<option value="">No se pudieron cargar las ciudades</option>';
      citySelect.disabled = true;
      throw localError;
    }
  }
}
