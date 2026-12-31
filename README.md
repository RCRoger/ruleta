# La ruleta de la suerte

Juego de paneles para dirigir una partida: selecciona una pista, descubre letras, gira la ruleta y controla el tiempo y los marcadores. Las puntuaciones se ajustan manualmente, también en caso de quiebra.

Los paneles se leen de `paneles.json`, con una lista de objetos que contienen `pista` y `panel`. Es necesario servir la aplicación por HTTP; abrir el archivo directamente no permite cargar el JSON.

## Ejecutar

```sh
docker build -t ruleta .
docker run --rm -p 8080:80 ruleta
```

Abre `http://localhost:8080`. También puedes usar `python -m http.server 8080` desde esta carpeta. La URL anterior de `ruleta_suerte_panel.html` redirige al juego.

## Comprobar

Con Node.js 22: `node --test tests/game.test.js`.

## Imagen publicada

GitHub Actions construye la imagen en cada push y pull request. En la rama predeterminada también la publica en `ghcr.io/rcroger/ruleta:latest`, además de una etiqueta con el SHA del commit. La visibilidad del paquete se configura en GitHub Packages.
