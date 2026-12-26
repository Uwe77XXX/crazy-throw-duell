# Crazy Throw Duell · Version 0.7.0

Eigenständiges Wurf-Duell im Number-Rush-Universum. Zwei Smartphones im Querformat, zwei Spieler gleichzeitig, jeweils 100 LP. Die 15 Figuren stammen aus dem eigenen Vorgängerprojekt **Number Rush Duell 1.9.3**.

## Start auf GitHub Pages

1. Ein neues Repository auf GitHub erstellen, z. B. `crazy-throw-duell`.
2. Das ZIP-Archiv entpacken. **Alle Dateien und Ordner aus dem Archiv direkt in die Wurzelebene des neuen Repositories hochladen**, sodass `index.html`, `manifest.webmanifest`, `sw.js`, `app.js` und der Ordner `assets` direkt im Repository liegen. Keinen weiteren übergeordneten Ordner anlegen.
3. In GitHub unter **Settings → Pages** als Build-Quelle **Deploy from a branch** wählen, Branch **main**, Ordner **/ (root)**, speichern.
4. Sobald die Bereitstellung abgeschlossen ist, den von GitHub angezeigten HTTPS-Link auf beiden Smartphones öffnen. Typischer Aufbau: `https://<GitHub-Benutzername>.github.io/crazy-throw-duell/`.
5. Auf dem Android-Gerät im Browser-Menü „App installieren“ oder „Zum Startbildschirm hinzufügen“. Auf dem iPhone in Safari „Teilen → Zum Home-Bildschirm“ verwenden. Das Spiel ist vorzugsweise im Querformat zu spielen; die installierte PWA fordert Landscape an. Ob das Gerät die Orientierung erzwingt, hängt vom jeweiligen Betriebssystem und Browser ab.

**Update von einer älteren Version:** Die ZIP-Datei entpacken und die vorhandenen Dateien im bestehenden GitHub-Repository überschreiben. Es ist kein neues Repository erforderlich. Die URL bleibt gleich. Nach dem GitHub-Pages-Deployment auf beiden Geräten komplett schließen und erneut öffnen; im Menü muss V0.7.0 stehen. Alte und neue Versionen können nicht zusammen spielen.

Keine Datenbank, kein API-Key, keine Build-Pipeline, kein Node-Server erforderlich. Alle Spielbestandteile sind statische Dateien. Das bisherige Number-Rush-Repository bleibt unberührt.

## Spielmodi
- **Klassisch:** Zahlen sammeln, geheim einkaufen und in 120-Sekunden-Kampfphasen mit Gegenständen und Schilden kämpfen. Standard-Test-Wattebausch mit 0 LP ist immer kostenlos und ohne Nachladezeit verfügbar.
- **Schnellduell:** Kein Zahlenspiel, kein Shop, keine Schilde, keine Spezialgegenstände. Beide starten mit 100 LP und unbegrenzt vielen kostenlosen Wattebauschen mit 1–5 LP Schaden je nach Genauigkeit und Wurfstärke. Um reines Dauerklicken zu vermeiden, beträgt die Nachladezeit hier 1 Sekunde. Nach einem gemeinsamen Startbriefing und 3‑2‑1-Countdown beginnt das Duell direkt. Es gibt kein Zeitlimit und keine Nachschubphasen. Der Sieger ist der Spieler, der den Gegner zuerst auf 0 LP bringt. Der Wind ändert sich alle 8–12 Sekunden zwischen −5 und +5 m/s, jeweils mit einer deutlichen Änderung. Der Windwechsel ist per Countdown angekündigt und auf beiden Geräten synchron. Bereits fliegende Geschosse behalten den beim Abwurf gültigen Wind. Nach jedem bestätigten Wurf werden die Regler auf 45° Wurfwinkel und 55 % Wurfstärke gesetzt; der nächste Wurf muss erneut gezielt werden. Der klassische Modus behält seine ursprünglich festen Wurfbedingungen innerhalb einer Kampfphase.

Im Hauptmenü können beide Varianten für Bot-Training oder Multiplayer gewählt werden. Im Multiplayer-Lobbyfenster kann der Raumersteller die Auswahl nochmals festlegen; der Gast übernimmt den gewählten Spielmodus automatisch über den Host.

