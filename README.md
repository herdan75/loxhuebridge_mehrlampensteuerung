# loxHueBridge Mehrlampensteuerung 🇦🇹

**loxHueBridge** ist eine bidirektionale Schnittstelle zwischen dem **Loxone Miniserver**, der **Philips Hue Bridge (V2 / API)** und optional **MQTT**.

Dieser Fork erweitert loxHueBridge um eine **gruppierte Mehrlampensynchronisierung pro Lampe**, einen **Effekt-Fallback für Hue Gruppen/Räume/Zonen** und behebt das **robuste SSE/EventStream Parsing** bei großen Hue Events.

Sie ermöglicht eine extrem schnelle, lokale Steuerung ohne Cloud-Verzögerung und nutzt die moderne Hue Event-Schnittstelle (SSE), um Statusänderungen in Echtzeit an Loxone (UDP) und MQTT Broker zurückzumelden.

> Fork: https://github.com/herdan75/loxhuebridge_mehrlampensteuerung

---

## 🚀 Features V2.5.19-dev Mehrlampensteuerung

`main` bleibt bei `2.5.15`. `develop` enthält zusätzlich die einstellbare Übergangszeit pro Lampe und die Netzstart-Nachkontrolle.

### Änderungen in 2.5.19-dev

- Bleibt ein Lampenteil nach der ersten Kaltstartkorrektur dunkel, sendet die Bridge den Sollwert nur dann ein letztes Mal, wenn Hue beim erneuten Auslesen **AN und genau 0 %** bestätigt. Ein neuer Schalt- oder Dimmbefehl hat Vorrang, auch in der Warteschlange. Die Anlaufwartezeit bleibt unverändert.
- **Kaltstart prüfen:** `docker logs --since 15m loxhuebridge 2>&1 | grep 'Netzstart-Nachkontrolle'` zeigt die betroffenen Lampen. `Korrektur 2 angefordert` bedeutet, dass die Bridge den letzten Versuch anstößt. `Korrektur 2 bestätigt` bedeutet, dass der von Hue gelesene Wert zum Sollwert passt. Meldet Hue vorher bereits eine positive Helligkeit oder AUS, entfällt die weitere Korrektur.

### Änderungen in 2.5.18-dev

- Meldet eine netzgeschaltete Lampe kurz nach einem bestätigten Kaltstart wieder 0 %, prüft die Bridge den betroffenen Teil. Bestätigt Hue beim Nachlesen **AN und 0 %**, kann die Bridge dessen angeforderte Helligkeit einmal erneut senden. Eine bereits erfolgte frühe Korrektur wird nicht wiederholt.
- **Kaltstart prüfen:** `docker logs --since 15m loxhuebridge 2>&1 | grep 'Netzstart-Nachkontrolle'` zeigt den Lampennamen. `Späte 0 % bestätigt` kennzeichnet die angeforderte Korrektur nach einem späten Rückfall, nicht die Bestätigung ihrer Ausführung. Die separate temporäre Diagnose ist dafür nicht nötig.

### Änderungen in 2.5.17-dev

- Meldet Hue beim Netzstart einen Kommunikationsfehler, prüft die Bridge die betroffenen netzgeschalteten Lampenteile nach. Sie korrigiert nur Teile, deren gemeldeter Zustand vom Soll abweicht, jeweils höchstens einmal. Der erste Einschaltbefehl wird nicht verzögert.
- **Kaltstart prüfen:** Nach dem Einschalten die gemeldete Helligkeit jedes Teils mit seinem Szenenwert vergleichen. Im Protokoll steht bei einer angeforderten Korrektur `Netzstart-Nachkontrolle` mit dem Lampennamen. Stimmen die Werte, bleibt das Protokoll an dieser Stelle still. Neue Schalt- oder Dimmbefehle haben Vorrang.

### Änderungen in 2.5.16-dev

- Optionale **Übergangszeit (ms)** in den Gerätedetails jeder einzelnen Lampe: leer übernimmt die globale Einstellung, `0` ist ein eigener sofortiger Übergang, `1–60000` ist die individuelle Dauer.
- Funktioniert mit normalen Einzelbefehlen und Multi-Sync. Andere Lampen behalten ihre Einstellungen und warten nicht auf das Ende des Übergangs. **Dynamics ignorieren** hat weiterhin Vorrang.
- Netzstart und Zustandsprüfung berücksichtigen die wirksame Übergangszeit. Native Hue-Gruppenbefehle werden nicht aufgeteilt; ihre Übergänge werden nicht vorzeitig durch die Netzstart-Prüfung unterbrochen.
- Bestehende Zuordnungen und Backups ohne eigenen Wert bleiben bei der globalen Einstellung. Validierung und Speichern unterscheiden ausdrücklich zwischen leer und `0`.

### Änderungen in 2.5.15

- Die sechs npm-Audit-Meldungen des bisherigen `main` sind durch kompatible Sicherheitsupdates behoben: Express 4.22.3, body-parser 1.20.9, follow-redirects 1.16.3, ip-address 10.7.4, proxy-addr 2.0.8 und qs 6.17.1. Der Branch-Abgleich führt keine zusätzliche Lampenlogik gegenüber `2.5.15-dev` ein.

- Abhängigkeiten sicherheitsaktualisiert; komprimierte JSON-Anfragen werden abgelehnt. Normale Loxone-Steuerpfade und JSON-Backups bleiben unverändert nutzbar.
- Konfiguration und Backups werden auf Datentypen, Wertebereiche, Zugriffsschutz und Gruppen geprüft. Reservierte Objektnamen sind als Gerätekennung ausgeschlossen; Statusdaten verwenden geschützte Wörterbücher.
- Native Hue-Gruppenbefehle halten auch bei 429-Wiederholungen mindestens eine Sekunde Abstand ein. Bestehende Einzellicht-, Cluster- und globale Raten bleiben erhalten.
- Netzstart und normale Zustandsprüfung übernehmen gelesene Istwerte ins Dashboard. Neuere SSE-Berichte, überholende Befehle und jüngere Abfrageergebnisse haben Vorrang.
- Ausschalten einer netzgeschalteten Lampe wird bei vorübergehenden Fehlern begrenzt wiederholt: höchstens drei Versuche in maximal drei Sekunden, ohne Anlaufwartezeit.
- Gerätedetails zeigen den laufend aktualisierten Status und sperren paralleles Speichern. Die Zuverlässigkeitsdiagnose aktualisiert lokale Zähler alle zwei Sekunden mit Zeitstempel, ohne zusätzliche Hue-Abfragen.
- Backups werden als JSON-Datei mit Zeitstempel heruntergeladen, statt die Dashboard-Seite zu ersetzen.

### Änderungen in 2.5.14-dev

- Netzgeschaltete Lampen können pro Gerät gekennzeichnet werden: sofortiger Erstversuch, optionale Anlaufwartezeit und begrenzter Wiederanlauf nur für diese Lampe.
- Wartezeiten und Netzstart-Timeouts blockieren die normale Befehlswarteschlange nicht. Ein Netzstart-PUT darf neben einem normalen PUT laufen; sämtliche Starts bleiben global ratenbegrenzt. Native Hue-Gruppen bleiben Gruppenbefehle.
- Nachlesen/Wiederholen greift auch bei vorübergehend fehlgeschlagenem Erstbefehl. Null-Übergänge werden für dimmbare Werte ausdrücklich als `dynamics.duration: 0` gesendet; HTTPS-Verbindungen werden wiederverwendet.
- Diagnose zeigt Netzstartstatus, Versuche und Anfragenfehler; erfolgreiche Zustandsabfragen zählen als Bestätigung. Korrekturen werden erst beim tatsächlichen Sendeversuch gezählt.
- Sicherheitsaktualisierungen der indirekten Abhängigkeiten `proxy-addr` und `ip-address`.

### Weiterhin enthalten

- Zugriffsschutz bleibt bei unvollständiger Einrichtung wirksam; gespeicherte Texte werden sicher dargestellt.
- Neuere Anforderungen gewinnen auch bei überlappenden Hue-Gruppen, verzögerter Mitgliederauflösung und Retries. Der gemeinsame Scheduler und die fünf Multi-Sync-Gruppen bleiben erhalten.
- Wirksame Cluster-/Batch-Pausen, Befehlsdiagnose ohne Feld-Mehrfachzählung, geräteweite Batterieupdates und RAM-Fallback bei laufenden Log-Datenbankfehlern.
- Exakte Zahlenfelder, getrennte Speicheraktionen, Schutz vor versehentlichem Verwerfen, mobile Diagnosetabellen und Tastaturbedienung.

### Neu in diesem Fork

