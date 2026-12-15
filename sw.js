<div align="center">

<img src="icon-512.png" width="96" alt="Ícono de Outfit del día">

# Outfit del día

**Abres la app, ves qué ponerte y ya.**<br>
Arma tu outfit diario con tu propia ropa, según el clima real, lo que está limpio y lo que usaste los días anteriores.

[![Abrir la app](https://img.shields.io/badge/Abrir_la_app-ff5a1f?style=for-the-badge&logoColor=white)](https://ericbrwn.github.io/OutfitCreator/)

![PWA](https://img.shields.io/badge/PWA-instalable-2a1f18)
![Offline](https://img.shields.io/badge/funciona-sin_internet-4f5e33)
![Clima](https://img.shields.io/badge/clima-Open--Meteo-4f5e33)
![Sin backend](https://img.shields.io/badge/backend-ninguno-2a1f18)

<img src="docs/hoy.jpg" width="260" alt="Pantalla del outfit de hoy con el clima del día">&nbsp;&nbsp;&nbsp;<img src="docs/closet.jpg" width="260" alt="Pantalla del clóset con todas las prendas">

</div>

---

## Tu mañana en 3 pasos

1. **Abres la app.** Ya tiene el clima de tu día (6 am a 10 pm) y sabe qué está limpio.
2. **Ves tu outfit:** chamarra, capa, playera, pantalón, tenis, calcetas y accesorios, con el porqué de cada combinación.
3. **Tocas "Me lo puse".** Lo que va al cesto se va solo y el historial se actualiza.

¿No te convence? Toca **Otra opción**. ¿Quieres una prenda en especial? Toca **Cambiar** y la app arma el resto alrededor. ¿Una camisa no se lavó bien? Toca **No hoy** y te da otra.

## Qué toma en cuenta

| | Regla |
|---|---|
| 🌡️ **Clima** | Usa la sensación térmica hora por hora. Si la mañana es fría y la tarde caliente, elige capas que te puedas quitar, con una playera que se vea bien sola. |
| 🌧️ **Lluvia y charcos** | Si va a llover hoy, **o llovió ayer y hay charcos**, evita los tenis blancos y el pantalón claro, y prefiere las botas. |
| 🧺 **Lavado** | Playeras y camisas: 1 uso y al cesto. Pantalones, hoodies y suéteres cuentan sus puestas y te avisan cuando toca lavarlos. |
| 🔁 **Rotación** | Nunca el mismo pantalón dos días seguidos. Una combinación exacta no se repite en 7 días. |
| 🎨 **Colores** | Un solo color fuerte, un solo estampado de cuadros y contraste entre arriba y abajo. |
| ✨ **Verme mejor** | La ropa más bonita solo sale cuando la pides, o en citas y eventos, para que siga siendo especial. |
| 🧦 **Calcetas especiales** | La app decide sola cuándo valen la pena: citas, eventos, salidas arregladas. |
| 🎒 **Tec** | Ya cuenta con tu mochila y tu termo; la bufanda sale solo si hace frío y combina. |
| ❤️ **Favoritos** | Lo que marcas con "Me encantó" se repite más seguido. |

<details>
<summary><b>¿Cómo decide por dentro?</b></summary>

<br>

```mermaid
flowchart LR
  A[Tu ropa<br>engine.js] --> B{¿Disponible?<br>cesto · arreglo · no hoy}
  W[Clima del día<br>Open-Meteo] --> C
  H[Historial<br>últimos 7 días] --> B
  B --> C[Arma todas las<br>combinaciones posibles]
  C --> D[Puntúa cada una:<br>colores, contraste, clima,<br>formalidad, rotación, favoritos]
  D --> E[Elige entre las mejores<br>con un poco de azar]
  E --> F[Calcetas, bufanda<br>y accesorios]
```

El motor revisa decenas de miles de combinaciones en menos de medio segundo. La elección es estable: si cierras y vuelves a abrir la app, te muestra el mismo outfit hasta que pidas otro o cambie algo.

</details>

---

## 📱 Instalar en el teléfono

Es una **PWA (Progressive Web App)**: una página web que se instala como app, sin App Store.

| iPhone (Safari) | Android (Chrome) |
|---|---|
| Abre el link → botón **Compartir** → **Agregar a inicio** | Abre el link → menú **⋮** → **Instalar app** |

Se abre en pantalla completa, con su ícono, y funciona aunque no tengas señal. Solo el clima necesita internet.

## 🔄 Sincronizar celular y compu

Tus datos (cesto, historial, favoritos) **no están en este repo**: viven en tu dispositivo. Para tenerlos iguales en todos lados:

1. En GitHub: **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. En *Permissions → Account permissions*, dale a **Gists: Read and write**. Nada más.
3. En la app: pestaña **Reglas → Sincronizar con GitHub**, pega el token y toca *Conectar*. Hazlo en cada dispositivo.

La app guarda todo en un Gist privado llamado "Outfit del día — datos". El token se queda solo en tu dispositivo.

## 👕 Agregar o cambiar ropa

1. En `engine.js`, copia una prenda parecida dentro de `ITEMS` y cámbiale los datos:

   ```js
   I('t12', 'Playera gris', 'Playera', { r: ['base'], fam: 'gray', L: 55, tex: 'algodón', g: 'top' }),
   ```

   | Campo | Qué es |
   |---|---|
   | `id` | Único y corto: `t12`, `k7`… También es el nombre de la foto. |
   | `r` | Rol: `base` (pegada al cuerpo), `layer` (capa media), `outer` (chamarra), `bottom`, `shoes`, `socks` |
   | `lt` | Tipo de capa: `open` (abierta), `hood`, `zip`, `crew`, `mock` |
   | `fam` / `L` | Color (lista en `COLOR`) y qué tan claro es: 0 negro, 100 blanco |
   | `pat` | `solid`, `plaid` (con `pal`: los colores del cuadro), `logo`, `graphic`, `cable` |
   | `f` / `w` | Formalidad de 1 a 5 y cuánto abriga de 0 a 3 |
   | `g` | Grupo de lavado (lista en `GROUPS`) |
   | `tier` | `normal`, `bonito`, `vanttec`, `tactico` o `fuera` |
   | `like` / `fit` | Cuánto te gusta y qué tan bien te queda, de 1 a 10 |

2. Agrega la foto como `i/<id>.jpg` (vertical, de unos 420 px de ancho). Si es horizontal, agrega el `id` a `WIDE` en `app.js`.
3. Sube el número de `VERSION` en `sw.js` (`outfit-v3` → `outfit-v4`) para que el teléfono descargue lo nuevo.
4. Haz commit y push. GitHub Pages se actualiza en un par de minutos.

## 🗂️ Estructura

```
├── index.html      Interfaz y estilos
├── engine.js       Motor: inventario, reglas, colores y clima (sin DOM, se prueba con Node)
├── app.js          Estado, cesto, historial, clima y sincronización
├── sw.js           Service worker: modo sin internet
├── manifest.json   Nombre, ícono y colores de la app instalada
├── i/              Una foto por prenda
└── docs/           Capturas de este README
```

**Probar el motor sin navegador:**

```bash
node -e "const C=require('./engine.js'); const r=C.generate({date:'2026-12-15',mode:'tec',clima:'fresco',items:{},log:[],pins:{},rej:[],th:{}}); console.log(r.list.slice(0,3).map(o=>o.sig))"
```

---

<div align="center"><sub>Hecho con HTML, CSS y JavaScript sin frameworks · Clima por <a href="https://open-meteo.com">Open-Meteo</a></sub></div>