## Multiplayer

### Option A — einfacher sechsstelliger Raumcode (empfohlen)

- Beide Geräte öffnen die gleiche App-Version, möglichst im gleichen WLAN oder im Hotspot eines der beiden Geräte.
- Auf Handy 1 **2 Handys → Raumcode → Raum erstellen** wählen.
- Auf Handy 2 **2 Handys → Raumcode → Code eingeben → Beitreten**.
- Nach erfolgreicher Verbindung erscheint das Startbriefing. Sobald beide bereit sind, startet der Countdown zur Kapitaljagd (klassisch) bzw. direkt zum Kampf (Schnellduell).

Der Raumcode verwendet die externe, öffentliche PeerJS-Signalisierung (PeerJS 1.5.5 wird von unpkg geladen). Eine Internetverbindung ist für den Aufbau erforderlich. Die eigentlichen Spielaktionen werden über einen WebRTC-Datenkanal ausgetauscht, nicht über eine Spiel-Datenbank. Der öffentliche Dienst ist nicht garantiert verfügbar; unterschiedliche Netze, restriktive Router oder Firewalls können eine direkte Verbindung verhindern. Es ist kein eigener TURN-Relay eingerichtet.

### Option B — lokales WLAN/Hotspot, ohne Signalisierungsserver

- Die App zunächst auf beiden Geräten online öffnen bzw. installieren, damit die statischen Dateien im Offline-Cache liegen.
- Beide Geräte im selben WLAN oder Hotspot anmelden. Gastnetzwerke mit Client-Isolation müssen vermieden werden.
- **2 Handys → Lokal / Hotspot** auf beiden Geräten wählen.
- Handy 1 erstellt eine Einladung; den langen Code an Handy 2 kopieren/teilen.
- Handy 2 fügt die Einladung ein und erstellt eine Antwort; dieser Antwortcode geht zurück an Handy 1.
- Handy 1 fügt die Antwort ein und bestätigt „Verbinden“.

Diese Option benötigt für die Signalisierung keinen Server und keinen STUN/TURN-Dienst. Sie setzt lokal erreichbare WebRTC-ICE-Kandidaten voraus. Der Austausch der Codes läuft manuell, nicht per Bluetooth. Die Kopplung kann insbesondere bei mobilen Browsern, mDNS- oder WLAN-Client-Isolation scheitern.

### Wiederverbindung

Der Host berechnet den Kampf verbindlich. Bei erkanntem Verbindungsabbruch pausiert das Spiel. Im Raumcode-Modus versucht der Gast die Verbindung automatisch neu aufzubauen, solange der Host-Raum und dieselbe App-Sitzung bestehen. Ein Neuladen oder endgültiges Schließen verliert das laufende Duell. Lokale Verbindungen können sich von einer vorübergehenden Unterbrechung erholen; nach endgültigem Abbruch neu koppeln. Der Browser-Wake-Lock wird während des Duells angefordert (sofern verfügbar). Eine PWA kann Home-Geste, erzwungenes Sperren und Systemunterbrechungen nicht vollständig verhindern.

## Regeln

### Start und Kapitaljagd
- Vor dem ersten Spiel sehen beide Spieler eine kurze Einführung und bestätigen ihre Bereitschaft.
- Vor jeder Kapitaljagd läuft ein host-synchronisierter Countdown von 3 Sekunden, auch beim Nachschub. Vor Ablauf sind keine Zahlenklicks möglich.
- 30 Sekunden, positives Zahlenfeld antippen, negative Zahlen vermeiden. Haptisches Feedback ist standardmäßig aktiv (kurz bei positiven, doppelt bei negativen Zahlen); im Hauptmenü separat abschaltbar. Vibration ist abhängig von der Browser-Unterstützung, insbesondere iOS Safari bietet dafür in der Regel keine Web-Vibration.
- Das Feld enthält 60 Werte von −15 bis +20, Wechsel nach jeweils 3 Sekunden. Beide Spieler erhalten dasselbe Feld. 
- Ein erspielter Punkt entspricht exakt einem Einkaufspunkt (P). Es gibt keine Umrechnung und keine Rundung. Das bisherige Guthaben bleibt erhalten.
- Der bisherige Mindestbetrag bleibt proportional erhalten: Unter 320 erspielten P wird das Rundenergebnis durch einen separat ausgewiesenen Mindestbudget-Bonus auf 320 P aufgestockt. Beispiel: 250 erspielt + 70 Bonus + 50 Rest = 370 P. Über 320 P gibt es keinen Bonus. Die laufende Kapitaljagd und der Shop zeigen die Aufschlüsselung.

