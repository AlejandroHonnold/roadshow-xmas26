# Road Show XMAS26 · Gestión de citas

App para gestionar las paradas de un road show (ciudad + fecha) y las citas
registradas en cada una, con vista por parada, vista de tabla y exportación
a Excel.

## Estructura del repositorio

```
.
├── index.html      # Página principal
├── css/
│   └── style.css   # Estilos
├── js/
│   └── script.js   # Lógica de la app
└── README.md
```

## Publicar en GitHub Pages

1. Crea un repositorio nuevo en GitHub (puede ser público o privado, pero
   GitHub Pages gratuito solo publica sitios de repos **públicos**, salvo
   que tengas GitHub Pro/Team/Enterprise).
2. Sube estos archivos a la raíz del repositorio (misma estructura de
   carpetas de arriba).
3. Ve a **Settings → Pages**.
4. En "Source", elige la rama (normalmente `main`) y la carpeta `/ (root)`.
5. Guarda. Al cabo de uno o dos minutos, GitHub te dará una URL del tipo:
   `https://tu-usuario.github.io/nombre-repo/`

## Usuario y contraseña

Están definidos en `js/script.js`:

```js
const RS_USER = 'roadshow';
const RS_PASS = 'xmas26';
```

⚠️ **Importante**: esto es solo una barrera visual, no seguridad real.
GitHub Pages sirve el sitio como archivos públicos: cualquiera que abra las
herramientas de desarrollador del navegador puede leer el usuario y la
contraseña en el código fuente. No uses este login para proteger datos
sensibles.

## Almacenamiento de datos

Los datos (paradas y citas) se guardan con `localStorage`, es decir:

- **Cada persona ve solo lo que registra en su propio navegador.**
- Los datos no se comparten entre distintos usuarios ni distintos
  dispositivos.
- Si limpias el caché/datos del sitio en el navegador, se pierden.

### Si más adelante quieres que los datos se compartan entre todo el equipo

Necesitarás un backend. La opción más sencilla y gratuita para un proyecto
así es **Firebase (Firestore)**:

1. Crea un proyecto gratuito en https://console.firebase.google.com
2. Activa Firestore (modo producción o prueba).
3. Añade el SDK de Firebase a `index.html` y sustituye las funciones
   `load()` / `save()` de `js/script.js` para leer/escribir en una
   colección de Firestore en lugar de `localStorage`.

Dímelo si llegas a ese punto y te ayudo a hacer el cambio.
