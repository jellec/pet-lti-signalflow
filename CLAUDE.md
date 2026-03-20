# CLAUDE.md — Projectcontext voor Claude Code

## Wat is dit project?

Een LTI 1.1 tool die integreert met Canvas LMS. Studenten slepen audio-componenten in de juiste volgorde (signaalketen). Scores gaan automatisch naar het Canvas gradeboek.

**Eigenaar:** Jelle Coremans (docent audio, EHB)
**Canvas instantie:** canvas.ehb.be
**Live URL:** https://pet-lti.fjhome.eu
**Lokaal (NAS):** http://192.168.10.25:3000

---

## Terminologie

| Term | Betekenis |
|------|-----------|
| **Opdracht** | Één drag-and-drop oefening met een signaalketen (vroeger "scenario") |
| **Oefenmodus** | Student krijgt directe feedback + kleuren na indienen |
| **Toetsmodus** | Student dient in zonder antwoord te zien; score gaat naar Canvas |
| **Toetsbank** | Groepering van opdrachten (gepland, nog niet geïmplementeerd) |

---

## Projectstructuur

```
pet-lti/
├── src/
│   └── server.js          ← Express + LTI 1.1 backend
├── public/
│   ├── tool.html          ← Studenteninterface (drag & drop)
│   └── admin.html         ← Docentenpaneel (opdrachten + resultaten)
├── scenarios/
│   └── default.json       ← Ingebouwde opdrachten (niet wijzigen via UI)
├── docker-compose.yml     ← NAS deployment
├── package.json
├── .env                   ← Nooit committen! Staat in .gitignore
├── .env.example
├── INSTALLATIE.md
└── CLAUDE.md              ← Dit bestand
```

---

## Architectuur

### Backend (server.js)
- **Express** server, geen LTI library (ltijs werkte niet → zelf geïmplementeerd)
- **LTI 1.1** handtekening validatie via HMAC-SHA1 (tijdelijk uitgeschakeld voor testfase)
- **Sessie** wordt opgeslagen via `sessionStorage` in de browser (niet cookies, want iframe)
- **MongoDB** via Mongoose voor opdrachten, pogingen en links

### Sessie flow
```
Canvas POST /launch
  → server valideert (tijdelijk uitgeschakeld)
  → server genereert base64 JSON sessie
  → server stuurt HTML pagina met sessionStorage.setItem()
  → browser redirect naar tool.html of admin.html
  → frontend leest sessie uit sessionStorage
  → API calls sturen session mee in request body/query
```

### Score flow
```
Student klikt "Indienen" of "Controleer antwoord"
  → frontend berekent score volgens ingesteld puntensysteem
  → POST /api/submit-score met session + score
  → server leest sourcedid + outcomeUrl uit sessie
  → server stuurt XML naar Canvas Outcomes API
  → score verschijnt in Canvas gradeboek
```

### Link-flow (beveiligd)
```
Docent klikt "Oefenlink" of "Toetslink" in admin
  → POST /api/links → server slaat { token, scenarioId, mode } op in MongoDB
  → docent kopieert URL: /tool.html?token=<64-hex>
Student opent link
  → GET /api/links/:token → server geeft { scenarioId, mode } terug
  → mode is niet aanpasbaar door student (staat server-side)
```

---

## Puntensystemen (per opdracht instelbaar)

| Modus | Werking |
|-------|---------|
| `all-correct` | Volledige punten als alles correct, anders 0 |
| `connections` | Punt per correcte verbinding tussen 2 blokjes + optionele bonus |
| `blocks` | Punt per blokje met correcte in- én uitgang + optionele bonus |
| `from-start` | Punten voor aaneengesloten correcte blokjes vanaf start + bonus |

Optionele bonusblokjes (flag `isOptional: true` op component): niet verplicht in de keten, maar geven `optionalBonus` punten als correct geplaatst.

---

## Belangrijke context

### Wat werkt
- LTI launch vanuit Canvas (docent → admin, student → tool)
- Drag & drop oefening met 4 instelbare puntensystemen
- Optionele bonusblokjes
- Opdrachten aanmaken, bewerken en verwijderen via docentenpaneel
- Groepen en subgroepen per opdracht
- Scores naar Canvas gradeboek
- Oefenmodus (feedback + kleuren) en toetsmodus (blind indienen)
- Beveiligde links via server-side token (mode niet aanpasbaar door student)
- Testmodus via `/testlogin?role=instructor` (alleen als `TEST_MODE=true` in .env)

