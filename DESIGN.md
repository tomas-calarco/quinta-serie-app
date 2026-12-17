# DESIGN.md · Quinta Serie

App de socios y panel de recepción de **Quinta Serie**, un gimnasio de barrio **inventado** (pieza de portafolio).

- **App** (Expo, celular y web): el socio muestra su QR, paga la cuota y reserva clases.
- **Panel** (React + Vite, web): recepción controla el ingreso, los socios, los pagos y las clases.

Sensación: clara, directa y con energía, como la pizarra de un gimnasio de barrio. Se usa parado, apurado y a veces con las manos transpiradas: todo grande y pocas cosas por pantalla.

Todo dato del negocio (precios, dirección, horarios, teléfono, socios) va marcado `PLACEHOLDER`.

> Esta dirección no se basa en ejemplos de UXKIN (no está conectado). Sale del nombre, del plan aprobado y de lo que pide una app de gimnasio.

Muestra visual: [`diseno/muestra.html`](diseno/muestra.html).

---

## 1. La idea: los palotes

En el gimnasio las series se cuentan con palotes: cuatro rayas y la quinta las cruza. **La quinta serie es la raya que cruza**, y es la marca.

- **Logo:** cuatro rayas negras verticales y una azul en diagonal.
- **En la app:** los entrenamientos del mes se cuentan con palotes, en grupos de cinco. Siempre con el número al lado.
- No se usa como adorno de fondo ni como separador. Si hay palotes, están contando algo.

---

## 2. Color

| Token | Valor | Rol |
|---|---|---|
| `papel` | `#F6F7F9` | Fondo de la app y del panel |
| `blanco` | `#FFFFFF` | Tarjetas, inputs, barra de pestañas, fondo del QR |
| `tinta` | `#0E1116` | Texto principal y rayas del logo |
| `gris` | `#555C68` | Texto secundario |
| `borde` | `#D9DDE3` | Líneas y bordes decorativos |
| `borde-control` | `#7C8490` | Borde de inputs y botones secundarios (3:1 mínimo) |
| `azul` | `#1F3DFF` | **Primario, solo acciones**: botones, links, pestaña activa, foco |
| `azul-oscuro` | `#162CC2` | Primario presionado |
| `azul-suave` | `#E7EBFF` | Fondo de lo elegido o de algo que espera tu respuesta |

Colores de estado. **Solo** para la cuota, el ingreso y los mensajes de resultado:

| Token | Fondo fuerte | Texto encima | Fondo suave | Texto sobre claro |
|---|---|---|---|---|
| `verde` (al día, pasa) | `#22C46B` | tinta | `#DDF6E7` | `#0B6336` |
| `amarillo` (en gracia) | `#FFC62E` | tinta | `#FFF1C7` | `#6E4A00` |
| `rojo` (debe, no pasa) | `#C81E1E` | blanco | `#FDE3E3` | `#A81616` |

Reglas:
- **Si es azul, se puede tocar.** La única excepción es la raya del logo y de los palotes.
- **El estado nunca depende solo del color**: siempre lleva ícono y palabra.
- Una clase llena va en gris, no en rojo: el rojo es solo para deuda y errores.
- Sin gradientes, sin efecto vidrio y sin modo oscuro en esta versión.

---

## 3. Tipografía

Una sola familia de Google Fonts (licencia OFL), en dos anchos:

- **Barlow Condensed** (700, 800): títulos, números grandes y horarios.
- **Barlow** (400, 500, 700): todo lo demás.

| Token | Tamaño / interlineado | Uso |
|---|---|---|
| `resultado` | 120 / 108 | Solo panel: PASA / NO PASA |
| `cifra` | 88 / 80 | Número protagonista de una pantalla |
| `titulo` | 40 / 40 | Título de pantalla |
| `subtitulo` | 26 / 28 | Nombre de clase, sección, horario |
| `cuerpo-l` | 18 / 26 | Dato importante, botones |
| `cuerpo` | 16 / 24 | Texto normal, inputs |
| `chico` | 14 / 20 | Texto secundario, pestañas |

- Títulos en mayúscula y minúscula normal. Solo el resultado del ingreso va todo en mayúsculas.
- Nada por debajo de 14px.