### Shop
- Kein Zeitlimit – die Kampfphase startet erst, wenn beide Spieler „Bereit für Kampf“ bestätigen. Der Status zeigt, wie viele Spieler bereit sind.
- Wurf-, Verteidigungs- und Spezialgegenstände; + kaufen, − gibt nur Einkäufe der aktuellen Phase zurück.
- Die Inventare und das Guthaben bleiben vor dem Gegner geheim.
- Die Preise wurden gegenüber V0.3 um den Faktor 8 skaliert, um die Balance beizubehalten (z.B. Tomate 24 P, Stinkesocke 40 P, Kokosnuss 64 P, Holzschild 80 P). Rund 800 P sollen ungefähr 15–25 Würfe inklusive Schutz ermöglichen. Preise bleiben Testwerte.
- Nicht ausgegebenes Guthaben und Restinventar bleiben im nächsten Shop erhalten.

### Kampf
- Beide 100 LP zum Start des gesamten Duells. Wurfphasen dauern **120 Sekunden**.
- Zielwinkel 15–75°, Wurfstärke 10–100 %; Schwerkraft, Distanz (28–64 m) und Wind wirken auf jedes Geschoss unterschiedlich.
- Die eigene Figur wird immer links angezeigt. Der Windpfeil ist auf die jeweilige Blickrichtung gespiegelt. Ein grober Zielkorridor (minimale und maximale geschätzte Flugbahn, gelb markierter Landebereich) passt sich in Echtzeit an Gegenstand, Winkel, Wurfstärke und Wind an. Die Markierung beruht auf einer absichtlich groben Leistungsspanne, ohne Hindernisse; die wirkliche Wurfphysik bleibt unverändert. Die Zielhilfe zeigt dagegen die exakte ungehinderte Flugkurve.
- Gegenstand wählen, Winkel/Power einstellen und werfen. Alle Regler, das Inventar und der Wurfbutton befinden sich als integrierte Bedienfelder direkt unten in der Arena. Nachladezeit gilt global pro Spieler für Schadenswürfe, damit ein Wechsel des Gegenstands sie nicht umgeht. Der harmlose Standard-Testwurf ist davon ausgenommen.
- Die maximale direkte Schadenszahl pro Gegenstand bleibt bestehen. Genauigkeit wird aus der kleinsten normierten Entfernung der Flugbahn zur Figurenmitte berechnet. Randtreffer erreichen ca. 30 % des Stärkeschadens, sehr mittige Treffer 100 %. Wurfstärke multipliziert diesen Schaden mit einem Faktor von 55 % (10 % Wurfstärke) bis 100 % (ab 85 % Wurfstärke), gerundet auf ganze LP; echte Treffer ziehen mindestens 1 LP ab. Am Wurfknopf steht der bei der gewählten Stärke maximal mögliche direkte Schaden. Ein kleiner Zielkreis markiert die Mitte der gegnerischen Trefferfläche. Trefferfeedback nennt den tatsächlichen Abzug und die Treffergüte. Auch Schildschaden sowie zusätzliche Folgeschäden der Stinkesocke (max. +4) und des Bienenglases (max. +8) werden abgestuft. Ziegelstein behält den Schildbonus, Banane ihren Rutscheffekt. Testwürfe bleiben schadensfrei.
- Ein Schutzgegenstand hat eigene HP, absorbiert eingehende Würfe und kann überworfen werden. Überschüssiger Schaden wird an LP weitergegeben. Der nächste Schild kann erst aufgestellt werden, nachdem der aktive Schild zerstört ist. Schild-HP bleiben über den Nachkauf erhalten.
- Standard-Test-Wattebausch: immer auswählbar, kostenlos, unendlich, ohne Nachladezeit und ohne Schaden. Testwürfe sind nur für den Werfer sichtbar, melden Treffer an Figur/Schild oder die ungefähre Wurfdistanz bei einem Fehlschuss. Sie zählen nicht als Angriffe, verbrauchen keine Zielhilfe und verändern die Nachladezeit gekaufter Waffen nicht.
- Normaler kaufbarer Wattebausch: 8 P, bis 5 LP Schaden, nur 1 Sekunde Nachladezeit.
- Notfall-Wattebausch: bei völlig leerem Wurfinventar kostenlos, bis 2 LP, weiterhin 8 Sekunden Nachladezeit.
- Spezial: Zielhilfe zeigt beim nächsten Wurf die exakte Flugkurve statt des normalen groben Korridors; Reparatur stellt bis zu 25 Schild-HP wieder her.
- Nach 120 Sekunden sind keine neuen Würfe zulässig, bereits fliegende Geschosse und laufende Folgeschäden werden noch ausgewertet. Anschließend folgt wieder ein 3-Sekunden-Countdown zur Kapitaljagd.
- Kein LP-Heilen zwischen den Runden. Wer 0 LP hat, verliert; bei tödlichen Treffern im gleichen Simulationsschritt endet das Spiel unentschieden.
- Training gegen einen Bot funktioniert ohne Multiplayer und nach dem ersten Laden auch offline.

