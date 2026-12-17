# Quinta Serie App

App de socios para **Quinta Serie**, un gimnasio de barrio **inventado** (pieza de portafolio): ingreso con QR, cuota, reserva de clases y avisos.

> Proyecto de demostración: el negocio, las personas, los precios y las cuentas son inventados (`PLACEHOLDER`).
>
> **En construcción.** Hecho: base, login, socios e ingreso con QR. Falta: cuota, clases, avisos y publicación.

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

## Seguridad

- Las contraseñas se guardan con hash (bcrypt) y la sesión es un token JWT firmado por el servidor.
- Del código de activación se guarda solo una huella. Crear una contraseña nueva cierra las sesiones anteriores.
- Cada pedido a la API se valida en el servidor: cada socio ve solo lo suyo.
- Las claves van en `.env` (no se suben). En el repo solo están los `.env.example` sin valores.

Diseño y desarrollo: Tomás Calarco.
