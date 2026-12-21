# Quinta Serie App

App de socios para **Quinta Serie**, un gimnasio de barrio **inventado** (pieza de portafolio): ingreso con QR, cuota, reserva de clases y avisos.

> Proyecto de demostración: el negocio, las personas, los precios y las cuentas son inventados (`PLACEHOLDER`).
>
> **En construcción.** Hecho: base, login, socios, ingreso con QR, cuota, clases, avisos y resumen del día. Falta: publicación.

## Partes

| Carpeta | Qué es | Tecnología |
|---|---|---|
| `app/` | App del **socio**. Celular y web. | React Native + Expo (Expo Router) |
| `panel/` | Panel web de **recepción**. | React + Vite |
| `back/` | API, login y base de datos. | Node + Express + Prisma + Postgres |

El diseño está en [`DESIGN.md`](DESIGN.md).

## Cuentas demo

Son públicas a propósito, para que cualquiera pueda probar la demo. No son contraseñas reales. Todas usan `demo1234`.

| Quién | Email | Dónde entra |
|---|---|---|
| Lucía, al día | `lucia@quinta-serie.test` | app |
| Bruno, en días de gracia | `bruno@quinta-serie.test` | app |
| Carla, con la cuota vencida | `carla@quinta-serie.test` | app |
| Recepción | `recepcion@quinta-serie.test` | panel |

## Cómo funciona el ingreso

- La app muestra un QR que cambia cada 20 segundos. Lo firma el servidor, así que no se puede inventar, y una captura vence enseguida.
- Recepción lo lee con la cámara desde el panel (sección Ingreso) y ve PASA o NO PASA según la cuota. Si debe, puede dejarlo pasar igual y queda anotado quién lo autorizó.
- Sin una segunda pantalla con cámara, el botón "Simular ingreso" de la app hace de cuenta que lo leyeron (solo con `MODO_DEMO=true`).
- Cada socio nuevo recibe un código para activar su cuenta y elegir su contraseña. Sirve una vez y dura 7 días.

## Cómo funciona la cuota

- Cada socio vence un mes después de su fecha. Tiene 3 días de gracia y después no entra hasta pagar.
- Si paga antes o en gracia, el mes nuevo sigue desde el vencimiento. Si ya debía, arranca el día que paga.
- Recepción cobra en efectivo o por transferencia desde la ficha del socio, y puede anular el último pago si lo cargó por error. Anular corrige el registro, no devuelve la plata.
- Cambio de plan, desde la app o la ficha: con la cuota vencida se elige el plan y se paga completo. Al día, con "Cambiar plan": a uno más caro se pasa hoy pagando la diferencia de los días que quedan, o a partir del próximo mes; a uno más barato, a partir del próximo mes. Mientras tanto se sigue con el actual.
- Al día, el botón de pagar aparece en la última semana.
- Renovación automática: un interruptor en la app. Con Mercado Pago, el socio autoriza una suscripción una sola vez y la cuota se cobra el día que vence, con su plan o con el que eligió para el próximo mes. Si el cobro falla corren los días de gracia y se paga a mano. Con `MODO_DEMO=true` no pasa por Mercado Pago: el botón "Simular renovación" muestra el cobro del mes.
- El botón "Simular pago" aprueba la cuota sin pasar por Mercado Pago (solo con `MODO_DEMO=true`).
- El socio paga desde la app con Mercado Pago, en modo prueba. El monto lo pone el servidor, y el pago se confirma preguntándole a Mercado Pago, nunca por lo que dice el navegador.
- Sin `MP_ACCESS_TOKEN` en el `.env` del back, la app solo ofrece pagar en recepción.

## Cómo funcionan las clases

- El socio ve los próximos 7 días. Reserva si está al día (o en gracia) y su plan incluye clases. Puede cancelar hasta 2 horas antes.
- El cupo lo controla el servidor en cada reserva: si dos personas quieren el último lugar a la vez, entra una sola.
- Si está completa, se anota en la lista de espera. Cuando se libera un lugar se le guarda al primero, que tiene 30 minutos para confirmarlo. Si no responde o lo deja pasar, sale de la lista y le toca al que sigue.
- De 22 a 8 ese tiempo no corre. Si falta una hora o menos para la clase, el lugar no se guarda: es del primero que lo toma.
- El botón "Simular avance de la lista" muestra cómo avanza sin esperar (solo con `MODO_DEMO=true`).
- Recepción crea horarios semanales, cambia profe y cupo, ve los anotados y cancela una clase o todas las que siguen.

## Cómo funcionan los avisos