### Tijdelijk uitgeschakeld voor testfase
- LTI 1.1 handtekening validatie (`if (true)` in launch route, server.js:~70)
- Instructor check bij opdracht opslaan (uitgecommentarieerd, server.js:~140)

**Bij productie inschakelen:**
1. In `server.js` launch route: vervang `if (true)` door `if (validateLTI(req))`
2. In `server.js` POST /api/scenarios: uncomment de instructor check
3. Zet `TEST_MODE=false` in `.env`

### Bekende eigenaardigheden
- Canvas stuurt soms geen `sourcedid` mee → score lokaal opgeslagen maar niet naar gradeboek
- `tool.html` gebruikt `sessionStorage` → werkt niet als student tool in nieuw tabblad opent
- `node_modules` niet in git → bij eerste deploy doet de container `npm install`
- Standaard-opdrachten in `default.json` kunnen via UI bewerkt worden → worden dan als eigen opdracht in MongoDB opgeslagen (origineel blijft intact)

---

## Deployment op NAS

**NAS:** ugreen DXP8800, IP 192.168.10.25
**Docker:** via ugreen Docker UI
**Map:** `/volume1/docker/stack-8-pet-lti/`
**Netwerken:**
- `intern` — extern netwerk, gedeeld met NPM (Stack 2)
- `pet-lti-intern` — intern netwerk tussen app en mongo

### Update uitrollen
```bash
# Op NAS via SSH
cd /volume1/docker/stack-8-pet-lti
git pull
docker restart pet-lti-app
```

### Logs bekijken
```bash
docker logs -f pet-lti-app
docker logs -f pet-lti-mongo
```

---

## Environment variabelen

| Variabele | Beschrijving |
|-----------|-------------|
| `APP_URL` | Publieke URL (https://pet-lti.fjhome.eu) |
| `LTI_KEY` | Canvas "Sleutel voor klant" |
| `LTI_SECRET` | Canvas "Gedeeld geheim" |
| `MONGODB_URI` | mongodb://pet-lti-mongo:27017/pet-lti |
| `PORT` | 3000 |
| `NODE_ENV` | production |
| `TEST_MODE` | `true` om `/testlogin` te activeren (NOOIT op productie) |

---

## API endpoints

| Method | Route | Beschrijving |
|--------|-------|-------------|
| POST | `/launch` | LTI 1.1 launch vanuit Canvas |
| GET | `/testlogin?role=instructor\|student` | Testmodus login (alleen als TEST_MODE=true) |
| GET | `/api/scenarios` | Alle opdrachten ophalen |
| POST | `/api/scenarios` | Nieuwe opdracht opslaan (docent) |
| PUT | `/api/scenarios/:id` | Opdracht bijwerken (docent) |
| DELETE | `/api/scenarios/:id` | Opdracht verwijderen (docent) |
| POST | `/api/links` | Beveiligde oefenen/toets-link aanmaken (docent) |
| GET | `/api/links/:token` | Link ophalen (publiek — student) |
| POST | `/api/submit-score` | Score indienen naar Canvas |
| GET | `/api/results` | Resultaten bekijken (docent) |
| GET | `/health` | Healthcheck |

---

## Toekomstige verbeteringen

- [ ] LTI handtekening validatie terug inschakelen
- [ ] Instructor check bij opslaan terug inschakelen
- [ ] Toets opbouwen uit meerdere opdrachten (multi-stap flow)
- [ ] Navigatie-instelling: kan student terug naar vorige opdracht?
- [ ] Exporteer resultaten als CSV
- [ ] Meerdere pogingen bijhouden, beste score tonen
- [ ] GDPR-conforme hosting (IT-dienst EHB vragen)
- [ ] LTI 1.3 overwegen als Canvas admin Developer Keys kan aanmaken

---

## Stijlafspraken

- **Taal:** Nederlands in UI, Engels in code comments
- **CSS:** geen frameworks, custom properties voor theming
- **JS:** vanilla, geen bundler
- **Commits:** beschrijvend in het Nederlands (bv. "Voeg oefenmodus toe")
- **Naamgeving:** "opdracht" in UI, `scenario` in code/API/DB (backwards compatibility)
