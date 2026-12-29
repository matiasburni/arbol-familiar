# Árbol familiar Burni – Migueltorena

Sitio estático (HTML + JS, sin build) publicado con GitHub Pages.

## Estructura

- `data/family.json` — personas (`people`) y uniones (`unions`: pareja → hijos, con `certainty`).
- `data/changelog.json` — historial de versiones que se muestra en «Novedades».
- `config.js` — buzón privado de aportes (Formulario de Google).
- `index.html`, `styles.css`, `app.js` — la aplicación.

## Privacidad

Las personas con `"living": true` solo muestran nombre y parentesco. No se publican fechas, lugares,
escuelas ni domicilios de personas vivas.

## Publicar una versión nueva

1. Editar `data/family.json`.
2. Subir `version` y `updated` en `family.json` y agregar una entrada en `data/changelog.json`.
3. `git commit -am "vX.Y.Z: ..." && git tag vX.Y.Z && git push --follow-tags`

Grados de certeza: `documento`, `memorias`, `testimonio`, `hipotesis`.

## Ver en local

```bash
python3 -m http.server 8765
```
