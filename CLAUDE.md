# CLAUDE.md — Projectcontext voor Claude Code

## Wat is dit project?

Een LTI 1.1 tool die integreert met Canvas LMS. Studenten slepen audio-componenten in de juiste volgorde (signaalketen). Scores gaan automatisch naar het Canvas gradeboek.

**Eigenaar:** Jelle Coremans (docent audio, EHB)
**Canvas instantie:** canvas.ehb.be
**Live URL:** https://pet-lti.fjhome.eu
**Lokaal (NAS):** http://192.168.10.25:3000

---

## Projectstructuur

```
pet-lti/
├── src/
│   └── server.js          ← Express + LTI 1.1 backend
├── public/
│   ├── tool.html          ← Studenteninterface (drag & drop)
│   └── admin.html         ← Docentenpaneel (scenario's + resultaten)
├── scenarios/
│   └── default.json       ← Ingebouwde scenario's (niet wijzigen via UI)
├── docker-compose.yml     ← NAS deployment
├── package.json
├── .env                   ← Nooit committen! Staat in .gitignore
├── .env.example
├── README.md
├── HANDLEIDING.md
└── CLAUDE.md              ← Dit bestand
```

---

## Architectuur

### Backend (server.js)
- **Express** server, geen LTI library (ltijs werkte niet → zelf geïmplementeerd)
- **LTI 1.1** handtekening validatie via HMAC-SHA1 (tijdelijk uitgeschakeld voor testfase)
- **Sessie** wordt opgeslagen via `sessionStorage` in de browser (niet cookies, want iframe)
- **MongoDB** via Mongoose voor scenario's en pogingen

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
Student klikt "Controleer antwoord"
  → frontend berekent score (breekpunt-logica)
  → POST /api/submit-score met session + score
  → server leest sourcedid + outcomeUrl uit sessie
  → server stuurt XML naar Canvas Outcomes API
  → score verschijnt in Canvas gradeboek
```

---

## Belangrijke context

### Wat werkt
- LTI launch vanuit Canvas (docent → admin, student → tool)
- Drag & drop oefening met slimme scoring
- Scenario's aanmaken via docentenpaneel
- Scores naar Canvas gradeboek
- sessionStorage voor sessie in iframe

### Tijdelijk uitgeschakeld voor testfase
- LTI 1.1 handtekening validatie (`if (true)` in launch route)
- Instructor check bij scenario opslaan (uitgecommentarieerd)

**Bij productie inschakelen:**
1. In `server.js` launch route: vervang `if (true)` door `if (validateLTI(req))`
2. In `server.js` POST /api/scenarios: uncomment de instructor check

### Bekende eigenaardigheden
- Canvas stuurt soms geen `sourcedid` mee → score wordt lokaal opgeslagen maar niet naar gradeboek gestuurd
- `tool.html` gebruikt `sessionStorage` → werkt niet als student tool in nieuw tabblad opent
- `node_modules` niet in git → bij eerste deploy op NAS doet de container `npm install`

---

## Deployment op NAS

**NAS:** ugreen DXP8800, IP 192.168.10.25
**Docker:** via ugreen Docker UI (niet Portainer — heeft Limited control)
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

---

## API endpoints

| Method | Route | Beschrijving |
|--------|-------|-------------|
| POST | `/launch` | LTI 1.1 launch vanuit Canvas |
| GET | `/api/scenarios` | Alle scenario's ophalen |
| POST | `/api/scenarios` | Nieuw scenario opslaan (docent) |
| DELETE | `/api/scenarios/:id` | Scenario verwijderen (docent) |
| POST | `/api/submit-score` | Score indienen naar Canvas |
| GET | `/api/results` | Resultaten bekijken (docent) |
| GET | `/health` | Healthcheck |

---

## Toekomstige verbeteringen

- [ ] LTI handtekening validatie terug inschakelen
- [ ] Instructor check terug inschakelen
- [ ] Geluid aan/uit per scenario instelbaar (docent)
- [ ] Meerdere pogingen bijhouden en beste score nemen
- [ ] Exporteer resultaten als CSV
- [ ] GDPR-conforme hosting (IT-dienst EHB vragen)
- [ ] LTI 1.3 overwegen als Canvas admin Developer Keys kan aanmaken

---

## Stijlafspraken

- **Taal:** Nederlands in UI, Engels in code comments
- **CSS:** geen frameworks, custom properties voor theming
- **JS:** vanilla, geen bundler
- **Commits:** beschrijvend in het Nederlands (bv. "Voeg localStorage toe voor formuliervelden")
