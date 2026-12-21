<p align="center"><img src="docs/assets/wacrew-mark.svg" alt="WACrew" width="96"></p>

<h1 align="center">WACrew</h1>

<p align="center">
  <b>Eine KI, die dein WhatsApp in deiner eigenen Stimme beantwortet, damit Kunden mit dir sprechen, nicht mit einem Bot.</b><br>
  Sie sortiert jede Gruppe und jeden Chat danach, wer am längsten gewartet hat, schreibt mit deiner Zeichensetzung und deinem Rhythmus<br>
  und liefert in menschlichem Tempo. Du bestätigst jede Antwort oder lässt einen Chat auf automatisch laufen.<br>
  Open Source, selbst gehostet, mit einem MCP-Server, damit auch Claude Code, Cursor oder Codex in den Chats arbeiten können.
</p>

<p align="center">
  <a href="https://railway.com/deploy/wacrew?referralCode=8ZIi5q&utm_medium=integration&utm_source=template&utm_campaign=readme"><img alt="Deploy on Railway" src="https://railway.com/button.svg" height="32"></a>
  <a href="https://www.hostinger.com/vps-hosting?REFERRALCODE=ORISHODIRBUH"><img alt="Deploy on Hostinger" src="docs/assets/deploy-hostinger-en.svg" height="32"></a>
  <br><sub>Ein Klick bei Railway, ein VPS mit 20 % Rabatt bei Hostinger (Empfehlungslinks, die helfen, das Projekt zu finanzieren), oder <a href="#schnellstart">auf dem eigenen Rechner ausführen</a>.</sub>
</p>

<p align="center">
  <a href="./LICENSE"><img alt="License: Apache 2.0" src="https://img.shields.io/badge/license-Apache_2.0-blue.svg" height="20"></a>
  <a href="https://nodejs.org"><img alt="Node 20+" src="https://img.shields.io/badge/node-%E2%89%A520-43853d.svg" height="20"></a>
  <a href="https://github.com/WhiskeySockets/Baileys"><img alt="Built with Baileys" src="https://img.shields.io/badge/built%20with-Baileys-25D366.svg" height="20"></a>
  <a href="https://github.com/sponsors/sumioshi"><img alt="Sponsor" src="https://img.shields.io/github/sponsors/sumioshi?label=Sponsor&logo=githubsponsors&color=ea4aaa" height="20"></a>
  <a href="https://modelcontextprotocol.io"><img alt="MCP server" src="https://img.shields.io/badge/MCP-37%20tools-6366f1.svg" height="20"></a>
  <a href="https://www.npmjs.com/package/wacrew-mcp"><img alt="npm" src="https://img.shields.io/npm/v/wacrew-mcp.svg?label=npm" height="20"></a>
  <a href="https://glama.ai/mcp/servers/sumioshi/wacrew"><img alt="Glama score" src="https://glama.ai/mcp/servers/sumioshi/wacrew/badges/score.svg" height="20"></a>
</p>

<p align="center">
  <a href="https://m8ven.ai/mcp/sumioshi-wacrew-nirsqy?s=readme"><img alt="M8ven Score" src="https://m8ven.ai/badge/mcp/sumioshi-wacrew-nirsqy" height="20"></a>
</p>

<p align="center"><a href="https://vibehub.academy/"><img alt="Supported by Vibehub Academy" src="docs/assets/apoio-vibehub-en.svg" height="32"></a></p>

<p align="center"><a href="https://wacrew.com.br">wacrew.com.br</a> · <a href="./README.md">Read in English</a> · <a href="./README.pt-BR.md">Leia em português</a> · <a href="./README.es.md">Leer en español</a> · ⭐ <b>Wenn WACrew dir hilft, hilft ein Stern anderen, es zu finden.</b></p>

<p align="center"><img src="docs/screenshots/demo-auto.gif" width="551" alt="Die KI entwirft eine Antwort; schaltet man AUTO ein, tippt sie und antwortet von allein"></p>

<p align="center"><a href="https://wacrew.com.br/en/#video"><img src="docs/assets/vsl-en.jpg" width="640" alt="Das 55-Sekunden-Video ansehen: vom WhatsApp-Chaos zu jedem beantworteten Kunden"></a><br><sub>▶ Das 55-Sekunden-Video ansehen</sub></p>

> Dies ist eine Übersetzung des [englischen README](./README.md), das bei Abweichungen maßgeblich ist.