## Technische Struktur

| Datei | Zweck |
|---|---|
| index.html, style.css | Oberfläche für Smartphone, Tablet und Desktop |
| avatars.js | Figuren aus Number Rush Duell 1.9.3 |
| engine.js | Spielregeln, Shop, Host-Validierung, physikalische Simulation |
| app.js | Spieloberfläche, Animation, Bot-Modus, Multiplayer-Steuerung |
| net.js | PeerJS-Raumcode und WebRTC-Kopplung |
| manifest.webmanifest, sw.js | Installierbare PWA und Offline-Cache |
| tests/engine.test.js | Automatisierte Regeltests mit der Node-Test-API |

Die Host-Simulation nutzt einen festen 60-Hz-Simulationsschritt; Gast erhält autorisierte Ansichten des Spielstands, private Shop-Daten des Gegners werden nicht übertragen. Ein manipulierter Host ist in einer direkten Zweispieler-PWA nicht kryptografisch gegen Cheating abgesichert. Es werden keine Profile an eine Datenbank gesendet. Der Name und gewählte Avatar bleiben lokal auf dem Gerät gespeichert; Name und Avatar werden im Duell an den Mitspieler gesendet. Der externe PeerJS-Dienst dient dem Aufbau der Raumcode-Verbindung und erhält die dafür notwendigen Verbindungsdaten.

## Lokal testen (optional)

In der Repository-Wurzel:
```bash
python3 -m http.server 8080
```
Dann `http://localhost:8080` öffnen. Kein direkter Dateiaufruf via file://, da ES-Module und Service Worker einen Webserver benötigen.

Regeltests: `npm test` (Node.js 18 oder neuer; keine Paketinstallation erforderlich).

## Versionsstand und Grenzen

Spielbare siebte Version, bewusst noch ohne globale Rangliste, Konten, weitere Arenen, Kollision zwischen Geschossen, wechselnde Position während einer Kampfphase, echte Bluetooth-Direktkopplung oder native Apps. Bumerang ist aktuell ein stabiler Wurfgegenstand, ohne Rückkehrmechanik. Die Preisbalance muss anhand realer 2-Minuten-Spiele getestet werden. Die automatisierten Tests prüfen die Spielregeln; die konkrete Netzwerkkompatibilität mit zwei echten Smartphones (Android/iOS) und der öffentlichen PeerJS-Infrastruktur muss nach dem GitHub-Upload überprüft werden.

Bei späteren Updates nach Änderungen an den App-Dateien die Versionsnummer in `engine.js` und `package.json` sowie den Cache-Namen in `sw.js` erhöhen. Beide Geräte müssen dieselbe Version geladen haben.
