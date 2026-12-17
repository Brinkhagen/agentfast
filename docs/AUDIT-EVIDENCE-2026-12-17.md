# Prüfprotokoll vom 17. Dezember 2026

[Bewertung und Befund-IDs](ENGINEERING-AUDIT-2026-12-17.md) · [Entwicklungsplan](ROADMAP.md#delivery-plan)

Alle Ergebnisse beziehen sich auf [Brinkhagen/agentfast@14896f332ca15e0214d877589f70660008c87da2](https://github.com/Brinkhagen/agentfast/commit/14896f332ca15e0214d877589f70660008c87da2) vor den Dokumentationsänderungen, soweit kein anderer Stand angegeben ist. Die acht gegenüber [v0.7.0](https://github.com/Brinkhagen/agentfast/releases/tag/v0.7.0) geänderten Dateien betreffen Release-Automatisierung, Tests und Dokumentation. `git diff ac7d1d4 HEAD -- bin src` war leer.

Lokale Umgebung war Windows x64 10.0.26300 auf Intel Core i5-11400H, Git 2.50.0.windows.1, npm 11.16.0 und standardmäßig Node 24.18.0. Bei der Paketierung galt `core.autocrlf=true`. Demos und zusätzliche Testfälle liefen in Wegwerfverzeichnissen. Keine Nutzerprojekte, Zugangsdaten oder privaten Quelldateien waren Testdaten.

## Coverage

| Lauf auf Windows | Bestanden | Fehlgeschlagen | Übersprungen | Zeilen | Zweige | Funktionen |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Node 22.24.0, ohne Parser, `node --test` | 88 | 0 | 10 | – | – | – |
| Node 24.18.0, ohne Parser | 88 | 0 | 10 | 73,90 % | 82,58 % | 78,02 % |
| Node 24.18.0, TypeScript 5.8.3 | 97 | 0 | 1 | 90,15 % | 80,52 % | 93,00 % |
| Node 26.15.1, ohne Parser, `node --test` | 88 | 0 | 10 | – | – | – |

Die neun optionalen Tests verteilen sich auf fünf Export- und vier Verbraucherfälle. Der Test `symlink scan stays within repo` überspringt bei Windows-Fehler `EPERM` die eigentliche Prüfung. Das verbleibende Risiko muss ein Lauf mit funktionierenden Symlinks abdecken. Die Node-22- und Node-26-Binärdateien wurden aus den jeweiligen Node-Distributionen mit SHA-256-Abgleich in einem temporären Verzeichnis verwendet.

Für die Messung im sauberen Checkout ausführen. Die letzte Installation und Wiederholung gehören in eine **separate Kopie** desselben Commits.

```sh
npm ci
npm audit --json
npm run verify
node --test --experimental-test-coverage --test-coverage-include="src/**" --test-coverage-include="bin/**" --test-coverage-include="scripts/**"

# Separate Kopie
npm install --no-save --package-lock=false --ignore-scripts typescript@5.8.3
node --test --experimental-test-coverage --test-coverage-include="src/**" --test-coverage-include="bin/**" --test-coverage-include="scripts/**"
```

`verify` beendete Syntaxprüfung, Tests und beide Workspace-Demos mit Exit 0. Die Syntaxprüfung umfasst eine feste Dateiliste. Die Prozentwerte stammen ausschließlich aus den separaten Testläufen, ohne Demos und Benchmarks. Je nach ausgeführten Funktionen kann Node unterschiedliche Zweige zählen. Der aggregierte Zweigwert ist daher kein direkter Vergleich der beiden Profile.

| Datei | Zeilen ohne / mit Parser | Zweige mit Parser | Relevante Lücken im Lauf mit Parser |
| --- | ---: | ---: | --- |
| `src/analyze.js` | 99,40 / 99,40 % | 92,59 % | Unklassifizierter Pfad, kombinierte Entscheidungen trotz hoher Abdeckung |
| `src/git.js` | 100 / 100 % | 77,27 % | Fehlerzweige und Zustandskombinationen |
| `src/cli.js` | 73,39 / 73,39 % | 57,58 % | Z. 63–83 und 85–96, `doctor` und `init` |
| `src/report.js` | 90,63 / 90,63 % | 33,33 % | Begrenzte Listen und Diagnostik |
| `src/symbols.js` | 27,83 / 90,43 % | 65,08 % | Strukturänderung und Lesefehler |
| `src/symbol-consumers.js` | 17,18 / 88,34 % | 75,31 % | Modul- und Kantenlimit |
| `scripts/release-gate.mjs` | 78,33 / 78,33 % | 89,13 % | CLI-Ausgabe und Actions-Dateien, Z. 98–120 |

Die drei weiteren Resolver bzw. Extraktoren erreichen mit Parser 93,50 % Zeilen für Aliase, 83,78 % für Astro und 99,38 % für Workspaces. Der Einstiegspunkt `bin/agentfast.js` erreicht 100 %. Der Testlauf bewertet keine Workflow-YAML.

## Entscheidungsfälle

Jede Zeile verwendet ein frisches Git-Repository mit lokaler Testidentität und einem ersten Commit. Standardfall ist `src/x.js` mit `export const x=1;` und `a.test.js` mit `import {x} from './src/x.js';`. Zusätzliche Dateien gehören vor der Änderung in den Ausgangscommit. „x ändern“ bedeutet den Wechsel von 1 auf 2. Die Tests der folgenden Tabelle prüfen die Auswahl anhand von Importen. Der anschließende [Vitest-Versuch](#vitest) prüft zusätzlich das tatsächliche Verhalten.

```sh
node /path/to/agentfast/bin/agentfast.js check --base HEAD --json --fail-on-full
```

In den beobachteten Fällen ergaben `targeted` und `none` Exit 0, `full` Exit 2. Die rechte Spalte beschreibt die gewünschte Abnahme. Sie ist kein Ergebnis der aktuellen Version.

| Fall | Eingabe oder Änderung | Beobachtet | Soll |
| --- | --- | --- | --- |
| F1 · A1 | Jeweils nur `docs/auth/login.ts`, `docs/migrations/1.sql` oder `docs/package.json` ändern | `none / DOCUMENTATION_ONLY`, zugleich zweimal kritisch bzw. einmal hoch | Jeweils `full`, Risiko sichtbar |
| F2 · A1 | Nur `docs/app.js` ändern | `none / DOCUMENTATION_ONLY` | Als Quellcode behandeln, ohne Test `full` |
| F3 · A1 | `git mv src/auth/session.js README.md` ohne Inhaltsänderung | Rename im JSON, `none`, niedriges Risiko | `full`, alter Auth-Pfad erkennbar |
| F4 · A3 | `src/auth/session.js` ändern, `git add` darauf, Arbeitsdatei mit ursprünglichem Inhalt neu schreiben | `git diff --cached --name-only` enthält die Datei, CLI meldet `none / NO_CHANGES` | Index-Risiko melden und `full` |
| F5 · A4 | Auch `src/y.js` mit eigenem Export, ohne Verbraucher. Beide Module ändern | `targeted`, nur `a.test.js` | `full`, fehlende Zuordnung für y zeigen |
| F6 · A4 | `a.test.js` löschen | `targeted`, genau die gelöschte Datei | `full`, kein fehlender Kandidat |
| F7 · A4 | Nur Inhalt von `a.test.js` durch `import './missing.js';` ersetzen | `targeted` trotz Diagnose | `full`, Diagnose erhalten |
| F8 · A5 | Statt a nur `tests/setup.js` mit `import '../src/x.js';`, dann x ändern | `targeted`, Setup-Datei als einziger Test | Ohne Nachweis als Test keine alleinige Empfehlung |
| F9 · A2 | Zweiter Test mit mehrzeiligem Import wie unten oder `import{x}from'./src/x.js';`, x ändern | Nur a, leere Diagnosen | a und b oder `full` |
| F10 · A2 | Zweiter Test mit `import('./src/' + 'x.js');`, x ändern | Nur a, leere Diagnosen | `full` bei nicht aufgelöstem Ausdruck |
| F11 · A2 | Zweite Datei mit `// import './missing.js';`, x ändern | `full`, nicht aufgelöster Import | Kommentar ignorieren, nur a |
| F12 · A2 | Zweiter Test mit `import( './src/x.js' );`, x ändern | Beide gefunden, aber `full` wegen angeblich berechnetem Import | Literal erkennen, beide Tests |
| F13 · A5 | Zusätzlich versionierte `build/b.test.js` mit Import von x, x ändern | Nur a, keine Diagnose | Ausschluss transparent machen, bei ungeklärtem Testumfang `full` |
| F14 · A6 | Dazu `src/x.ts` und `b.test.js` mit `import {x} from './src/x';`, nur JS ändern | a und b ohne Mehrdeutigkeitshinweis | Keine stille Entscheidung zwischen JS und TS |

**Kontrollen.** Im Standardfall ergibt x ändern `targeted / AFFECTED_TESTS_FOUND` mit a. Nur `README.md` ergibt `none`. Nur `src/auth/session.js` ergibt `full / HIGH_RISK_CHANGE`. Ungültige Basis ergibt Exit 1. In einem separaten Testprojekt erzeugt `init` die Datei beim ersten Aufruf mit Exit 0 und verweigert den zweiten mit Exit 1.

**Selbstanwendung.** `doctor --json` ermittelte 93 Dateien ohne abgeschnittenen Scan. `check --json` fand sieben Testdateien, 49 Unklarheiten laut `notes` und 20 Einträge in `diagnostics`. Bei leerem Diff war das Ergebnis `NO_CHANGES`. In einer Kopie führte eine einzelne Kommentarergänzung in `src/report.js` zu einem gefundenen Test und `full / INCOMPLETE_DEPENDENCY_GRAPH`. Unter den Diagnosen sind Importe aus eingebetteten Beispielstrings in Benchmarks und Tests. Die Zahl 49 zählt keine 49 nachgewiesenen Fehler.

## Vitest

### Kontrollierter Vergleich mit Version 5.1.0

[benchmarks/vitest-selection.mjs](../benchmarks/vitest-selection.mjs) scheiterte unverändert unter Windows bei `spawnSync npm ENOENT` (Z. 29–31, 47). In der temporären Kopie wurde ausschließlich der Installationsaufruf auf `process.execPath` mit dem absoluten Pfad zu `npm-cli.js` als erstem Argument und zusätzlichem `--ignore-scripts` umgestellt. Die vier Szenarien und die Auswertung blieben gleich. Getestet wurde `vitest run --changed HEAD` mit JSON-Reporter.

| Szenario | AgentFast empfiehlt | Vitest führte aus |
| --- | --- | --- |
| Gewöhnliche TS-Änderung | `targeted` für math | math, auch bei `related src/math.ts --run` |
| Auth-Änderung | `full / HIGH_RISK_CHANGE` | session |
| Änderung plus ungelöster Import | `full / INCOMPLETE_DEPENDENCY_GRAPH` | math |
| `package.json` geändert | `full / HIGH_RISK_CHANGE` | math und session |

### Gegenprobe mit einem tatsächlich fehlschlagenden Test

In einem neuen Git-Projekt mit `"type": "module"`, Vitest 5.1.0 als Entwicklungsabhängigkeit und ignoriertem `node_modules/` diese drei Dateien anlegen. Manifest, Lockdatei und Testdateien vor dem ersten Lauf committen. Den JSON-Reporter außerhalb des Projekts speichern oder dessen Ausgabedatei ignorieren.

```js
// src/x.js
export const x=1;

// a.test.js
import { test, expect } from 'vitest';
import {x} from './src/x.js';
test('positive',()=>expect(x).toBeGreaterThan(0));

// b.test.js
import { test, expect } from 'vitest';
import {
 x
} from './src/x.js';
test('one',()=>expect(x).toBe(1));
```

| Schritt | Messung |
| --- | --- |
| 1. `vitest run` vor der Änderung | Beide bestanden, Exit 0 |
| 2. Nur x von 1 auf 2 ändern und `agentfast check --json` ausführen | `targeted`, nur a, `diagnostics: []`. Dasselbe Ergebnis mit beiden installierten Archiven |
| 3. `vitest run a.test.js` | a bestanden, Exit 0 |
| 4. `vitest run --changed HEAD` | a bestanden, b fehlgeschlagen, Exit 1 |
| 5. `vitest run` | a bestanden, b fehlgeschlagen, Exit 1 |

Das ist ein einzelner bestätigter Auslassungsfehler in einem konstruierten Fall. Daraus lässt sich keine allgemeine Trefferquote ableiten. Die vollständige Suite zeigt hier den Fehler unabhängig von der Auswahlheuristik des Runners.

## Leistung

`npm run bench:repro` lief mit sieben Messungen nach einem Aufwärmlauf je Szenario. Jede Messung startet Node und Git neu und umfasst Scan und JSON-Ausgabe. Alle sieben internen Prüfungen bestanden. Das vom [Benchmark](../benchmarks/cli-microbenchmark.mjs) verwendete p95 entspricht bei sieben Messungen dem Maximum. Das gespeicherte JSON enthält aggregierte Werte je Fall, keine Einzelzeiten.

| Szenario | Median in ms | p95 in ms |
| --- | ---: | ---: |
| plain-typescript | 281,46 | 294,79 |
| auth-high-risk | 314,52 | 344,12 |
| unresolved-import | 287,32 | 369,77 |
| package-configuration | 262,26 | 282,74 |
| tsconfig-alias | 259,03 | 265,88 |
| astro-workspace | 254,02 | 259,32 |
| docs-only | 269,54 | 280,70 |

**Zusätzlicher Skalierungstest.** In einem temporären Git-Repository mit `core.autocrlf=false` liegen `x.js`, `x.test.js` und N−2 Dateien `m0.js` bis `m{N−3}.js` im Root. Alle außer x enthalten nur `import './x.js';`. Pro Größe alles mit x=1 committen, erst ohne Änderung und dann mit x=2 messen. Wandzeit um den synchronen Aufruf `node /path/to/agentfast/bin/agentfast.js check --json` messen, danach JSON parsen. Ein Aufwärmlauf und fünf Messungen je Spalte, in Millisekunden gerundet.

| N | Unverändert, Einzelwerte | Median | Geändert, Einzelwerte | Median |
| ---: | --- | ---: | --- | ---: |
| 100 | 228, 250, 254, 255, 274 | 254 | 247, 333, 299, 340, 254 | 299 |
| 1.000 | 311, 343, 346, 341, 417 | 343 | 386, 409, 353, 317, 344 | 353 |
| 5.000 | 742, 781, 708, 813, 793 | 781 | 707, 677, 715, 838, 843 | 715 |

Bis 5.000 Dateien ergaben die beiden Zustände `NO_CHANGES` bzw. `AFFECTED_TESTS_FOUND`. Bei 12.001 Dateien ergab ein einzelner Grenzversuch ohne Änderung `NO_CHANGES` und mit Änderung `SCAN_LIMIT_REACHED`. Diese Messung beschreibt einen flachen, synthetischen Graphen. Keine kontrollierte Hostlast, keine Messung der Speicherspitze, keine realen Monorepos und kein Vergleich von CLI-Latenz mit Testlaufzeit.

## Paket und Freigabe

| Prüfung | Beobachtung |
| --- | --- |
| [Release v0.7.0](https://github.com/Brinkhagen/agentfast/releases/tag/v0.7.0) | Veröffentlicht 19.11.2026 um 15:00:29 UTC. Tag `ac7d1d413c2ab9ed98be7e12e3f985488146cfd0`. [CI](https://github.com/Brinkhagen/agentfast/actions/runs/44549719729) und [CodeQL](https://github.com/Brinkhagen/agentfast/actions/runs/44549719717) für diesen Commit erfolgreich. |
| GitHub-Archiv | 23.637 Byte. SHA-256 `b5d2e63e8d8dfb05309be3c8f71ea74b8e3e73fb04b3ced263cb2619fe8ea024` stimmt mit den [Asset-Metadaten](https://api.github.com/repos/Brinkhagen/agentfast/releases/tags/v0.7.0) überein. Alle 13 installierten Paketdateien stimmen byteweise mit `git show ac7d1d4:<Pfad>` überein. |
| `npm pack --dry-run --json` und `npm pack --pack-destination <temp>` auf main | 13 Dateien, 23.952 Byte gepackt, 72.005 entpackt. Enthalten sind Lizenz, README, Manifest, CLI und neun Quellmodule. Keine Testdaten oder Workflows. Unterschiede zum Release beim README und bei lokalen Zeilenenden beachten. |
| Je Archiv `npm install --prefix <leer> --ignore-scripts <archiv.tgz>` | Beide Windows-Shims liefern `0.7.0`, Hilfe, `doctor --json` und einen lesbaren Prüfplan. Das lokale Paket reproduziert die Auslassung ebenso wie das Release. Keine globale Installation. |
| `npm publish <lokales-archiv.tgz> --dry-run --ignore-scripts --access public --registry=https://registry.npmjs.org` | Exit 0 mit Anmeldewarnung im Trockenlauf. Keine Veröffentlichung und kein Nachweis funktionierender Authentifizierung. |
| `npm view @brinkhagen/agentfast version --registry=https://registry.npmjs.org` | E404. Öffentlich über diese Abfrage nicht nachweisbar. Keine Aussage über private Berechtigungen oder Verfügbarkeit des Namens. |
| `node scripts/release-gate.mjs` | `publish: false`, keine Freigabe. Der [Kalender](../config/release-calendar.json) führt 0.7.1 und 0.8.0 trotz verstrichener Zieltermine als geplant. |

Die öffentlichen Aufgaben [Beta-Rückmeldungen #12](https://github.com/Brinkhagen/agentfast/issues/12), [npm #13](https://github.com/Brinkhagen/agentfast/issues/13) und [Symbolforschung #14](https://github.com/Brinkhagen/agentfast/issues/14) waren offen. In #12 lag nur ein Maintainer-Kommentar vor. Der geschlossene [Vergleich #5](https://github.com/Brinkhagen/agentfast/issues/5) ersetzt keine unabhängige Projektstudie. Ein geschütztes Publishing-Environment, tatsächlich erzwungene Reviews und ein erfolgreicher OIDC-Publish wurden nicht verifiziert.