## Warum

Wenn du über WhatsApp verkaufst oder Arbeit lieferst, kennst du die Szene: vierzig Kundengruppen, eine vierminütige Sprachnachricht mitten in einem Thread, der Bug-Screenshot, der im Verlauf verloren geht, und der Kunde, der vor drei Tagen geschrieben hat und den niemand gesehen hat.

Ein Chatbot löst das nicht. Fertigantworten lesen sich wie ein Roboter, Kunden merken es, und die Beziehung kühlt ab. WACrew arbeitet anders:

- **Niemand wartet.** Jede Gruppe und jeder Chat landet in einer Warteschlange, älteste Wartezeit zuerst, mit bereits transkribierten Sprachnachrichten.
- **Es klingt wie du.** Antworten folgen deiner Zeichensetzung, deinen Eröffnungen und deinem Rhythmus, gemessen an deinen eigenen Nachrichten, und bestehen eine Prüfung, die Roboter-Floskeln blockiert, bevor sie rausgehen.
- **Es bewegt sich wie ein Mensch.** Lesebestätigung, Tippen, Pausen zwischen den Sprechblasen, und es stoppt, wenn der Kunde wieder schreibt oder du vom Handy aus antwortest.
- **Du bleibst verantwortlich.** Der Bestätigungsmodus ist die Voreinstellung: Nichts geht ohne dein OK raus. Fragt ein Kunde, ob es eine KI ist, lügt es nicht; es stoppt und gibt den Chat an dich zurück.

![Ein Kundengespräch in WACrew: KI-Antworten in Sprechblasen, mit Vertrag, Personen und Notizen des Kunden an der Seite](docs/screenshots/caixa-conversa.webp)

**Die Engine, die es menschlich lesen lässt:**

| 2 | 25+ | 60 | ~30 s |
|:---:|:---:|:---:|:---:|
| Schreibfähigkeiten: deine Stimme und dein Umgang mit Kunden | Code-Regeln, die Roboter-Floskeln blockieren | Verlaufnachrichten, die vor der Antwort gelesen werden | Median bis zum Tippbeginn in einem Live-Chat |

## Was es tut

**Niemand wartet.** Jede Gruppe und jeder Direktchat landet in einer Warteschlange, sortiert nach Wartezeit. Die Gruppe eines Kunden und seine privaten Chats erscheinen zusammen, direkt aufeinanderfolgende Nachrichten werden zu einem Block zusammengefasst, und Sprachnachrichten kommen transkribiert an.

