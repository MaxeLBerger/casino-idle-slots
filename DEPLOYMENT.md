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

## Eigene Adresse auf Cloudflare Pages (Ziel: casino-idle-slots.nogames32.com)

Noch nicht eingerichtet. Dafür nötig (Handgriffe im Cloudflare-Konto, nicht im Repo):

1. Pages-Projekt aus diesem Repo anlegen, Build-Befehl `npm run build`, Ausgabe `dist`.
2. Umgebungsvariablen: `NODE_ENV=production`, `VITE_BASE=/` (Wurzel statt `/casino-idle-slots/`), optional `VITE_SUPABASE_URL` und `VITE_SUPABASE_ANON_KEY`.
3. Eigene Domain `casino-idle-slots.nogames32.com` am Projekt hinterlegen (CNAME in der Zone `nogames32.com`).
4. `public/_headers` setzt `frame-ancestors` für `nogames32.com`, `www.nogames32.com` und `http://localhost:5320`. GitHub Pages kann keine eigenen Header senden, dort lässt sich das Einbetten nicht einschränken.
5. Bei Supabase die neue Adresse unter Auth, Redirect-URLs eintragen.

Der GitHub-Pages-Workflow kann danach bleiben oder entfallen.

## Einbetten im Portal

- Ohne Supabase-Schlüssel läuft das Spiel im Demo-Modus: kein Login, Spielstand in `localStorage` der eigenen Herkunft.
- GitHub-OAuth lässt sich nicht im iframe öffnen (GitHub verbietet Framing). Die Anmeldung muss dann in einem Popup oder Top-Level-Fenster laufen.