* **Mehrlampensynchronisierung pro Lampe:** Einzelne Hue-Lampen können gezielt in einen gemeinsamen Sammel-/Batch-Ablauf aufgenommen werden.
* **Multi-Sync Gruppen A-E:** Lampen können einer von fünf neutralen Gruppen zugeordnet werden, z. B. für Wohnzimmer, Büro oder Küche.
* **Manuelle Ablauf-Cluster:** Innerhalb einer Multi-Sync-Gruppe können optisch zusammengehörige Lampen enger geplant werden, z. B. Deckenlampe top/bottom, Stehlampe oben/mitte/unten, TV oder Buddha.
* **Freie Gruppennamen:** Gruppe A-E können im Systembereich individuell benannt werden.
* **Eigene Einstellungen pro Gruppe:** Sammelfenster, Batchgröße, Batch-Pause, Lichtbefehle/s, Abstand innerhalb Ablauf-Cluster und Timing-Test sind pro Gruppe separat einstellbar.
* **Globale Bridge-Sicherheitsgrenze:** `Max. Bridge-Befehle/s` begrenzt die Gesamtlast über alle Gruppen hinweg, falls mehrere Räume gleichzeitig schalten.
* **Hue Effekt-Fallback für Gruppen/Räume/Zonen:** Effektbefehle wie `candle`, `fire`/`fireplace`, `prism`, `sparkle`, `opal`, `glisten`, `noeffect` und `sunrise` werden bei Hue Gruppen/Räumen/Zonen intern auf die enthaltenen einzelnen Hue-Lampen verteilt.
* **Multi-Sync Timing auch für Gruppen-Effekte:** Wenn enthaltene Lampen einer loxHueBridge Gruppe A-E zugeordnet sind, werden deren Timing-/Rate-Einstellungen auch beim Effekt-Fallback verwendet.
* **Direkte Multi-Sync Effektziele:** loxHueBridge Gruppen können direkt per URL angesprochen werden, z. B. `/gruppe_a/candle`, `/group_b/fire` oder über den frei vergebenen Gruppennamen.
* **Alles-Effekt:** `/all/candle`, `/alles/fire` und `/all/sunrise/30` verteilen Effekte auf alle einzeln gemappten Hue-Lampen.
* **Einstellbarer EventStream Watchdog:** Der Neustart bei ausbleibenden Hue Events ist global einstellbar. Standard ist 10 Minuten, damit ruhige Installationen nicht alle 60-90 Sekunden neu verbinden.
* **Sync-Offset pro Lampe:** Jede Lampe kann zeitlich feinjustiert werden.
    * negativer Offset = früher senden
    * positiver Offset = später senden
    * sinnvoller Bereich: ca. -500 ms bis +1000 ms
* **Sammelfenster für gleichzeitige Szenen:** Mehrere Loxone-Kommandos werden kurz gesammelt und dann gebündelt an die Hue Bridge gesendet.
* **Batch-Steuerung:** Lampen werden in logischen Blöcken geplant. Normale Befehle laufen seriell; ein Netzstart-PUT darf überlappen. Die globale Rate gilt auch innerhalb von Clustern, für Effekte und Wiederholungen.
* **Einstellbares Hue-Limit:** Die maximale Anzahl Lichtbefehle pro Sekunde kann angepasst werden, um je nach Lampenanzahl das schnellste stabile Limit der eigenen Bridge zu finden.
* **Timing-Test im UI:** Gemeinsame Berechnung mit dem Backend für Lampenanzahl, Mindestabstände, Reihenfolge und Planrate. Keine Messung der tatsächlichen Lampenreaktion.
* **Gemeinsame Warteschlange:** Alle Hue-PUTs laufen durch denselben Scheduler und die globale Begrenzung. Multi-Sync-Lampen verwenden ihren Gruppen-/Cluster-Zeitplan; normale Einzel- und Gruppenbefehle ihre reguläre Drosselung.
* **Robuster SSE/EventStream Parser:** Behebt sporadische Fehler wie:
    * `Unexpected end of JSON input`
    * `Unterminated string in JSON`
    * `Expected double-quoted property name in JSON`
* **UTF-8-sicherer EventStream:** Der SSE-Puffer nutzt einen UTF-8 `StringDecoder`, damit Umlaute und andere Mehrbyte-Zeichen an TCP-Chunk-Grenzen nicht beschädigt werden.
* **Zuverlässigkeitsdiagnose pro Lampe:** Der Diagnose-Tab zählt Befehle, Bestätigungen, Widersprüche, Nachsteuerungen und Hue `communication_error`-Meldungen pro einzelner Lampe.
* **Optionale Funkmaßnahmen pro Lampe:** Für problematische Zigbee-/Fremdhersteller-Lampen können gezielt `Zustand nachlesen`, `Einschalten aufteilen` oder `Befehl wiederholen` aktiviert werden.
* **Robustere Hue-Ressourcenladung:** Geräteliste und Initial-Sync bleiben teilweise nutzbar, wenn ein einzelner Hue-Endpunkt temporär fehlschlägt.
* **Sauberer Container-Shutdown:** HTTP-Server, Hue EventStream, MQTT, UDP-Socket und Logger werden beim Stoppen kontrolliert geschlossen.
* **Logrotation:** Die SQLite-Logs werden begrenzt und per WAL-Checkpoint sauber gehalten.
* **Globale Multi-Sync Feineinstellungen:** Sammelfenster, Batchgröße und Batch-Pause sind konfigurierbar.

### Bestehende Features

* **Nativer „Alles" Befehl:** Nutzt die Hue `bridge_home` API für blitzschnelles Ausschalten des gesamten Hauses.
* **Hue Effekte & Alert:** Steuere Lampen, Hue Räume/Zonen und loxHueBridge Multi-Sync-Lampen mit atmosphärischen Effekten direkt aus Loxone:
    * `/{name}/alert` → Einmaliges Blinken (Alarmmeldung, Türklingel)
    * `/{name}/candle` / `/fire` / `/fireplace` / `/prism` / `/sparkle` → Persistente Atmosphäre-Effekte
    * `/{name}/noeffect` → Effekt stoppen
    * `/{name}/sunrise/30` → 30-Sekunden Sonnenaufgang (oder beliebige Dauer)
* **Modularer Kern:** Hochperformante und wartbare Backend-Architektur durch saubere Modul-Trennung (`lib/`).
* **Smart Setup:** Automatische Suche der Hue Bridge und Pairing per Web-Interface.
* **Live Dashboard:** Echtzeit-Anzeige aller Lichter, Sensoren und Batteriestände.
* **Smart Mapping:** Einfache Zuordnung per „Klick & Wähl" mit automatischer Duplikatsfilterung bei erkannten Befehlen.
* **Erweiterter Diagnose-Tab:** Zeigt Gerätestatus, Zigbee-Konnektivität pro Gerät und eine vollständige Übersicht aller Lampen-Fähigkeiten.
* **Persistent Logging (SQLite):** Logs bleiben nach Neustarts erhalten und sind durchsuchbar.
* **SD-Card Mode:** Optional werden Logs nur im RAM gehalten. In diesem Modus wird keine `logs.db` geöffnet und kein SQLite-WAL geschrieben.
* **Backup & Restore:** Lade deine komplette Konfiguration inkl. Mappings als Backup herunter und stelle sie bei Bedarf wieder her. Zusätzlich gibt es ein Backup ohne Zugangsdaten, bei dem Hue App-Key, MQTT-Passwort und Auth-Token maskiert werden.
* **Loxone Integration:** Schalten, Dimmen, Warmweiß, RGB sowie Rückmeldungen via UDP.
* **MQTT Support:** Sendet Statusänderungen parallel an einen MQTT Broker.
* **Stabilität:** Watchdog, Queue und Rate-Limiting begrenzen die Last. Zu hohe Einstellungen oder weitere Hue-Clients können trotzdem zu Überlastung und HTTP 429 führen.
* 🎛️ **Individuelle Geräte-Steuerung:** Detaillierte Einstellungen pro Gerät direkt im UI.

---

## 📋 Voraussetzungen

* Philips Hue Bridge (V2, eckiges Modell)
* Loxone Miniserver
* Ein Server für Docker, z. B. Raspberry Pi, Synology, Unraid oder LoxBerry mit Docker
* *Nur bei manueller Installation:* Node.js 24+

---

## Hue EventStream Watchdog

loxHueBridge überwacht den Hue EventStream, damit eine hängende Verbindung automatisch neu aufgebaut wird. In ruhigen Installationen kann es aber normal sein, dass längere Zeit keine Hue Events eintreffen. Deshalb ist der Watchdog im Systembereich einstellbar.

Empfehlung:

| Einstellung | Empfehlung |
| --- | --- |
| EventStream Watchdog | 10 min |
| Bei echten Aussetzern | schrittweise reduzieren, z. B. 5 min |
| Bei sehr ruhigen Installationen | eher 10-20 min |

Ein Wert von 60-90 Sekunden ist meist zu aggressiv, weil er bei wenig Hue-Aktivität unnötige Reconnects und Initial-Syncs auslösen kann.

---

## 🛠 Installation dieses Forks mit Docker Compose

Diese Variante baut das Image direkt aus deinem lokalen Fork-Verzeichnis. Damit ist sichergestellt, dass wirklich der Code aus diesem Repository verwendet wird und nicht das Original-Image.

