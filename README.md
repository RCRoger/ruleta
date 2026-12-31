# La ruleta de la sort

Joc de taulers per dirigir una partida: selecciona una pista, descobreix lletres, gira la ruleta i controla el temps i els marcadors.

Els taulers es llegeixen de `paneles.json`, una llista d'objectes amb `pista` i `panel`. Cal servir l'aplicació per HTTP; si s'obre el fitxer directament, no es pot carregar el JSON.

## Com s'hi juga

En descobrir una consonant, el multiplicador passa al nombre d'aparicions. Si no hi és, torna a ×1; les vocals no el canvien. Els botons de cada jugador sumen el seu import multiplicat pel valor actual. La compra manual d'una vocal costa 50 € i la fallida només afecta el jugador seleccionat.

Pots carregar un tauler aleatori i triar entre un i sis jugadors. En reduir el nombre de jugadors, els noms i punts ocults es conserven fins que es tornen a mostrar.

Cada jugador té un saldo del **tauler** i un total **global**. Prem «Ha resolt» al jugador guanyador: només el seu saldo del tauler se suma al seu global, una sola vegada. Els saldos del tauler es mantenen visibles fins que se'n carrega un altre; en carregar-ne un, es descarten els saldos anteriors encara que ningú no l'hagi resolt. La fallida i la compra de vocals no afecten el global.

La partida es desa en aquest navegador i es recupera en recarregar la pàgina, amb el temporitzador aturat; «Inicia el temps» reprèn el temps restant. L'emmagatzematge és local a aquest navegador i origen, no es comparteix entre dispositius i es pot perdre si s'esborren les dades del lloc. «Reinicia la partida» demana confirmació i esborra els punts i el progrés, però conserva els noms i el nombre de jugadors. Si el navegador no permet desar o recuperar la partida, el joc ho indica.

## Vista de presentador

Obre «Vista de presentador» en una pestanya separada per veure la solució. En el mateix navegador, la vista segueix el tauler carregat al joc. En un altre dispositiu, obre `presentador.html` i selecciona el mateix número de tauler manualment; tots dos dispositius han de fer servir els mateixos taulers.

Comparteix **només la pestanya del joc**, mai tota la pantalla ni la pestanya de presentador. Aquesta separació evita mostrar la resposta a la televisió, però no protegeix el contingut: qualsevol persona amb accés a l'aplicació pot consultar els taulers.

Per fer servir un mòbil a la mateixa xarxa, inicia el contenidor com s'indica a continuació i obre `http://ADREÇA_LOCAL_DE_L_ORDINADOR:8080/presentador.html` al mòbil. Cal que la xarxa i el tallafoc permetin la connexió. L'adreça `localhost` del mòbil no apunta a l'ordinador.

## Execució

```sh
docker build -t ruleta .
docker run --rm -p 8080:80 ruleta
```

Obre `http://localhost:8080`. També pots fer servir `python -m http.server 8080` des d'aquesta carpeta. L'adreça anterior `ruleta_suerte_panel.html` redirigeix al joc.

## Comprovació

Amb Node.js 22: `node --test tests/*.test.js`.

## Imatge publicada

GitHub Actions construeix la imatge a cada push i pull request. A la branca predeterminada també la publica a `ghcr.io/rcroger/ruleta:latest`, a més d'una etiqueta amb el SHA del commit. La visibilitat del paquet es configura a GitHub Packages.