**Schreibt wie du, liefert wie ein Mensch.** Die KI liest den Verlauf und schreibt mit deiner Zeichensetzung, deinen Eröffnungen und deinem Rhythmus, gemessen an deinen eigenen früheren Nachrichten. Bevor etwas rausgeht, blockiert eine deterministische Prüfung Roboter-Klischees, wiederholte Entschuldigungen und doppelte Sprechblasen (der generische Teil davon ist auch eine eigenständige Bibliothek, [botsmell](https://github.com/sumioshi/botsmell)). Die Zustellung kommt mit Lesebestätigung, Tippanzeige und Pausen, und sie stoppt von allein, wenn der Kunde wieder schreibt oder du vom Handy aus antwortest.

**Du behältst die Kontrolle.** Im Modus *Bestätigen* (der Voreinstellung) wird nichts ohne dein OK gesendet. Der Modus *Autonom* wird pro Chat eingeschaltet. Jede Nachricht zeichnet auf, wer sie geschrieben hat: du am Handy, du im Panel, ein Teammitglied oder die KI.

| | |
|---|---|
| ![Heute-Ansicht: wer wartet, KI-Aktivität, Signale und der heutige Kalender](docs/screenshots/hoje.webp) **Heute.** Wer wartet und wie lange, was die KI tut, Signale und die heutige Agenda. | ![2D-Pixel-Art-Büro mit einem Schreibtisch pro Kundenprojekt](docs/screenshots/escritorio.webp) **2D-Büro.** Ein Schreibtisch pro Projekt. Wenn ein Kunde schreibt, wird der Schreibtisch sofort rot, mit Ton. |
| ![Dashboard mit Nachrichtenaufkommen, Erstantwortzeit und wer geantwortet hat](docs/screenshots/dashboard.webp) **Dashboard.** Aufkommen, Erstantwortzeit, wer geantwortet hat, die aktivsten Kunden und Lieferungen pro Monat. | ![Kunden-Kanban mit Wartezeit, Tags und letzter Nachricht](docs/screenshots/clientes-quadro.webp) **Kunden.** Tabellen- und Board-Ansicht mit Vertrag, Lieferungen und Wartezeit pro Kunde. |
| ![Kunden-Schublade mit dem Coding-Agent, der im Repository des Projekts läuft](docs/screenshots/ficha-agente-orca.webp) **Agent-Brücke (optional).** Wenn du [Orca](https://onorca.dev) nutzt, zeigt die Kunden-Schublade den Coding-Agent, der im Repo dieses Projekts arbeitet, und lässt dich ihm Befehle schicken. | ![Wöchentliche Google-Kalender-Ansicht im Panel](docs/screenshots/agenda.webp) **Kalender.** Dein Google-Kalender im Panel, bearbeitbar von dir oder von der KI. |

Mehr Ansichten in [`docs/screenshots/`](docs/screenshots): Organigramm, Teamzugriff, Benachrichtigungen, Projektlinks, Einstellungen und die Befehlspalette.

## Wie es funktioniert

```
                          ┌────────────────────────────┐
  WhatsApp ─► collector ─►│  data/<chat>/              │◄─► web panel (Next.js, :3000)
  (Baileys)   (daemon)    │  messages.jsonl + media    │
                          │  transcripts, notes, state │◄─► MCP server (your coding agent)
                          └─────────────┬──────────────┘
                     transcriber (MLX on Apple Silicon, or an API)
```

- **Collector** (`src/`): ein Baileys-Daemon (WhatsApp Web Multi-Device, ohne Browser). Baileys ist hinter Ports und Adaptern in `src/whatsapp/` isoliert. Er schreibt jede Nachricht, Reaktion und Mediendatei nach `data/<chat>/` und betreibt die Zustellwarteschlange, die Antworten in menschlichem Tempo sendet.
- **Panel** (`web/`): Next.js 16 + React 19. Inbox, Gesprächsansicht, Kunden, Dashboard, Kalender, Team, 2D-Büro, Einstellungen. Live-Updates über SSE.
- **MCP-Server** (`web/mcp/server.ts`): 37 Tools über dieselben Daten, für Claude Code, Codex, Antigravity, Gemini CLI, Qwen Code oder jeden MCP-Client.
- **Transcriber** (`transcriber/`): Whisper large-v3 via MLX, bei Bedarf geladen und bei Inaktivität wieder freigegeben. Außerhalb eines Macs setze `TRANSCRIBE_BACKEND=openrouter`.
- **Lokal oder in der Cloud.** Führe alles auf deinem eigenen Rechner aus, oder stelle Collector und Panel rund um die Uhr bereit mit dem mitgelieferten `Dockerfile` (eine `railway.json` liegt bei). Der lokale MCP kann direkt aus dem Cloud-Panel lesen (`WAC_MCP_REMOTE=1`) und lädt Medien bei Bedarf herunter.

## Schnellstart

Voraussetzungen: Node.js 20+, `ffmpeg` und ein WhatsApp-Konto zum Koppeln. Lokale Transkription braucht Apple Silicon (`uv tool install mlx-whisper`).

```bash
git clone https://github.com/sumioshi/wacrew && cd wacrew
npm install && npm --prefix web install
cp .mcp.json.example .mcp.json
npm run dev          # collector + panel + transcriber + notifier
```

Öffne `http://localhost:3000/config`, scanne den QR-Code (WhatsApp › Verknüpfte Geräte › Gerät verknüpfen), wähle die Gruppen aus, denen du folgen willst, und markiere, wer zu deinem Team gehört. Die Sitzung wird in `auth/` gespeichert und verbindet sich von allein neu.

**Rund um die Uhr auf einem VPS betreiben.** WACrew zeichnet nur auf, was ankommt, während es läuft: Ist dein Rechner aus, erreichen Nachrichten aus dieser Zeit weder den Verlauf noch die Warteschlange. Das Repo liefert eine `docker-compose.yml` mit einem persistenten Volume für die WhatsApp-Sitzung und die Daten:

```bash
cp .env.example .env   # set PANEL_USER and PANEL_PASS
docker compose up -d
```

**Ohne Compose.** Dasselbe Image läuft mit einfachem Docker. Das benannte Volume behält die WhatsApp-Sitzung und die Daten, wenn der Container neu erstellt wird:

```bash
docker run -d --name wacrew --restart unless-stopped \
  -p 3000:3000 \
  -v wacrew-data:/data \
  -e NODE_ENV=production -e PORT=3000 \
  -e AUTH_DIR=/data/auth -e DATA_DIR=/data/data \
  -e WAC_DATA_DIR=/data/data \
  -e GROUPS_CONFIG=/data/groups.config.json \
  -e WAC_GROUPS_CONFIG=/data/groups.config.json \
  -e PANEL_USER=admin -e PANEL_PASS='change-this-password' \
  ghcr.io/sumioshi/wacrew:latest
```

Öffne dann `http://localhost:3000/config`, um den QR-Code zu scannen.

<a href="https://www.hostinger.com/vps-hosting?REFERRALCODE=ORISHODIRBUH"><img alt="Deploy on Hostinger" src="docs/assets/deploy-hostinger-en.svg" height="32"></a> <a href="https://railway.com/deploy/wacrew?referralCode=8ZIi5q&utm_medium=integration&utm_source=template&utm_campaign=generic"><img alt="Deploy on Railway" src="https://railway.com/button.svg" height="32"></a>

<sub>Empfehlungslinks: Du bekommst einen Rabatt oder Guthaben, und das Projekt verdient eine Provision, die hilft, es gepflegt zu halten. Bei Railway richtet das Template Volume, Login und ein generiertes Passwort für dich ein.</sub>

**Andere Clouds.** Führe das vorgefertigte Image `ghcr.io/sumioshi/wacrew` aus oder baue das `Dockerfile` auf einem beliebigen Host mit einem Volume unter `/data`. Setze `PANEL_USER` und `PANEL_PASS`, um das Panel mit einem Login zu schützen; ohne sie ist das Panel offen, was nur auf localhost in Ordnung ist.

## MCP-Tools

Der Server wird über `.mcp.json` registriert (Projekt-Scope). Claude Code und Qwen Code lesen ihn und fragen bei der ersten Nutzung um Erlaubnis.

**Auf claude.ai (ohne Installation).** Wenn das Panel online ist, füge es als eigenen Connector hinzu: Settings → Connectors → Add custom connector, füge `https://your-panel.example.com/mcp` ein und melde dich mit deinem Panel-Login an. Du wählst nur lesen oder lesen und senden; verbundene Apps werden unter Settings → AI apps aufgelistet (und können dort getrennt werden). Funktioniert auch in den mobilen Claude-Apps. Details in [docs/mcp-remoto.md](./docs/mcp-remoto.md).

**Über npm, ohne Klonen.** Wenn das Panel auf einem VPS läuft, füge den MCP mit [`wacrew-mcp`](./packages/mcp) zu einem beliebigen Client hinzu:

```bash
claude mcp add wacrew -e WAC_CLOUD_URL=https://your-panel.example.com \
  -e WAC_CLOUD_USER=admin -e WAC_CLOUD_PASS=change-me -- npx -y wacrew-mcp
```

**Antigravity-Plugin.** Das Repo ist auch ein Antigravity-Plugin, mit dem MCP und den Skills (`plantao`, `autonomo`, `link-whatsapp`, `comunicacao-cliente`):

```bash
agy plugin install https://github.com/sumioshi/wacrew
```

Es wird ausgeschaltet installiert. Öffne `/plugin` (oder Customizations im Editor), schalte WACrew ein und trage Panel-URL, Login und Passwort ein; weitere Konten kommen nach einem Leerzeichen ins URL-Feld, wie unten. Um nur den MCP hinzuzufügen, kommen die Flags vor den Namen:

```bash
agy mcp add -e WAC_CLOUD_URL=https://your-panel.example.com \
  -e WAC_CLOUD_USER=admin -e WAC_CLOUD_PASS=change-me wacrew npx -y wacrew-mcp
```

**Mehr als ein WhatsApp.** Ein Server kann mit mehreren Panels sprechen. Füge die anderen in `WAC_CONTAS` als `name=https://login:password@address` hinzu, durch Leerzeichen getrennt (oder hänge sie nach der Hauptadresse in `WAC_CLOUD_URL` an). Jedes Tool nimmt dann einen optionalen `conta`-Parameter, und der Agent wählt das Konto pro Aufruf. `WAC_CONTA_NOME` benennt das Standardkonto:

```bash
claude mcp add wacrew -e WAC_CLOUD_URL=https://work.example.com \
  -e WAC_CLOUD_USER=admin -e WAC_CLOUD_PASS=change-me -e WAC_CONTA_NOME=work \
  -e WAC_CONTAS="personal=https://admin:other-pass@personal.example.com" -- npx -y wacrew-mcp
```

| Bereich | Tools |
|---|---|
| Lesen | `listar_grupos`, `ler_mensagens`, `buscar`, `listar_contatos`, `caixa_de_entrada`, `novidades`, `resumo_do_dia`, `ler_notas`, `estado_triagem` |
| Medien | `transcrever`, `ver_imagem`, `ver_video`, `assistir_video`, `ler_documento` |
| Antworten | `preparar_resposta`, `revisar_texto`, `responder`, `responder_midia`, `editar_mensagem`, `reagir`, `status_envio`, `cancelar_envio`, `gerar_voz` |
| Triage und CRM | `marcar_resolvido`, `silenciar_grupo`, `anotar`, `etiquetar`, `alertar_chat`, `definir_modo`, `definir_contrato`, `registrar_feature`, `dashboard`, `editar_perfil` |
| Kalender | `agenda_ver`, `agenda_marcar`, `agenda_editar`, `agenda_apagar` |

Highlights:

- `buscar` findet Text **auch in Transkripten**.
- `ver_imagem` und `ver_video` übergeben die Medien an das Modell, was bei Bug-Screenshots praktisch ist. Bei `assistir_video` sieht sich ein Gemini-Modell ein Video mit Ton an, angehängt oder über einen Link.
- `responder` gibt ein **Ticket** zurück. Die Nachricht geht später in menschlichem Tempo raus: Sekunden in einem Live-Chat, Minuten bis Stunden in einem kalten. Das Ticket wird unterbrochen, wenn der Kunde schreibt oder du von Hand antwortest. `status_envio` verfolgt es, `cancelar_envio` bricht es ab.
- `gerar_voz` misst, wie du schreibst, anhand der Nachrichten, die du selbst getippt hast (was die Automatisierung gesendet hat, bleibt außen vor), und gibt eine fertige Voice-Skill für deinen Agent zurück, aufgeteilt in Arbeit und privat.
- `preparar_resposta` gibt deinen aktuellen Stil zurück und was der Kunde offen gelassen hat. Übergebe 2 oder 3 `candidatos` an `responder`, und der am wenigsten untypische wird gesendet.

Tool-Namen sind auf Portugiesisch, weil das Projekt in Brasilien begonnen hat. Die Beschreibungen sind für jedes Modell klar genug, aber wenn du englische Prompts schreibst, findest du hier, was jeder Name bedeutet.

<details>
<summary><strong>Alle 37 Tools, mit der englischen Bedeutung und wann man sie benutzt</strong></summary>

| Tool | Englisch | Wann man es benutzt |
|---|---|---|
| `listar_grupos` | list groups | Hier anfangen: listet jeden erfassten Chat (Gruppen und DMs) und den `slug`, den die anderen Tools nehmen. |
| `ler_mensagens` | read messages | Verlauf eines Chats lesen, Text plus bereits erstellte Transkripte; nach Datum filtern und begrenzen. |
| `buscar` | search | Einen Begriff in Nachrichten und Transkripten finden. |
| `transcrever` | transcribe | Ein Audio/Video per `mediaPath` oder `id` transkribieren, oder einen Stapel von bis zu 8 ausstehenden; nutzt den Cache. |
| `resumo_do_dia` | summary of the day | Alle Nachrichten eines Chats an einem bestimmten Tag holen, um sie zusammenzufassen. |
| `ver_imagem` | see image | Ein echtes Bild (Screenshot, Sticker) an das Modell übergeben. |
| `ver_video` | see video | Ein paar Standbilder aus einem Video oder GIF ziehen, ohne Ton und ohne Kosten. |
| `assistir_video` | watch video | Gemini das ganze Video mit Ton ansehen lassen und berichten, was gezeigt und gesagt wird, mit Zeitstempeln. |
| `ler_documento` | read document | Den Textinhalt eines Dokuments lesen, das ein Kunde geschickt hat (PDF, .docx, .txt, .csv). |
| `listar_contatos` | list contacts | Herausfinden, wer wer ist: Name, Rolle (ich/Team/Kunde), DM-Jid und der DM-Slug. Immer `busca` übergeben. |
| `preparar_resposta` | prepare reply | Schritt 1 beim Senden: vor dem Schreiben aufrufen; gibt aktuellen Stil zurück und was der Kunde offen gelassen hat. |
| `revisar_texto` | review text | Schritt 2: prüft einen bereits geschriebenen Entwurf, ohne ihn zu senden. |
| `responder` | reply | Text an eine Gruppe oder einen DM senden; gibt ein Ticket zurück, die Nachricht geht in menschlichem Tempo raus. |
| `responder_midia` | reply with media | Eine Datei senden: Bild mit Bildunterschrift, Dokument/PDF, Sprachnachricht oder Video. |
| `cancelar_envio` | cancel send | Eine geplante oder laufende Zustellung abbrechen; bereits abgegangene Sprechblasen bleiben. |
| `status_envio` | send status | Den Status einer Zustellung prüfen, nach Chat oder nach Ticket. |
| `editar_mensagem` | edit message | Eine bereits von dir oder von der Automatisierung gesendete Nachricht bearbeiten. |
| `reagir` | react | Mit einem Emoji auf eine Nachricht reagieren. |
| `editar_perfil` | edit profile | Das WhatsApp-Profil des Operators ändern: Name, Info/Status und/oder Foto. |
| `marcar_resolvido` | mark resolved | Einen Chat bis zu einem bestimmten Zeitpunkt aus der ausstehenden Warteschlange nehmen; eine spätere Kundennachricht holt ihn zurück. |
| `silenciar_grupo` | mute group | Einen Chat stumm schalten oder entstummen: Nachrichten werden weiter erfasst, aber er verlässt die Warteschlange und warnt nicht mehr. |
| `anotar` | annotate | Die freie Mini-CRM-Notiz eines Chats schreiben und die gesamte vorherige Notiz ersetzen. |
| `ler_notas` | read notes | Die mit `anotar` gespeicherten Notizen lesen. |
| `alertar_chat` | alert chat | Die Mac-Benachrichtigung für den Menschen ein- oder ausschalten, wenn ein Kunde in einem Chat schreibt. |
| `definir_modo` | set mode | Einen Chat auf autonom (die KI sendet ohne zu fragen) oder bestätigen (Voreinstellung: wartet auf dein OK) setzen. |
| `novidades` | what's new | Neue Nachrichten aus den Chats holen, die für Warnungen markiert sind, seit der letzten Prüfung, und sie als gesehen markieren. |
| `etiquetar` | tag | Die Tags eines Chats setzen (Firma/Vertrag/privat). |
| `definir_contrato` | set contract | Den kommerziellen Status eines Chats setzen: Status, Beginn/Ende, Monatswert und Notiz. |
| `registrar_feature` | register feature | Ein an einen Kunden geliefertes Feature erfassen. |
| `dashboard` | dashboard | Geschäftsansicht pro Kunde: Aktivität, Vertrag, Lieferungen und die Warnsignale. |
| `caixa_de_entrada` | inbox | Wer auf eine Antwort wartet und in welchem Projekt, über alle erfassten Chats hinweg. |
| `estado_triagem` | triage state | Vollständiger Triage-Status: gelöst, stumm, Notizen, zuletzt gesehen, Copilot, Warnung, Autonomie, Tags, Agent und Ausführender. |
| `agenda_ver` | view calendar | Den Google-Kalender des Operators über ein Datumsfenster lesen (Voreinstellung heute plus 7 Tage). |
| `agenda_marcar` | create event | Ein Ereignis im Google-Kalender erstellen. |
| `agenda_editar` | edit event | Ein Ereignis ändern; nur die Felder, die du übergibst. |
| `agenda_apagar` | delete event | Ein Ereignis im Google-Kalender löschen. |
| `gerar_voz` | generate voice | Messen, wie der Operator schreibt, und eine fertige Voice-Skill zurückgeben, aufgeteilt in Arbeit und privat. |

</details>

## Konfiguration

Alles hat einen Standardwert. Kopiere `.env.example` nach `.env` und passe an, was du brauchst.

| Variable | Was sie tut |
|---|---|
| `PANEL_USER`, `PANEL_PASS` | Panel-Login. Erforderlich, wenn das Panel aus dem Internet erreichbar ist. |
| `OPENROUTER_API_KEY` | Haltungsprüfung vor dem Senden, Video-Ansehen und API-Transkription. |
| `COPILOT_PROVIDER`, `ANTHROPIC_API_KEY`, `COPILOT_OPENAI_API_KEY` | Der Copilot im Panel (Anthropic oder eine beliebige OpenAI-kompatible API). |
| `TRANSCRIBE_BACKEND` | `mlx` (lokal, Standard auf einem Mac), `openrouter` oder `whispercpp` (lokales whisper.cpp unter Linux/Windows). |
| `WAC_WHISPERCPP_BIN`, `WAC_WHISPERCPP_MODEL` | Mit `TRANSCRIBE_BACKEND=whispercpp`: Pfad zur `whisper-cli`-Binärdatei (Standard `whisper-cli`, wird auf PATH gesucht) und zur ggml-Modelldatei (zum Beispiel `ggml-large-v3.bin`). |
| `WAC_MCP_REMOTE`, `WAC_CLOUD_URL`, `WAC_CLOUD_USER`, `WAC_CLOUD_PASS` | Den lokalen MCP und die Synchronisation auf dein Cloud-Panel zeigen lassen. |
| `WAC_NOME_OPERADOR`, `WAC_SKILL_VOZ` | Dein Vorname und die Voice-Skill, die die KI vor dem Schreiben lädt. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Kalender und Google-Anmeldung. |
| `CONTROL_TOKEN` | Bearer-Token für die externe Steuerungs-API. |
| `DATA_DIR`, `AUTH_DIR`, `LOG_LEVEL` | Wo Daten und Sitzung liegen, und wie ausführlich geloggt wird. |

Siehe [`.env.example`](.env.example) für die vollständige Liste der Variablen, mit Standardwerten.

Es gibt auch eine öffentliche REST-API, dokumentiert in [`docs/api-v1.md`](docs/api-v1.md).

## Was gespeichert wird

```
data/<chat>/
  messages.jsonl     one line per message (the AI's "database")
  reactions.jsonl    emoji reactions
  log.md             the same conversation, human-readable
  audio/ video/ image/ document/ transcripts/
```

`data/`, `auth/`, `.env` und `groups.config.json` sind git-ignored. Commite sie niemals.

## Vor der Nutzung lesen

- **Dies ist nicht die offizielle WhatsApp-API.** WACrew verknüpft sich über Baileys als ein weiteres Gerät mit deinem Konto. Es ist gebaut, um Menschen zu antworten, die ohnehin schon mit dir sprechen. Massennachrichten und kalte Ansprache können deine Nummer sperren lassen.
- **Kein alter Verlauf.** Die Erfassung beginnt, wenn du die Nummer koppelst.
- **Senden ist echt.** Das Panel und die Steuerungs-API senden Nachrichten als du. Halte sie auf localhost oder hinter einem Login.
- WACrew ist ein unabhängiges Projekt, nicht mit WhatsApp oder Meta verbunden.

## Mitmachen

Wenn WACrew dir Zeit spart, erwäge, [das Projekt zu sponsern](https://github.com/sponsors/sumioshi). Es bezahlt die Stunden, die es gepflegt halten.

Issues und Pull-Requests sind willkommen.

```bash
npm test            # Vitest
npx tsc --noEmit    # typecheck
```

Geteilte Logik zwischen Panel und MCP liegt in `web/lib/`. Siehe [CONTRIBUTING.md](./CONTRIBUTING.md).

Der Ordner `web/` enthält das Panel, `web/lib/` (gemeinsam mit dem MCP-Server) und den MCP-Server selbst in `web/mcp/server.ts`. Starte alles mit `npm run dev` vom Repo-Stamm. Daten liegen in `WAC_DATA_DIR`, die Konfiguration kommt aus der `.env` im Stamm. npm ist der einzige unterstützte Paketmanager, also nutze kein yarn, pnpm oder bun.

## Sponsoren

WACrew ist kostenlos und Open Source. Sponsoren halten es gepflegt und bekommen ihren Namen oder ihr Logo hier.

<a href="https://github.com/sponsors/sumioshi"><img src="https://img.shields.io/badge/Become%20the%20first%20sponsor-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Become the first sponsor" height="28"></a>

## Lizenz

[Apache 2.0](./LICENSE) © [Rodrigo Sumioshi](https://rodrigosumioshi.com). Siehe [NOTICE](./NOTICE).
