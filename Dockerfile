FROM nginx:1.27-alpine
COPY index.html ruleta_suerte_panel.html ruleta_suerte_panel.js presentador.html presentador.js game-logic.js styles.css paneles.json /usr/share/nginx/html/
EXPOSE 80
