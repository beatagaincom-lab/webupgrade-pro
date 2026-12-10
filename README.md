# WebUpgrade Pro

Übergabe der Überarbeitung vom 10. Dezember 2026. Statische Website mit neuer Positionierung, interaktiver Beispieldemo und kurzem Erklärfilm. Ein produktiver KI-Zugang für Kunden ist in diesem Repository nicht eingerichtet.

## Angebot und Preise

**Ihre Website. Ihre Kontrolle. Mit KI selbst weiterentwickeln.**

Das Angebot verbindet einen professionellen Webauftritt mit eigenen Zugängen, nachvollziehbaren Betriebskosten und einem verständlichen Weg, Inhalte mit KI selbst zu bearbeiten. Persönliche Unterstützung bleibt nach Bedarf buchbar. Es gibt kein verpflichtendes monatliches Betreuungsabo bei WebUpgrade.

Die bestehenden Einstiegspreise bleiben erhalten:

| Website-Arbeit | Einstiegspreis |
| --- | --- |
| Bestehende Website auffrischen | ab CHF 490 |
| Website modernisieren | ab CHF 990 |

Diese Preise sind kein pauschales Komplettpaket mit sämtlichen KI-Funktionen. **KI-Werkzeug, Einrichtung, Einführung, enthaltene Änderungen, Funktionen und Gesamtpreis müssen vor Beginn separat und verbindlich in der Offerte beschrieben werden.** Hosting, Domain und Drittanbieterkosten sind nicht pauschal enthalten.

## Kundenworkflow, der je Projekt eingerichtet werden muss

1. Domain, Hosting und Codeverwaltung liegen in den Konten des Kunden. Das Kundenrepository enthält den übergebenen Website-Code und seine Versionsgeschichte. Anbieter, Zuständigkeiten und Tarife werden dokumentiert.
2. Einen passenden Bearbeitungsweg mit ChatGPT/Codex oder Claude Code einrichten. Kontozugang, Berechtigungen und mögliche KI-Kosten klären. Die Website erhält dadurch nicht automatisch einen Besucher-Chatbot.
3. Änderungen zunächst als getrennten Entwurf beziehungsweise Branch vorbereiten. Eine Vorschau zeigt das Ergebnis, bevor die veröffentlichte Version verändert wird.
4. Der Kunde prüft und gibt die Änderung frei. Erst danach folgt die Veröffentlichung. Freigegebener Stand und zugehörige Version bleiben nachvollziehbar.
5. Eine typische Änderung und das Zurücksetzen gemeinsam üben. Anleitung, Zugänge und Kostenübersicht übergeben. Codehistorie ersetzt keine Sicherung zusätzlicher Datenbanken oder Inhalte in externen Diensten.

Das ist das zu liefernde Servicekonzept. Die Marketing-Demo richtet diese Infrastruktur nicht ein.

## Was die Website tatsächlich enthält

- **Interaktive Demo:** Drei vorbereitete Szenarien für den erfundenen Betrieb «Atelier Nord». Die Schlusszeit lässt sich von 09.01 bis 23.59 Uhr wählen. Vorschau, Vergleich, Demo-Freigabe und Rücknahme laufen lokal im Browser. Keine KI-Verbindung, Datensendung oder echte Veröffentlichung. Der optionale 20-Sekunden-Ablauf ist pausierbar.
- **Erklärfilm:** `assets/website-control.mp4`, 28 Sekunden, stumm, mit eingeblendeten Texten. Poster, deutsche Textspur und ein lesbares Transkript ergänzen ihn. Ein gestalteter Beispielablauf, keine Aufnahme einer produktiven Kundenintegration.
- **Kontaktformular:** Netlify-Formular `analyse-lead`. Der JavaScript-Versand ist nur über HTTPS auf `webupgradepro.ch`, `www.webupgradepro.ch` und `webupgradepro.netlify.app` freigeschaltet. Andere Hosts zeigen einen Vorschauhinweis. Netlify-Formularerkennung und Benachrichtigungen müssen im zugehörigen Projekt stimmen. **Eine tatsächliche Zustellung wurde nicht getestet.** Der native Formularfallback ohne JavaScript bleibt vorhanden und hängt vom Hosting ab.

## Lokal bearbeiten und bauen

Node.js mit npm genügt für den statischen Build; keine Laufzeitbibliotheken erforderlich.

```sh
npm run dev
```

Lokale Vorschau auf `http://localhost:3000`. Ein anderer Port kann über `PORT` gesetzt werden. Der Vorschau-Server verarbeitet ausschliesslich GET und HEAD und nimmt keine Formularanfragen entgegen.

```sh
npm run check
npm run build
```

`check` prüft die JavaScript-Syntax. `scripts/build.mjs` erzeugt `dist/` aus den Quelldateien. `netlify.toml` verwendet `npm run build` und veröffentlicht bei einem konfigurierten Deployment `dist/`. **Quelldateien bearbeiten, nicht `dist/`.** Der Build allein veröffentlicht nichts.

| Änderung | Datei |
| --- | --- |
| Texte, Preise, FAQ, Kontaktangaben, Seitenfolge | `index.html` |
| Gestaltung und Navigation | `assets/main.css`, `assets/main.js` |
| Demo-Markup | Abschnitt `#ownership-demo` in `index.html` |
| Demo-Verhalten und Gestaltung | `assets/ownership-demo.js`, `assets/ownership-demo.css` |
| Formularprüfung und erlaubte Versandhosts | `assets/contact.js` |
| Projektbeispiele und weitere Seiten | `beispiele.html`, `systeme.html` |
| Impressum und Datenschutz | `impressum.html`, `datenschutz.html` |
| Film neu rendern | `scripts/build-explainer.py`; benötigt Python, Pillow mit WOFF2-Unterstützung und ffmpeg |
| Hosting-Ausgabe und Weiterleitungen | `scripts/build.mjs`, `netlify.toml`, `_headers`, `_redirects` |

## Hosting: korrekt versprechen

**Kein obligatorisches Agenturabo bedeutet nicht keine Betriebskosten.** Kostenloses Hosting hängt von Funktionen, Nutzung und Anbieterbedingungen ab. Domain, E-Mail, KI-Zugang, Zusatzdienste und technische Pflege können Kosten verursachen. Nicht «wartungsfrei», «immer kostenlos» oder «erst ab einer bestimmten Unternehmensgrösse kostenpflichtig» versprechen.

Für jede Offerte aktuelle Bedingungen prüfen; offizielle Ausgangspunkte:

- [Cloudflare Pages: Limits](https://developers.cloudflare.com/pages/platform/limits/): Grenzen etwa für Builds und Dateien; Pages Functions unterliegen zusätzlichen Workers-Limits.
- [Netlify: Preise und Tarifgrenzen](https://www.netlify.com/pricing/): Der kostenlose Tarif hat ein Nutzungslimit. Bei ausgeschöpftem Kontingent können Projekte pausieren. Den tatsächlich verwendeten Kontotarif prüfen.
- [Vercel Hobby: Leistungsumfang und Grenzen](https://vercel.com/docs/plans/hobby): Einen kostenlosen Tarif nicht ohne Prüfung der aktuellen Nutzungsbedingungen für ein Kundenprojekt zusagen.

Quellen geprüft am 10. Dezember 2026. Konkrete Kontingente und Preise gehören in die jeweilige Kostenübersicht, nicht als dauerhaftes Gratisversprechen in den Verkaufstext.