---

## 4. Espaciado y layout

- Escala: `4, 8, 16, 24, 32, 48, 64`.
- Margen lateral: 20px en celular, 32px en el panel.
- Zona táctil mínima: 48×48px.
- Todo alineado a la izquierda. Solo se centra el QR.
- La app en web va centrada, con ancho máximo de 480px.
- Panel: barra lateral de 220px y contenido de hasta 1280px. Debajo de 900px la barra pasa arriba y el contenido va en una columna.
- **Una cosa protagonista por pantalla**: en Inicio, los días que quedan; en Mi QR, el código; en Ingreso, el resultado.

---

## 5. Forma y profundidad

- Radios: `4` (etiquetas), `10` (botones, inputs, tarjetas), `20` (hojas que suben desde abajo). Nada en forma de píldora.
- Sin sombras. La separación sale de papel contra blanco y de líneas de 1px.
- Las listas no llevan una tarjeta por fila: son filas separadas por una línea.

---

## 6. Componentes

**Botones** (Barlow 700, 18px, alto 56, radio 10):
- *Primario*: fondo azul, texto blanco. Uno solo por pantalla. Presionado: azul-oscuro.
- *Secundario*: fondo blanco, borde 2px `borde-control`, texto tinta.
- *Quieto*: texto azul subrayado.
- *Deshabilitado*: fondo `borde`, texto `gris`, y al lado se explica por qué.
- *Cargando*: el texto pasa a decir lo que hace ("Reservando…").
- *Foco*: contorno de 3px azul, separado 3px.

**Inputs**: fondo blanco, borde 1px `borde-control`, alto 56. Etiqueta siempre visible arriba. Error: borde 2px rojo y el motivo debajo.

**Estado de cuota**: etiqueta con fondo suave, ícono y palabra: "Al día", "Vencida, te quedan 2 días", "Cuota vencida".

**Código QR**: tinta sobre blanco, mínimo 260px, con margen blanco alrededor. Abajo, una barra que se vacía en 20 segundos. Al abrir la pantalla sube el brillo del celular.

**Fila de clase**: horario a la izquierda en `subtitulo`, nombre y profe en el medio, lugares a la derecha.
Estados: "6 lugares", "Reservada", "Completa, 3 en espera", "Cancelada".

**Lugar ofrecido** (lista de espera): bloque `azul-suave` arriba de todo, con la hora límite escrita ("Confirmá antes de las 18:40") y los botones "Confirmar lugar" y "Dejarlo pasar".

**Resultado de ingreso** (panel): un bloque entero del color del estado, con ícono, PASA o NO PASA en `resultado`, nombre y motivo. Se tiene que entender a dos metros. En rojo aparece el botón "Dejar pasar igual". Suena distinto si pasa o no pasa.

**Pestañas de la app**: Inicio, Clases, Mi QR, Cuota, Avisos. Ícono y texto. Activa en azul con una raya arriba.

**Estados vacíos**: qué falta y qué hacer ("No reservaste clases esta semana." + "Ver clases").

---

## 7. Textos

- Voseo, frases cortas y sin exclamaciones de más.
- Se dice lo que pasa: "Tu cuota venció el 12. Podés entrar hasta el 15."
- Un botón dice lo que hace y el mensaje usa la misma palabra: "Reservar" termina en "Reservada".
- Nada de frases motivacionales ni de comentarios sobre el cuerpo.

---

## 8. Movimiento

- **El momento de la marca:** al registrarse un ingreso, se dibuja un palote más en la app (300ms).
- El resto es corto: 120ms al presionar, 200ms al abrir una hoja.
- El resultado del ingreso aparece al instante, sin animación: hay gente esperando.
- Con movimiento reducido, todo aparece sin animar.

---

## 9. Íconos e imágenes

- Íconos SVG propios, trazo de 2px y puntas rectas. Sin emojis.
- Sin fotos de stock de gente entrenando: la marca se sostiene con tipografía, números y palotes.
- **Ícono de la app:** los palotes sobre blanco. Versión de un color para los avisos de Android.
- Nada de logos, fotos ni textos copiados de otras marcas.
