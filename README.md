# TECNOVA CRM – Gestión Comercial

## 1. Configurar Firebase
1. https://console.firebase.google.com → **Agregar proyecto**.
2. **Compilación > Authentication > Comenzar > Correo/contraseña** (activar) y **Usuarios > Agregar usuario** (tu acceso).
3. **Compilación > Firestore Database > Crear base de datos** (modo producción, región southamerica-east1).
4. Pestaña **Reglas**: pegá el contenido de `firestore.rules` y publicá.
5. **Configuración del proyecto > Tus apps > Web (</>)**: copiá `apiKey`, `authDomain`, `projectId`, `appId` en `firebase-config.js`.
   (Son identificadores públicos; la protección real son Authentication + reglas.)
6. **Authentication > Configuración > Dominios autorizados**: agregá el dominio donde publiques.

## 2. Ejecutar
Los módulos ES requieren servidor (no abrir con doble clic): `python3 -m http.server 8080` y abrir http://localhost:8080.
Para publicar: Firebase Hosting (`firebase init hosting` + `firebase deploy`), Netlify o cualquier hosting estático.

## 3. Logo
El logotipo utilizado por la interfaz está en `logo.jpg`, con la identidad azul marino, azul eléctrico y cian de Tecnova.

## 4. Uso
- **Cargar comercios**: primero consulta la API oficial GeoRef (datos.gob.ar). Si GeoRef no responde, utiliza `georef-provincias.json` y `georef-localidades.json` como respaldo local, con las 24 provincias y 4.141 localidades disponibles sin conexión.
- El respaldo local se generó a partir del catálogo público de ubicaciones argentinas publicado en [iso3166-countries-argentina](https://github.com/MacroxW/iso3166-countries-argentina), cuyos datos se indican como provenientes de fuentes oficiales.
- **WhatsApp**: se guarda en formato internacional (549 + área + número). Ingresá 10 dígitos (área sin 0 + número sin 15).
- **Mensaje**: en la ficha del comercio. Se arma con la plantilla de Configuración; `{{NOMBRE}}` y `{{VIDEO}}` se reemplazan solos.
- **Envío**: WhatsApp se abre con el texto listo; el envío lo confirma la persona. El contacto queda *Pendiente* hasta pulsar "Confirmar envío".
- **Mensajes enviados y recontacto**: al confirmar el envío del primer mensaje, el comercio queda registrado en **Mensajes enviados** y se agenda automáticamente un recordatorio a las 48 horas. La sección conserva todos los filtros, permite filtrar recordatorios disponibles o pendientes y habilita **Enviar recontacto** cuando se cumple el plazo. El recontacto crea un registro nuevo; el anterior no se modifica.
- **Resultado de la respuesta**: cada mensaje permite clasificar la respuesta como **Contacto positivo**, **Está en duda** o **Contacto negativo**. La clasificación funciona tanto para el primer contacto como para el recontacto y se refleja en Estadísticas.
- **Clientes adheridos**: desde la vista **Clientes** podés seleccionar un comercio de la base y asignarle la categoría **Mantenimiento mensual** o **Cambio único**, junto con el plan de **un pago**, **2 cuotas** o **3 cuotas**. Se guarda la fecha del último pago, las cuotas abonadas y el próximo vencimiento; para planes en cuotas el recordatorio se calcula automáticamente a 30 días. El botón **Registrar cuota** actualiza el pago y mueve el siguiente recordatorio otros 30 días. La ficha se puede editar en cualquier momento para cambiar la categoría o el plan, y la vista tiene filtros y exportación CSV.
- **Estados**: Pendiente → Mensaje enviado / Recontacto realizado → Cliente respondió (casilla "Cliente se contactó"; al desmarcar vuelve al estado previo).

## 5. Colecciones
`comercios` (incluye los campos de cliente cuando `esCliente` es verdadero), `historial_contactos` (un documento por contacto), `configuracion/general` (videoUrl, plantilla).

Campos de clientes: `esCliente`, `categoriaCliente`, `planPago`, `cuotasTotales`, `cuotasPagadas`, `fechaPago` y `proximoPago`.