- Cada socio tiene una bandeja en la app, con el número de avisos sin leer en la pestaña.
- **Cuota:** 3 días antes de vencer, el día que vence y el último día de gracia, desde las 9. Con la renovación automática prendida solo se avisa que se va a renovar, y al final de la gracia si el cobro no salió.
- **Clases:** lugar liberado para confirmar, clase cancelada y recordatorio 2 horas y media antes, cuando todavía se puede cancelar. El de las clases de la mañana llega a las 21 de la noche anterior.
- **Novedades:** las escribe recepción en el panel, le llegan a todos los socios activos y se ve cuántos las leyeron. Al borrar una también sale de la app.
- Además de la bandeja, el aviso llega como notificación al celular, con `expo-notifications` y el servicio de Expo. Funciona en la app instalada y vinculada con expo.dev, no en la web. El permiso se pide recién cuando el socio toca "Activar notificaciones".
- Los avisos salen mientras el servidor está prendido. En Vercel salen cuando alguien usa la app o el panel, y con una tarea programada cada mañana (`/api/tareas`).

## La demo

- Cada noche, a las 4, `/api/demo/reiniciar` borra lo que hicieron los visitantes y vuelve a cargar el ejemplo. Las sesiones abiertas siguen funcionando.
- El reinicio y `npm run db:seed` borran todos los datos: solo funcionan con `MODO_DEMO=true`. En un gimnasio real tiene que ir en `false`.

## Correrlo en tu compu

Necesitás Node 22 o más nuevo. En Windows con PowerShell usá `npm.cmd` y `npx.cmd`.

1. **Back**
   ```bash
   cd back
   npm install
   cp .env.example .env        # y completá los valores
   npm run db:dev              # base Postgres local: copiá la dirección postgres:// al .env
   npm run db:migrate          # crea las tablas
   npm run db:seed             # carga el ejemplo (BORRA lo que haya)
   npm test                    # pruebas de las reglas
   npm run dev                 # API en http://localhost:3011
   ```
2. **Panel**
   ```bash
   cd panel
   npm install
   cp .env.example .env
   npm run dev                 # http://localhost:5183
   ```
3. **App**
   ```bash
   cd app
   npm install
   cp .env.example .env
   npm run web                 # http://localhost:8091
   ```

## Publicarlo

Son **tres proyectos de Vercel** sobre este mismo repo. En cada uno se elige la carpeta en *Root Directory*; el resto ya está en su `vercel.json`.

| Proyecto | Carpeta | Variables de entorno |
|---|---|---|
| API | `back` | `DATABASE_URL` (Neon, con pooling), `DIRECT_URL` (Neon, sin pooling), `JWT_SECRET` y `CRON_SECRET` (nuevas, distintas a las de tu compu), `CORS_ORIGINS` (las direcciones del panel y de la app web, separadas por coma), `URL_APP` (la de la app web), `MODO_DEMO=true`, `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET` |
| Panel | `panel` | `VITE_API_URL` (la dirección de la API) |
| App web | `app` | `EXPO_PUBLIC_API_URL` (la dirección de la API) |

- Las tablas se crean solas al publicar la API. El ejemplo se carga la primera vez corriendo a mano la tarea `/api/demo/reiniciar` (en Vercel: *Settings > Cron Jobs > Run*).
- El webhook de Mercado Pago (eventos *Order* y *Planes y suscripciones*) apunta a `https://LA-API/api/pagos/mercadopago`. Sin `MP_WEBHOOK_SECRET`, publicado no se aceptan avisos: el pago se confirma cuando el socio vuelve a la app.
- El panel y la app web solo pueden hablar con la dirección de la API con la que se compilaron. Si cambia, hay que volver a publicarlos.

**APK de Android:** se arma en la nube con EAS, desde `app/`: `npx eas-cli build --platform android --profile preview`. En expo.dev, en el entorno *preview*, van `EXPO_PUBLIC_API_URL` y `GOOGLE_SERVICES_JSON` (de tipo archivo, el que da Firebase). Para que lleguen las notificaciones también se sube a expo.dev la clave de Firebase (FCM V1).

## Seguridad

- Las contraseñas se guardan con hash (bcrypt) y la sesión es un token JWT firmado por el servidor.
- Del código de activación se guarda solo una huella. Crear una contraseña nueva cierra las sesiones anteriores.
- Cada pedido a la API se valida en el servidor: cada socio ve solo lo suyo.
- El panel y la app web llevan una política (CSP) que solo los deja cargar lo propio y hablar con la API.
- Las claves van en `.env` (no se suben). En el repo solo están los `.env.example` sin valores.

Diseño y desarrollo: Tomás Calarco.
