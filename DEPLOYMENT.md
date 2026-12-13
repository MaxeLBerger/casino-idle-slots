# Deployment Guide

Die App wird direkt aus diesem Repository auf GitHub Pages veröffentlicht:
**https://maximilianhaak.de/casino-idle-slots/**

## Ablauf

Jeder Push auf `main` startet [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml):

1. `npm ci`
2. `npm run build` mit `NODE_ENV=production`
3. `dist/` wird als Pages-Artefakt hochgeladen und veröffentlicht

Der Workflow lässt sich auch von Hand starten (Actions, "Deploy to GitHub Pages", "Run workflow").

## Basispfad

Die Seite liegt in einem Unterverzeichnis, das dem Repo-Namen entspricht. `vite.config.ts` setzt ihn für den Produktions-Build:

```typescript
base: process.env.NODE_ENV === 'production' ? '/casino-idle-slots/' : '/'
```

Wird das Repo umbenannt, muss dieser Wert mitgeändert werden. Bilder laufen über `getAssetPath()` oder `AssetImage`, sonst fehlt ihnen in Produktion der Basispfad.

## Lokal prüfen

```powershell
$env:NODE_ENV = 'production'
npm run build
npm run preview
```

## Fehlersuche

- **Leere Seite oder 404 bei Assets:** Stimmt `base` mit dem Repo-Namen überein?
- **Änderungen nicht sichtbar:** Ist der letzte Lauf von "Deploy to GitHub Pages" grün? Danach Hard Refresh (Ctrl+Shift+R), Pages cached bis zu 10 Minuten.
- **Einzelnes Bild fehlt:** Stimmen Dateiname (inklusive Groß- und Kleinschreibung) und Verwendung von `getAssetPath()` oder `AssetImage`?