**Bei Installation auf LoxBerry:** Liegt das Projekt unter `/opt/loxberry`, direkt nach dem Klonen den [Ausschluss beim LoxBerry-Update](#loxberry-update-ausschluss) einrichten. Das gilt für `main` und `develop` sowie für bereits bestehende Installationen.

1. **Repository klonen:**

    ```bash
    git clone https://github.com/herdan75/loxhuebridge_mehrlampensteuerung.git
    cd loxhuebridge_mehrlampensteuerung
    ```

2. **Container bauen und starten:**

    ```bash
    docker compose up -d --build
    ```

3. **Setup öffnen:**

    ```text
    http://<DEINE-IP>:8555
    ```

Der Ordner `data` enthält deine Konfiguration (`config.json`), Mappings (`mapping.json`) und die Log-Datenbank (`logs.db`).

<a id="loxberry-update-ausschluss"></a>

### LoxBerry: Projekt vor der Update-Bereinigung schützen

Der LoxBerry-Updater gleicht sein Verzeichnis `/opt/loxberry` mit `rsync --delete` ab. Zusätzliche, nicht ausgeschlossene Programmdateien können dabei gelöscht werden. Ein Docker-Bind-Mount schützt die Dateien auf dem Host nicht vor dieser Bereinigung. Deshalb muss beispielsweise die Installation unter `/opt/loxberry/loxhuebridge_mehrlampensteuerung` ausdrücklich ausgeschlossen werden.

**Einmalig nach der Neuinstallation, spätestens vor dem nächsten LoxBerry-Update:** Als `root` in PuTTY/SSH die folgenden Befehle nacheinander ausführen. Sie ergänzen nur die benutzerdefinierte Ausschlussliste, erhalten bestehende Einträge und fügen denselben Eintrag bei erneuter Ausführung nicht doppelt hinzu.

1. Ausschlussdatei festlegen:

    ```bash
    exclude=/opt/loxberry/config/system/update-exclude.userdefined
    ```

2. Den kompletten Projektordner ausschließen:

    ```bash
    grep -qxF '/loxhuebridge_mehrlampensteuerung/' "$exclude" || printf '\n%s\n' '/loxhuebridge_mehrlampensteuerung/' >> "$exclude"
    ```

3. Eintrag kontrollieren:

    ```bash
    grep -nFx '/loxhuebridge_mehrlampensteuerung/' "$exclude"
    ```

Die Ausgabe enthält eine Zeilennummer und den Pfad, beispielsweise `6:/loxhuebridge_mehrlampensteuerung/`. **Das ist eine Ausgabe, kein weiterer Befehl.** Keine Ausgabe oder eine Fehlermeldung bedeutet, dass der Eintrag noch geprüft werden muss. Ein Neustart von LoxBerry oder Container ist nicht erforderlich.

Der Pfad in der Ausschlussliste ist relativ zu `/opt/loxberry`: Bei einem anderen Projektordner den Eintrag entsprechend anpassen, nicht den vollständigen Host-Pfad eintragen. Für Installationen außerhalb von `/opt/loxberry` ist diese Ausnahme nicht erforderlich. Nur `update-exclude.userdefined` bearbeiten, nicht `update-exclude.system`; die benutzerdefinierte Datei bleibt beim normalen Update-Abgleich erhalten.

Der Ausschluss umfasst den Projektordner einschließlich seines Unterordners `data`, aber keine separat abgelegten Daten oder Sicherungsordner. Auch die unten gezeigten Sicherungen `/opt/loxberry/loxhuebridge-backup.*` liegen außerhalb dieser Ausnahme. Wichtige Sicherungen deshalb außerhalb von `/opt/loxberry` aufbewahren, zusätzlich beispielsweise auf einem PC oder NAS. Der Ausschluss ersetzt keine Datensicherung und stellt bereits gelöschte Dateien nicht wieder her. Normale Updates von loxHueBridge mit Git und Docker bleiben unverändert möglich.

Quellen: [LoxBerry-Updater](https://github.com/mschlenstedt/Loxberry/blob/master/sbin/loxberryupdate.pl), [benutzerdefinierte Ausschlussliste](https://github.com/mschlenstedt/Loxberry/blob/master/config/system/update-exclude.userdefined), [System-Ausschlussregeln](https://github.com/mschlenstedt/Loxberry/blob/master/config/system/update-exclude.system).

### Datenordner / `DATA_DIR`

Standardmäßig nutzt die Bridge den Ordner `data` direkt im Projektverzeichnis. Der Datenordner hängt nicht vom aktuellen Startverzeichnis ab; dadurch gehen Konfiguration und Mappings nicht scheinbar verloren, wenn der Prozess aus einem anderen Pfad gestartet wird.

Optional kann ein fester Datenpfad gesetzt werden:

```yaml
environment:
  - DATA_DIR=/app/data
volumes:
  - ./data:/app/data
```

Für Docker/Portainer ist die im Beispiel gezeigte Volume-Zuordnung empfohlen, damit Konfiguration und Mappings bei Container-Neubau erhalten bleiben.

### Einmaliges Update von Versionen mit versionierter Logdatenbank

Vor dem ersten Update von einem Stand mit versionierter Logdatenbank auf 2.5.11-dev oder neuer (einschließlich 2.5.12 auf `main`) den kompletten Datenordner sichern. Ältere Git-Stände verfolgen `data/logs.db`; beim Update wird diese Datei aus Git entfernt. Konfiguration und Mapping werden nicht entfernt. Das neue Docker-Image enthält ausschließlich Anwendungscode, keine lokalen Daten oder Backups.

Für die Standardinstallation auf LoxBerry folgenden Block in Bash ausführen. Bei eigenem Volume-Pfad stattdessen diesen Datenordner sichern. Der Block bricht bei Fehlern ab; das Backup liegt außerhalb des Repositorys. Andere lokale Codeänderungen werden nicht verworfen.

```bash
(
set -e
cd /opt/loxberry/loxhuebridge_mehrlampensteuerung
docker compose stop
backup=$(mktemp -d /opt/loxberry/loxhuebridge-backup.XXXXXX)
cp -a data "$backup/data"
printf 'Datensicherung: %s\n' "$backup"
if git ls-files --error-unmatch data/logs.db >/dev/null 2>&1; then
    git restore --source=HEAD --worktree -- data/logs.db
fi
git pull --ff-only
mkdir -p data
cp -a "$backup/data/." data/
docker compose up -d --build
docker compose ps
)
```

`git pull` aktualisiert den bereits ausgewählten Branch; es wechselt nicht automatisch zwischen `main` und `develop`. Scheitert das Update, bleibt die Sicherung erhalten. Vor einem erneuten Start die gesicherten Daten zurückspielen. Die Migration wird mit einem temporären Git-Repository getestet; ein Docker-Build ist eine separate Prüfung.

---

## Main oder Develop?

Dieses Repository verwendet zwei Branches:

| Branch | Version | Zweck |
| --- | --- | --- |
| `main` | `2.5.15` | Stabiler Stand für den normalen Betrieb, einschließlich Netzstart-Behandlung, Sicherheitskorrekturen, Statusabgleich und Live-Diagnose |
| `develop` | `2.5.19-dev` | Individuelle Übergangszeit und Kaltstart-Nachkontrolle mit letztem Versuch bei erneut bestätigten 0 % |

Wenn kein Branch angegeben wird, wird normalerweise `main` installiert. Das ist die empfohlene Variante für den normalen Betrieb.

### Develop frisch installieren

Auf LoxBerry bei einem Projektpfad unter `/opt/loxberry` ebenfalls den [Update-Ausschluss](#loxberry-update-ausschluss) einrichten.

```bash
git clone -b develop https://github.com/herdan75/loxhuebridge_mehrlampensteuerung.git
cd loxhuebridge_mehrlampensteuerung
docker compose up -d --build
```

### Bestehende Installation auf develop umstellen

```bash
cd loxhuebridge_mehrlampensteuerung
git fetch
git checkout develop
git pull
docker compose down
docker compose up -d --build
```

Danach im Webinterface unter **System** prüfen:

```text
Version: 2.5.19-dev
```

### Zurück auf main

Bei einer alten Installation zunächst die oben beschriebene Datensicherung durchführen. Ein Branchwechsel allein aktualisiert keinen laufenden Container.

```bash
cd loxhuebridge_mehrlampensteuerung
git fetch origin
git checkout main
git pull --ff-only origin main
docker compose up -d --build
```

Danach zeigt **System** die Version `2.5.15` ohne `-dev` an.

---

## 🐳 docker-compose.yml für diesen Fork

```yaml
services:
  loxhuebridge:
    build:
      context: .
      dockerfile: Dockerfile
    image: loxhuebridge-mehrlampensteuerung:local
    container_name: loxhuebridge
    restart: always
    network_mode: "host"
    environment:
      - TZ=Europe/Vienna
      - DATA_DIR=/app/data
    volumes:
      - ./data:/app/data
```

---

## 🔄 Update dieses Forks

Bei einer Installation unter `/opt/loxberry` den [LoxBerry-Update-Ausschluss](#loxberry-update-ausschluss) einmalig nachtragen, falls er noch fehlt. Ein `git pull` richtet diese Ausnahme nicht automatisch ein.

Für den stabilen Branch `main`:

```bash
cd loxhuebridge_mehrlampensteuerung
git checkout main
git pull
docker compose up -d --build
```

Für den Test-/Entwicklungsbranch `develop`:

```bash
cd loxhuebridge_mehrlampensteuerung
git checkout develop
git pull
docker compose up -d --build
```

---

## 🛠 Manuelle Installation (Experten)

Falls du kein Docker nutzen möchtest, benötigst du **Node.js 24** oder neuer.

Auch ohne Docker gilt bei Installation unter `/opt/loxberry` der [LoxBerry-Update-Ausschluss](#loxberry-update-ausschluss).

```bash
git clone https://github.com/herdan75/loxhuebridge_mehrlampensteuerung.git
cd loxhuebridge_mehrlampensteuerung
npm install
node server.js
```

Optional kann eine `.env` Datei im Projektverzeichnis verwendet werden. Sie wird beim Start automatisch geladen, bevor die Konfiguration gelesen wird.

Beispiel:

```env
HUE_BRIDGE_IP=192.168.1.10
HUE_APP_KEY=dein-hue-app-key
LOXONE_IP=192.168.1.20
LOXONE_UDP_PORT=7000
DEBUG=false
HTTP_PORT=8555
LOXHUE_AUTH_TOKEN=
```

`LOXHUE_AUTH_TOKEN` bleibt als optionaler Legacy-/Umgebungszugang möglich. Empfohlen ist aber der Passwortschutz direkt im Webinterface.

### Dashboard/API-Passwortschutz

Im Tab **System** gibt es den Bereich **Sicherheit / Zugriffsschutz**. Dort kann der Schutz für Dashboard und `/api/*` aktiviert werden:

```text
[x] Dashboard/API mit Passwort schützen
Benutzername: admin
Neues Passwort: ********
Passwort wiederholen: ********
```

Das Passwort wird nicht im Klartext gespeichert, sondern als Hash in `config.json`. Loxone-Steuer-URLs wie `/wohnzimmer/50` oder `/wohnzimmer/sunrise/30` bleiben bewusst ohne Auth erreichbar, damit bestehende virtuelle Ausgänge in Loxone weiter funktionieren.

Die Passwortprüfung läuft asynchron mit höchstens zwei parallelen Berechnungen. Erfolgreiche Prüfungen werden höchstens 60 Sekunden in einem begrenzten Cache wiederverwendet; geänderte Zugangsdaten machen alte Berechtigungen ungültig. Nach zehn fehlgeschlagenen Versuchen innerhalb einer Minute wird die betreffende Quelladresse vorübergehend mit HTTP 429 gebremst. Diese HTTP-429-Antwort des Dashboards ist vom Hue-Rate-Limit im Lichtlog zu unterscheiden. Loxone-Steuerpfade bleiben davon ausgenommen.

Der Zugriffsschutz ist für das lokale Netzwerk gedacht. Die Bridge sollte trotzdem nicht direkt aus dem Internet veröffentlicht werden.

Der aktivierte Schutz gilt auch bei unvollständigen Bridge-/Loxone-Einstellungen und für den Einrichtungsassistenten. Eine leere Loxone-Adresse kann den Schutz nicht aufheben. Ein wirklich frisches Setup ohne Passwort oder Umgebungs-Token bleibt offen.

**Zugriffsschutz speichern** speichert nur diesen Bereich. **Allgemeine Einstellungen speichern** speichert die übrigen Systemwerte einschließlich MQTT. Ungespeicherte Eingaben im jeweils anderen Bereich bleiben erhalten. Beim Verlassen erscheint eine Rückfrage; nach einem Speicherfehler bleibt der Entwurf zur Korrektur erhalten.

---

## 💡 Mehrlampensynchronisierung verwenden

Die Mehrlampensynchronisierung wird **pro einzelner Hue-Lampe** aktiviert. Nur Lampen mit aktivierter Option **Mehrlampensynchronisierung** laufen bei normalen Schalt-, Dimm- und Farbwerten in den gemeinsamen Sammel-/Timing-Ablauf.

Hue Gruppen, Räume und Zonen werden bei normalen numerischen Befehlen grundsätzlich über `grouped_light` gesteuert. Ihre Mitglieder werden vorher ermittelt, damit ältere Einzelbefehle aus Puffern, Timern und Retries nicht später wieder einschalten. Bei fehlendem oder abgelaufenem Mitgliedercache ist dafür eine Ressourcenabfrage nötig; dieser erste Aufruf kann länger dauern. Unauflösbare Gruppen werden mit einem Fehler abgelehnt, statt unbekannte Mitglieder zu überschreiben.

Trifft während der Auflösung oder Wartezeit ein neuerer Befehl für ein Mitglied ein, wird kein veralteter Gruppen-PUT mehr gesendet. Stattdessen erhalten nur noch die nicht überholten Mitglieder den älteren Auftrag als Einzelbefehle. Das kann zusätzliche Requests und Zeit benötigen, schützt aber die zuletzt gewünschten Zustände. Bereits an die Bridge übertragene Befehle lassen sich nicht zurücknehmen.

Effekte wie `candle` oder `fire` werden im bestehenden Gruppen-/Raum-/Zonen-Fallback weiterhin an einzelne `light`-Ressourcen verteilt. Bekannte Gerätefähigkeiten begrenzen normale Farb-/Dimmparameter. Für unbekannte Fähigkeiten bleibt das bisherige Verhalten erhalten; bei nativen gemischten Gruppen entscheidet die Hue Bridge über die Umsetzung je Lampe.

Empfohlene Einstellung für Ambient-Szenen mit mehreren einzelnen Hue-Lampen:

```text
[x] Sync
[ ] Dynamics ignorieren, falls weiche Übergänge gewünscht sind
[x] Mehrlampensynchronisierung
Ablauf-Cluster: Deckenlampe
Sync-Offset: 0 ms
```

Die drei Ebenen sind bewusst getrennt:

```text
Multi-Sync-Gruppe = Raum oder Szene, z. B. Wohnzimmer
Ablauf-Cluster   = optisch zusammengehörige Lampen, z. B. Deckenlampe, Stehlampe, TV, Buddha
Sync-Offset      = Feintuning pro einzelner Lampe
```

### Einstellungen pro Lampe

| Einstellung | Wirkung |
| --- | --- |
| Loxone Sync | Statusänderungen dieser Lampe werden per UDP an Loxone zurückgemeldet |
| Dynamics ignorieren | Sendet bei dimmbaren Helligkeits-/Farbwerten ausdrücklich `dynamics.duration: 0`, damit kein Standardübergang entsteht. Reine Schaltaktoren erhalten keine Dynamics |
| Übergangszeit (ms) | Optional pro einzelner Lampe: leer = globale Einstellung, `0` = sofort, `1–60000` = eigene Dauer. Dynamics ignorieren hat Vorrang; der eigene Wert bleibt dabei gespeichert |
| Bei unzuverlässiger Übertragung | Optionale Funkmaßnahme pro einzelner Lampe. Standard ist `Keine` |
| Netzspannung erst mit Lichtbefehl | Aktiviert eine eigene, begrenzte Wiederanlaufbehandlung, wenn die Lampe am Wandschalter stromlos wird. Standard aus |
| Anlaufwartezeit (ms) | Zusätzliche Wartezeit vor dem ersten Einzelbefehl beim Kaltstart, Standard 0, Bereich 0–10000. Bereits im Multi-Sync-Ablauf vergangene Zeit wird angerechnet |
| Wiederanlaufzeit (ms) | Maximale Dauer ab Übergabe an den Netzstart, Standard 15000, Bereich 2000–60000. Höchstens 8 Sendeversuche und länger als die Anlaufwartezeit |
| Mehrlampensynchronisierung | Diese einzelne Lampe nimmt am gemeinsamen Sammel-/Timing-Ablauf teil |
| Gruppe | Zuordnung zu Gruppe A-E. Die Gruppennamen können in den globalen Einstellungen frei benannt werden, z. B. Wohnzimmer, Büro oder Küche |
| Ablauf-Cluster | Gleicher frei gewählter Name fasst Lampen innerhalb derselben Gruppe zusammen. Ohne Namen gilt die bekannte Hue-Device-Zuordnung, ansonsten die einzelne Light-UUID als Fallback |
| Sync-Offset | Feinjustierung nur für diese Lampe. Negativ = früher, positiv = später |

Den Sync-Offset erst nach einem Testlauf anpassen:

```text
Lampe reagiert später  → Offset z. B. -30 ms oder -50 ms
Lampe reagiert früher  → Offset z. B. +30 ms oder +50 ms
```

### Individuelle Übergangszeit

Unter **Lichter → betreffende Lampe → Gerätedetails** befindet sich **Übergangszeit (ms)** direkt bei **Dynamics ignorieren**. Beispiel für sanftes Hochdimmen im Büro: Dynamics ignorieren deaktivieren und `2000` eintragen. Die Lampe erhält dann bei einem Helligkeits-/Farbbefehl einen Übergang von zwei Sekunden. Alle anderen Lampen können das Feld leer lassen und verwenden weiterhin die globale Zeit unter **System**. Zum Zurücksetzen auf global das Feld vollständig leeren und speichern, nicht `0` eintragen.

- Die Dauer gilt bei Einzelbefehlen für Helligkeit, Farbe/Farbtemperatur und Ausschalten, sowohl mit als auch ohne Mehrlampensynchronisierung. Sie ist **keine Sendepause**, kein Sync-Offset und keine Anlaufwartezeit. Gleiche Dauern bedeuten nicht automatisch einen exakt gleichzeitigen Start.
- Reines Einschalten mit `/lampe/1` enthält keinen Helligkeitszielwert und behält das bisherige Verhalten ohne angeforderten Übergang. Für Hochdimmen einen Helligkeits- oder Szenenwert senden, z. B. `/lampe/80`. Das sichtbare Verhalten nach einer Netztrennung hängt zusätzlich von Startzustand und Bereitschaft der Lampe ab.
- Native Hue-Gruppen/Räume/Zonen verwenden weiterhin einen Gruppenbefehl mit globaler Dauer bzw. vorhandener expliziter Befehlsvorgabe. Sie übernehmen nicht die individuellen Zeiten ihrer Mitglieder. Effekte wie `candle` und die Dauer von `sunrise` bleiben unabhängig von dieser Einstellung. Reine Schaltaktoren erhalten keine Dynamics.
- Netzstart und Zustandsprüfung warten den angeforderten Übergang ab. Die **Wiederanlaufzeit** wird dadurch nicht verlängert: Bei einer sehr langen Übergangszeit muss die Frist genügend Zeit für Anlauf, Übergang und Bestätigung lassen. Andere Lampen warten nicht mit.
- Die optionale Eigenschaft `transition_time_ms` wird in Mapping und Backup gespeichert. Fehlend oder `null` bedeutet global, eine ganze Zahl von `0` bis `60000` einen eigenen Wert. Ältere Clients, die das Feld beim Speichern der Gerätedetails nicht mitsenden, löschen einen vorhandenen Wert nicht.

### Funkmaßnahmen pro Lampe

Die Funkmaßnahmen sind nur für einzelne Hue-Lampen gedacht, die sich im Zigbee-Netz unzuverlässig verhalten, z. B. einzelne Fremdhersteller-Leuchtmittel oder LED-Controller. Normalerweise bleibt die Einstellung auf **Keine - Befehl einmal senden**.

| Option | Wirkung | Einsatz |
| --- | --- | --- |
| Keine | Der Befehl wird normal einmal gesendet | Standard für zuverlässig reagierende Hue-Lampen |
| Zustand nachlesen und korrigieren | Prüft nach dem Schalten später `on` und Helligkeit und sendet denselben Payload nur bei Abweichung erneut | Beste Wahl, wenn Lampen manchmal auf falscher Helligkeit bleiben oder nicht sauber übernehmen |
| Einschalten aufteilen | Sendet bei `on=true` mit Zusatzwerten zuerst nur `on=true`, danach Helligkeit/Farbe/Farbtemperatur | Test für Lampen, die beim Einschalten kurz auf 0 % oder alter Helligkeit hängen |
| Befehl wiederholen | Sendet denselben Befehl nach kurzer Verzögerung einmal erneut | Test für einzelne Funk-Aussetzer; nicht global aktivieren |

Die drei Optionen schließen sich gegenseitig aus. Alte Nachprüfungen oder Wiederholungen werden verworfen, sobald ein neuerer Befehl für dieselbe Hue-UUID kommt. Gruppenbefehle lösen ihre Mitglieder auf und annullieren deren ältere Befehle und Nachsteuerungen. Unbeteiligte Lampen bleiben unverändert. Ist die Mitgliedschaft nicht auflösbar, wird der Gruppenbefehl abgelehnt; es werden nicht pauschal Nachsteuerungen anderer Lampen verworfen.

Die Zustandsprüfung erfolgt nach 15 bzw. 90 Sekunden, frühestens nach Ende der angeforderten Übergangszeit, solange noch keine vollständige Bestätigung von Ein/Aus und angeforderter Helligkeit vorliegt. Nach einer Bestätigung wird nicht weiter korrigiert. Eine spätere Bedienung über Hue-App oder Schalter darf dadurch nicht wieder rückgängig gemacht werden. Änderungen vor der ersten Bestätigung lassen sich im SSE nicht sicher nach Verursacher unterscheiden. Die Prüfung verifiziert keine Farben und ist keine Garantie für die sichtbare Lichtwirkung.

Nachlesen und Wiederholen werden auch nach einem vorübergehenden Fehler des ersten PUTs gestartet, beispielsweise Timeout oder Hue `communication_error`. Permanente Fehler wie ungültige Parameter oder fehlende Berechtigung werden dadurch nicht endlos wiederholt.

### Lampen mit geschalteter Netzspannung

Wenn der Wandschalter gleichzeitig Strom und Loxone-Lichtbefehl auslöst, kann die Lampe noch starten oder ihre Zigbee-Verbindung wiederherstellen. Ein früherer Sync-Offset kann diese physische Startzeit nicht aufheben. Hue sieht für zuverlässig erreichbare smarte Lampen eine dauerhafte Stromversorgung vor, beispielsweise mit einem [Wandschaltermodul](https://www.philips-hue.com/de-de/support/article/hue-in-wall-solutions/000016). Die folgende Option ist eine begrenzte Software-Nachbehandlung, kein Ersatz für die Stromversorgung und keine Garantie für identische Einschaltzeiten.

1. Unter **Lichter** den Eintrag der betroffenen Lampe öffnen.
2. **Netzspannung erst mit Lichtbefehl** aktivieren. Bei einer mehrteiligen Leuchte jede getrennte Light-UUID einstellen, etwa Deckenlampe oben und unten.
3. Zunächst **Anlaufwartezeit 0 ms**, **Wiederanlaufzeit 15000 ms** und **Sync-Offset 0 ms** verwenden; speichern. Die anderen Lampen bleiben unverändert.
4. Strom einschalten und eine Szene senden; unter **Diagnose → Zuverlässigkeit der Lampenbefehle → Netzstart** prüfen. Anschließend schnelle Szenenwechsel und Ausschalten während des Starts testen.

**Verhalten:** Nach dem Multi-Sync-Zeitplan wird ohne zusätzliche Standardwartezeit gesendet. Bei fehlender Bestätigung wird frühestens nach 300 ms bzw. nach der Übergangszeit nachgelesen. Falls bekannt, wird auch die Hue-Zigbee-Erreichbarkeit abgefragt, damit ein gespeicherter Lichtzustand einer unerreichbaren Lampe nicht als Erfolg zählt. Wiederholungsabstände steigen von 250 auf maximal 1000 ms; maximal 8 Versuche innerhalb der eingestellten Frist. Ein gemeldeter Wiederanschluss kann eine Anlaufwartezeit verkürzen. Eine bereits bestätigte, weiter erreichbare Lampe bekommt bei normalen Szenenwechseln keine zusätzliche Anlaufwartezeit.

Nur der neueste Befehl derselben Lampe bleibt gültig. Ein neuer Szenenwert ersetzt den alten Sollwert, ohne eine noch laufende Anlauffrist ständig zu verlängern. **Aus** beendet ausstehende Einschaltwiederholungen und wird ohne Anlaufwartezeit gesendet. Bei vorübergehenden Fehlern (z. B. 429, Timeout oder `communication_error`) erfolgen höchstens drei Ausschaltversuche innerhalb von maximal drei Sekunden, begrenzt durch eine gegebenenfalls kürzere Wiederanlaufzeit. Ein neuer Einschaltbefehl ersetzt wartende Ausschaltversuche. Ein bereits übertragenes Paket lässt sich nicht zurückholen. Neustart beendet alle Startaufträge. Es wird nicht unbegrenzt nachgeregelt. Ein physischer Stromausfall ist erst bekannt, wenn Hue ihn meldet oder ein Befehl scheitert; es gibt keine Rückmeldung vom Netzrelais.

Die Netzstart-Behandlung ersetzt bei aktivierter Option die drei zusätzlichen Funkmaßnahmen dieser Lampe. Ihre gespeicherte Auswahl bleibt erhalten und wird nach Deaktivierung wieder verwendet. Normale Hue-Gruppen/Räume/Zonen bleiben **ein nativer Gruppenbefehl**; anschließend werden nur markierte Mitglieder geprüft und nötigenfalls einzeln korrigiert. Die Anlaufwartezeit verzögert keinen nativen Gruppenbefehl. Effekt-Fallbacks bleiben Einzellichtbefehle; bei Effekten werden Übertragungsfehler wiederholt, aber der sichtbare Effekt wird nicht über `on`/Helligkeit verifiziert. `alert` ist ein einmaliger Hinweis und wird nicht als Netzstart wiederholt.

Nach einem Kommunikationsfehler beim Einschalten liest die Bridge den Zustand der betroffenen netzgeschalteten Lampen rund zwei Sekunden nach der ersten Bestätigung nochmals direkt von Hue, frühestens am Ende des Übergangs. Bei einem gemeinsamen Multi-Sync-Auftrag werden die Teile desselben Clusters geprüft, auch wenn nur ein Teil einen Fehler meldete. Eine passende oder nicht lesbare Antwort löst keinen Schaltbefehl aus. Nur eine gemessene Abweichung wird einmal pro Lampe korrigiert; es wird kein Gruppenbefehl wiederholt. Neuere Schalt- und Dimmbefehle an die Bridge haben Vorrang. Der erste Schaltvorgang wartet nicht auf die Nachkontrolle.

**Rückfall auf 0 %:** Nach einem bestätigten Kaltstart mit positivem Helligkeitssoll beobachtet dieselbe Nachkontrolle die Hue-Ereignisse der einzelnen Lampe bis 15 Sekunden nach Bestätigung bzw. Übergangsende (je nachdem, was später liegt). Meldet Hue 0 %, nutzt die Bridge die geplante frühe Prüfung oder liest den Lampenteil erneut aus.

**Einzige Ausnahme vom einmaligen Korrekturversuch:** Hat Hue eine Korrektur wegen **AN und 0 %** angenommen, prüft die Bridge nach dem Übergang den betroffenen Teil nochmals. Nur wenn die neue Abfrage wieder **AN und exakt 0 %** bestätigt, sendet sie die gewünschte Helligkeit ein letztes Mal. Danach wird nur noch geprüft. Ein neuer Schalt- oder Dimmbefehl hat Vorrang. Bei AUS, positiver Helligkeit oder unklarer Antwort wird nicht erneut geschaltet. Die Anlaufwartezeit bleibt gleich.

**Geschwindigkeit und Last:** Warte-/Prüftimer laufen außerhalb der gemeinsamen PUT-Warteschlange. Höchstens ein Netzstart-PUT darf neben einem normalen PUT laufen, mit höchstens 1200 ms Request-Timeout (bzw. verbleibender Frist). Normale Einzelbefehle, fünf Multi-Sync-Gruppen und Cluster behalten ihren Zeitplan. Auch Wiederholungen beachten die globale Rate und 429-Pausen. Zusätzliche Nachsteuerungen verbrauchen trotzdem Bridge-/Zigbee-Kapazität; eine unter allen Lastbedingungen völlig unveränderte Reaktionszeit ist daher nicht versprechbar. Die Timing-Vorschau ist weiterhin ein Plan ohne Startverzögerungen, Wiederholungen und tatsächliche Funklaufzeit.

### Gruppen und globale Multi-Sync Einstellungen

Die Werte können über das Webinterface angepasst werden:

| Einstellung | Empfehlung | Erklärung |
| --- | ---: | --- |
| Max. Bridge-Befehle/s | zunächst 10 | Harte Mindestpause für jeden tatsächlichen Hue-PUT, einschließlich Cluster, Effekte, Retries und Funkmaßnahmen. Bestehende Werte bleiben beim Update erhalten |
| Gruppenname | Gruppe A-E | Frei benennbarer Anzeigename pro Gruppe |
| Sammelfenster | 120 ms | Zeitfenster, in dem mehrere Loxone-Kommandos gesammelt werden |
| Batchgröße | 4-10 | Zählt Lampen, nicht Cluster. Ein Ablauf-Cluster bleibt ungeteilt; passt er nicht mehr in den Batch, beginnt er im nächsten. Ein einzelner größerer Cluster darf die Batchgröße überschreiten |
| Batch-Pause | 30 ms | Zusätzliche Pause vor dem nächsten Batch, auch bei Clustern. Kein Zuschlag nach dem letzten Batch. Die globale Mindestpause gilt weiterhin |
| Max. Lichtbefehle/s | 10 | Bestimmt den Abstand zwischen unterschiedlichen Clustern der Gruppe. Innerhalb eines Clusters gilt der Cluster-Abstand, immer mindestens die globale Bridge-Pause |
| Abstand im Ablauf-Cluster | 10 ms Sollwert | Wird automatisch auf mindestens `ceil(1000 / Max. Bridge-Befehle/s)` begrenzt. Beispielsweise sind bei global 20/s auch im Cluster mindestens 50 ms erforderlich |

Es gibt fünf neutrale Gruppen A-E. Alte Installationen ohne Gruppenzuordnung laufen automatisch in Gruppe A weiter. Jede Gruppe hat eigene Timingwerte, zusätzlich begrenzt **Max. Bridge-Befehle/s** die Gesamtlast über alle Gruppen.

Regler und Zahlenfeld sind gekoppelt. Die Wertebereiche entsprechen dem Backend: Übergangszeit 0–60000 ms, Drosselung 0–5000 ms, Watchdog 60–3600 s, Sammelfenster 10–2000 ms, Batchgröße 1–50 Lampen, Batch-Pause 0–2000 ms, Gruppenrate 1–50/s, globale Rate 1–100/s und Cluster-Abstand 0–50 ms. Dies sind technische Eingabegrenzen, keine Freigabe dieser Raten durch den Hersteller. Sync-Offsets bleiben bei −500 bis +1000 ms in 10-ms-Schritten.

Beispiel für fünf Zweier-Cluster, Batchgröße 4, Gruppenrate 10/s, globale Rate 20/s und Batch-Pause 30 ms: Die geplanten Starts nach dem Sammelfenster liegen bei `0, 50, 150, 200, 330, 380, 480, 530, 660, 710 ms`. Die beiden Batch-Pausen sind zusätzlich enthalten.

Beispiel für ein Wohnzimmer:

```text
Gruppe Wohnzimmer
  Cluster Deckenlampe: deckenlampe_top, deckenlampe_bottom
  Cluster Stehlampe: stehlampe_oben, stehlampe_mitte, stehlampe_unten
  Cluster TV: tv_links, tv_rechts, tv_hintergrund
  Cluster Buddha: buddha_links, buddha_rechts
```

Cluster halten zusammengehörige Lampen in der Reihenfolge zusammen. Ein Cluster-Sollwert von 5 oder 10 ms umgeht die globale Grenze nicht; ein unkontrollierter Burst ist nicht vorgesehen. Zwischen zwei Clustern gilt zusätzlich der Abstand aus `Max. Lichtbefehle/s`. Die Hue Bridge bekommt weiterhin einzelne `/resource/light/{uuid}`-Befehle. Echte Gleichzeitigkeit oder identisches Flackern mehrerer Effekte wird nicht garantiert.

### Hue Effekte auf Gruppen, Räume und Zonen

Effekte können wie bisher über dieselben URLs aus Loxone aufgerufen werden:

```text
/{name}/candle
/{name}/fire
/{name}/fireplace
/{name}/prism
/{name}/sparkle
/{name}/opal
/{name}/glisten
/{name}/noeffect
/{name}/sunrise/30
```

Wenn `{name}` eine einzelne Hue-Lampe ist, wird der Effekt direkt an diese Lampe gesendet.

Wenn `{name}` eine Hue-Gruppe, ein Hue-Raum oder eine Hue-Zone ist, sucht loxHueBridge die enthaltenen Hue-Lampen und sendet den Effekt einzeln an diese Lampen. Damit funktionieren z. B. auch Aufrufe wie:

```text
/wz_group/candle
/wohnzimmer/fire
/ambiente_zone/noeffect
```

Die Hue-Gruppe bleibt also das bequeme Ziel in Loxone, technisch wird aber jede enthaltene Lampe über `/resource/light` angesprochen. Das ist nötig, weil Hue Effekte nicht zuverlässig direkt auf `grouped_light` ausgeführt werden.

Wenn eine enthaltene Lampe in loxHueBridge einer Multi-Sync-Gruppe A-E zugeordnet ist, nutzt der Effekt-Fallback die Timingwerte dieser Gruppe. Nicht zugeordnete Lampen werden mit einem sicheren Standard verteilt. Dadurch können mehrere Lampen sehr zeitnah starten, ohne die Hue Bridge mit einem harten Request-Stoß zu überfahren.

Alternativ können die loxHueBridge Multi-Sync-Gruppen direkt angesprochen werden. Das ist praktisch, wenn die Hue-Raumstruktur nicht exakt der gewünschten Loxone-Steuerung entspricht:

```text
/gruppe_a/candle
/gruppe_b/fire
/group_c/noeffect
/wohnzimmer_ambient/candle
```

Unterstuetzt werden die Aliase `gruppe_a` bis `gruppe_e`, `group_a` bis `group_e`, `multisync_a` bis `multisync_e`, `sync_a` bis `sync_e` sowie der frei vergebene Gruppenname. Bestehende Mappings haben Vorrang, falls ein Loxone-Name gleich heisst.

Für das gesamte Haus können Effekte auf alle einzeln gemappten Hue-Lampen verteilt werden:

```text
/all/candle
/alles/fire
/all/sunrise/30
```

Dabei werden bewusst nur einzelne Hue-Lampen verwendet. Gemappte Hue-Gruppen werden nicht erneut in den Alles-Effekt aufgenommen, damit Lampen nicht doppelt angesteuert werden.

### Timing-Test / Simulation lesen

Der Bereich **Timing-Test** im Webinterface simuliert den Ablauf je Gruppe für alle dort aktivierten Multi-Sync-Lampen:

| Anzeige | Bedeutung |
| --- | --- |
| aktive Lampen | Anzahl einzelner Hue-Lampen mit aktivierter Mehrlampensynchronisierung |
| Mindestabstand | geplanter Abstand zwischen verschiedenen Clustern, mindestens die globale Bridge-Pause |
| im Cluster | geplanter Abstand innerhalb eines Clusters, ebenfalls mindestens die globale Bridge-Pause |
| Planzeit letzter Befehl | Sammelfenster plus Planzeit bis zum Start des letzten Befehls |
| geplante Rate | rechnerische Rate zwischen erstem und letztem geplanten Start, kein gemessener Durchsatz |

Die Detailzeilen zeigen Cluster, Lampenname, Offset und geplanten Zeitpunkt. Die Vorschau nimmt an, dass alle Befehle rechtzeitig im Sammelfenster eintreffen. Laufende Warteschlangen, andere Gruppen, langsame Bridge-Antworten und 429-Retries können den realen Ablauf verlängern.

Beispiel ohne Offsets: zehn Lampen, Sammelfenster 120 ms, Batchgröße 10 und globale sowie Gruppenrate 10/s ergeben mindestens 900 ms zwischen erstem und letztem Start, also etwa 1020 ms Planzeit insgesamt. Bei beiden Raten 20/s sind es etwa 570 ms. Die Antwortzeit wird nicht zusätzlich zur Rate-Pause addiert: Bei serieller Übertragung gilt mindestens das Maximum aus Antwortzeit und Sollabstand.

### Praxiswerte zum Finden des Limits

Für 10-11 einzelne Lampen:

```text
Start:       globale Rate 10/s, Gruppenrate 10/s, Offsets 0
Wenn stabil: beide Raten schrittweise auf 12, 15, dann 20/s testen
Bei Problemen: zum letzten stabilen Wert zurück, Funkmaßnahmen berücksichtigen
```

Hue nennt ungefähr 10 Lichtbefehle/s und 1 Gruppenbefehl/s als Richtwerte. Die öffentliche Angabe verwendet ältere API-Ressourcenbezeichnungen und garantiert keine bestimmte V2-Leistung. Höhere Werte sind experimentell. Andere Anwendungen können zusätzlich Bridge-Kapazität verbrauchen. [Hue Support](https://developers.meethue.com/support/)

Bei Hue-429, verspäteten Reaktionen oder nicht übernommenen Farben zuerst die globale Rate reduzieren. Cluster können den Gruppenabstand verkürzen, aber nicht die globale Grenze. Ein längeres Sammelfenster hilft beim Zusammenfassen von Szenenbefehlen, verzögert jedoch den Start. Es erhöht nicht die Bridge-Kapazität.

Die öffentliche [Hue-Performance-Empfehlung](https://developers.meethue.com/support/) nennt ungefähr 10 Einzellicht- und 1 Gruppenbefehl pro Sekunde für die dort beschriebenen `/lights`-/`/groups`-Ressourcen. Das ist eine konservative Orientierung, keine präzise universelle V2-Grenze. Dauerhaft schnelle Farbfolgen sollen laut [Hue-Hinweis zur V2-API](https://developers.meethue.com/new-hue-api/) über die Streaming-API statt über REST laufen. Dieser Fork bleibt eine REST-/SSE-Bridge und implementiert kein Entertainment-Streaming.

### Diagnose pro Lampe

Der Tab **Diagnose** enthält zusätzlich eine Zuverlässigkeitstabelle für Lampenbefehle seit dem letzten Neustart.

Solange der Tab geöffnet ist, aktualisieren sich die Zuverlässigkeitszähler alle zwei Sekunden. **Aktualisiert** zeigt den Zeitpunkt des letzten erfolgreichen Abrufs. Bei einem Abruffehler bleiben die bisherigen Werte mit Fehlermeldung stehen. Die Aktualisierung liest nur lokale Serverdaten; Bridge-/Zigbee-Daten werden beim Öffnen des Tabs oder über **Aktualisieren** neu angefragt. Auch der Status im geöffneten Geräte-Detailfenster wird alle zwei Sekunden aktualisiert, ohne Eingaben, Fokus oder den Einstellungsentwurf zurückzusetzen. Während des Speicherns sind Änderungen und Schließen kurz gesperrt.

| Wert | Bedeutung |
| --- | --- |
| Befehle | Anzahl der von loxHueBridge gesendeten logischen Lampenbefehle |
| Bestätigt | Einmal pro Befehl, sobald alle angeforderten Ein/Aus- und Helligkeitsfelder durch SSE oder eine vollständige Zustandsabfrage bestätigt wurden |
| Widersprüche | Höchstens einmal pro Befehl bei abweichenden SSE-Werten nach der Übergangszeit. Bereits abgeschlossene oder abgelöste Befehle werden nicht weiter verglichen |
| Quote | Anteil der logischen Befehle mit einem erfassten Widerspruch, keine allgemeine Ausfallquote |
| Communication Errors | Separate Hue-Fehlermeldungen; werden nicht zusätzlich als SSE-Widerspruch gezählt |
| Anfragenfehler | Fehlgeschlagene Einzellicht-PUTs, einschließlich HTTP-/Netzwerkfehler und Hue-Fachfehler. Enthält auch Communication Errors; die Spalten nicht addieren |
| Netzstart | Wartet, sendet, prüft, wiederholt, bestätigt, angenommen oder beendet/fehlgeschlagen; Anzahl der Einzellicht-Sendeversuche des letzten Startauftrags |
| Verifiziert | Aktive Nachprüfungen durch `Zustand nachlesen und korrigieren` |
| Nachgesteuert | Anzahl der erneut gesendeten Payloads nach bestätigter Abweichung |
| Mapping | Loxone-/Hue-Zuordnung mit Device, Multi-Sync-Gruppe und Ablauf-Cluster |

**„Bestätigt“, aber aktuell „AN / 0 %“?** Die Diagnose beschreibt den letzten Befehl zum Zeitpunkt seiner Bestätigung. Der Gerätestatus zeigt dagegen die zuletzt gemeldeten Werte für Ein/Aus und Helligkeit; er misst nicht, ob die Leuchte sichtbar brennt. Beim Netzstart übernimmt das Dashboard auch die beim Nachlesen von Hue gemeldeten Werte, nicht den gewünschten Sollwert. Meldet Hue dabei „AN / 0 %“, obwohl z. B. 31 % angefordert waren, wird im laufenden Anlauffenster nachgesteuert. Eine spätere Bedienung nach abgeschlossener Bestätigung wird nicht rückgängig gemacht. Bei einem Aussetzer die Uhrzeit notieren und die Helligkeit desselben Leuchtenteils in der Hue-App vergleichen, bevor erneut geschaltet wird.

Diese Diagnose ersetzt keine echte Zigbee-Funkmessung, macht aber sichtbar, welche einzelne Lampe bei Szenen oder schnellen Farbwechseln auffällig reagiert.

Auch **Zustand nachlesen und korrigieren** übernimmt Ein/Aus und Helligkeit aus der Hue-Antwort in die Statusanzeige. Neuere Hue-Ereignisse und später eingegangene Steuerbefehle werden nicht von einer verspäteten Abfrage überschrieben. Dies erzeugt keine zusätzlichen Abfragen gegenüber der ausgewählten Funkmaßnahme.

Die Zählung funktioniert unabhängig vom Debug-Modus. Ohne passende Zustandsänderung kann eine SSE-Bestätigung ausbleiben, obwohl der Sollwert bereits gesetzt ist. Das gilt nicht automatisch als Fehler. Farben und Effekte werden durch diese Ein/Aus-/Helligkeitsdiagnose nicht vollständig bestätigt. Zwischenstände während eines Übergangs zählen nicht als Widerspruch.

Ein erfolgreicher HTTP-PUT ist nur eine Annahme durch die Bridge, kein bestätigter Lampenzustand. Dashboard, UDP und MQTT erhalten Istwerte aus Hue-Abfragen bzw. SSE, nicht aus dem angeforderten Payload. Die Diagnose-API trennt `angefordert` und `angenommenAt` davon. Nicht leere Hue-`errors[]` gelten auch bei HTTP 200 als Fehler.

### Automatisierte Prüfungen

`npm ci` und danach `npm test` führen ausschließlich `test/*.test.js` aus. Die Tests verwenden temporäre Datenordner und simulierte Hue-Antworten, einschließlich echter lokaler HTTP-/Auth-/SSE-Laufwege und Prozess-Shutdown. Manuelle Netzwerkdiagnosen unter `tools/manual/` sind nicht Teil des Testlaufs. Vor einem Docker-Release laufen Tests und Dependency-Audit in CI. Entwicklungs-Tags erhalten kein `latest`-Image.

Gespeichert wird über temporäre Dateien mit atomarem Austausch. Der gemeinsame Config-/Mapping-Restore verwendet zusätzlich ein Wiederherstellungsjournal; nach einem unterbrochenen Restore stellt der nächste Start beide vorherigen Dateien wieder her. Speicherfehler werden als Fehler an die UI zurückgegeben. Ein ungültiger Datenbestand wird nicht still durch eine leere Konfiguration ersetzt.

Mapping-Namen müssen nach Kleinschreibung eindeutig und URL-tauglich sein. `all`/`alles` sind nur für das ausdrückliche Global-Mapping zulässig; API-, Discovery- und JavaScript-Objektnamen (z. B. `__proto__` oder `constructor`) sind reserviert. Mehrere unterschiedliche Namen für dieselbe Light-UUID bleiben möglich. Konfiguration und Mapping werden auch beim Start geprüft, aber dabei nicht umgeschrieben. Ungültige Dateien führen zu einer klaren Fehlermeldung statt zum Start mit unsicherer oder leerer Konfiguration. Fehler lassen den bisherigen Datenbestand erhalten.

### Backup-Download und Wiederherstellung

**Backup erstellen** lädt eine JSON-Datei mit Zeitstempel herunter. Diese enthält Zugangsdaten und gehört an einen geschützten Speicherort. **Backup ohne Zugangsdaten** eignet sich zum Weitergeben für Diagnosen, nicht zur Wiederherstellung. Beide Downloads werden mit `Cache-Control: no-store` ausgeliefert.

Der Import prüft vor dem Schreiben insbesondere echte Boolean-Werte (z. B. `authEnabled: true`, nicht `"true"`), Ports von 1 bis 65535, Timing-Grenzen, Passwort-Hash und Gruppenkennungen. Aktivierter Zugriffsschutz benötigt einen gültigen Passwort-Hash oder Token. Ältere Backups mit fehlenden optionalen Feldern bleiben unterstützt; vorhandene ungültige Werte werden nicht still umgedeutet. Bei Ablehnung bleiben Konfiguration und Mapping unverändert. JSON-Anfragen dürfen nicht HTTP-komprimiert sein (`Content-Encoding: gzip` wird mit 415 abgelehnt); der normale Browser-Import sendet unkomprimiertes JSON.

Bei SQLite-Lese-/Schreibfehlern hält der Logger neue Einträge in einem begrenzten RAM-Puffer und zeigt den degradierten Zustand unter System an. RAM-Logs gehen beim Neustart verloren. Nach Behebung, etwa Freigeben von Speicherplatz, versucht **Allgemeine Einstellungen speichern** bei deaktiviertem SD-Card Mode die Datenbank erneut zu öffnen. Alte Datenbankeinträge werden nicht gelöscht, die zwischenzeitlichen RAM-Einträge aber nicht nachträglich in SQLite übertragen.

---

## 📡 MQTT Integration

Die Bridge kann Statuswerte parallel an einen MQTT Broker senden.
Die Konfiguration erfolgt im Web-Interface unter dem Tab **System**.

Ein leeres MQTT-Passwortfeld beim Speichern bedeutet: vorhandenes Passwort beibehalten. Ein gespeichertes Passwort wird nur über die separate Option **MQTT Passwort löschen** entfernt.

Passwörter werden einschließlich führender und abschließender Leerzeichen unverändert verwendet. Das Speichern von Debug- oder Timingwerten baut eine unveränderte MQTT-Verbindung nicht neu auf.

**Topic Struktur:**

```text
prefix/typ/name/attribut
```

**Beispiele:**

| Gerät | Topic | Wert (Beispiel) |
|---|---|---|
| **Licht (Ein/Aus)** | `loxhue/light/kueche/on` | `1` / `0` |
| **Licht (Helligkeit)** | `loxhue/light/kueche/bri` | `50.5` |
| **Sensor (Bewegung)** | `loxhue/sensor/flur/motion` | `1` / `0` |
| **Sensor (Temp)** | `loxhue/sensor/bad/temp` | `21.5` |
| **Taster (Event)** | `loxhue/button/taster1/button` | `short_release` |

---

## 🔌 Integration in Loxone (Smart Import)

Anstatt Befehle manuell einzutippen, kannst du deine konfigurierte loxHueBridge direkt in Loxone importieren.

### Schritt 1: Vorlagen exportieren

1. Öffne das **loxHueBridge Dashboard** (`http://<IP>:8555`).
2. Klicke auf **Auswählen / Exportieren** oben rechts bei **Aktiv**.
3. Wähle alle Geräte aus, die du in Loxone haben möchtest.
4. Klicke auf **📥 XML**.
5. Exportiere einmal im Tab **💡 Lichter** und einmal im Tab **📡 Sensoren**.

### Schritt 2: Vorlagen in Loxone Config importieren

1. Öffne **Loxone Config**.
2. Klicke im Menüband oben auf den Tab **Miniserver**.
3. Klicke auf **Gerätevorlagen** und wähle **Vorlage importieren...**.
4. Wähle die heruntergeladene XML-Datei aus.
5. Wiederhole das für Inputs und Outputs.

### Schritt 3: Geräte anlegen

**Für Lichter (Virtuelle Ausgänge):**

1. Klicke im Peripheriebaum auf **Virtuelle Ausgänge**.
2. Klicke auf **Vordefinierte Geräte**.
3. Wähle **LoxHueBridge Lights**.

**Für Sensoren (Virtuelle UDP Eingänge):**

1. Klicke im Peripheriebaum auf **Virtuelle UDP Eingänge**.
2. Klicke auf **Vordefinierte Geräte**.
3. Wähle **LoxHueBridge Sensors**.

Hinweis: Kontrolliere, ob der UDP Empfangsport, Standard `7000`, mit deiner loxHueBridge Einstellung übereinstimmt.

---

## 💡 Manuelle Konfiguration (Referenz)

**Lichter (Virtueller Ausgang):**
Adresse: `http://<IP-DER-BRIDGE>:8555`

| Funktion | Befehl bei EIN / Analog | Erklärung |
| --- | --- | --- |
| **Ausschalten** | `/kueche/<v>` | Schaltet aus bei Wert 0 |
| **Dimmen** | `/kueche/<v>` | Werte 2-100 % |
| **Warmweiß** | `/kueche/<v>` | Smart Actuator Logik im Format `20BBBKKKK`, z. B. `201002700` |
| **RGB** | `/kueche/<v>` | RGB Logik: R + G*1000 + B*1000000, jede Komponente 0-100 |

Warmweiß-Werte werden strikt als `20BBBKKKK` validiert: `BBB` ist die Helligkeit `000..100`, `KKKK` ist Kelvin `2000..6500`. Beispiel `201002700` bedeutet 100 % bei 2700 K. Ungültige Werte werden mit HTTP 400 abgelehnt.

RGB-Werte werden strikt validiert. R, G und B müssen jeweils im Bereich `0..100` liegen. Werte außerhalb dieses Bereichs werden abgelehnt, damit Hue keine ungültige Helligkeit größer als 100 erhält.

**Sensoren (UDP Eingang):**
Port: 7000, falls nicht geändert.

| Typ | Befehlserkennung |
| --- | --- |
| **Bewegung** | `hue.bwm_flur.motion \v` |
| **Helligkeit** | `hue.bwm_flur.lux \v` |
| **Temperatur** | `hue.bwm_flur.temp \v` |
| **Taster (Klick)** | `hue.taster.button short_release` |
| **Taster (Lang)** | `hue.taster.button long_press` |
| **Drehring (Rechts)** | `hue.dial.rotary cw` |
| **Drehring (Links)** | `hue.dial.rotary ccw` |

---

## 🧪 Prüfung

Syntaxprüfung lokal oder im Container:

```bash
node --check lib/hue.js
node --check lib/config.js
node --check lib/logger.js
node --check lib/routes.js
node --check public/app.js
node --check server.js
npm test
```

Logs prüfen:

```bash
docker logs -f loxhuebridge
```

Bei erfolgreichem SSE-Fix sollten die bisherigen EventStream-JSON-Fehler nicht mehr auftreten.

---

## 🤝 Hinweise

**#kiassisted** 🤖

Diese Dokumentation beschreibt die hier gepflegte Version mit Mehrlampensynchronisierung, Hue Effekt-Fallback, robuster SSE/EventStream-Verarbeitung und erweiterten Diagnosefunktionen.
