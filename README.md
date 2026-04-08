# Pet-LTI — Audio Workflow Ordering Tool

LTI 1.1 tool voor Canvas waarmee studenten audio-signaalketen componenten in de juiste volgorde slepen. Scores worden automatisch naar het Canvas gradeboek gestuurd.

---

## Functionaliteit

- Drag-and-drop interface voor het ordenen van audio-componenten
- Slimme scoring: één fout in het midden maakt niet alles fout (breekpunt-logica)
- Segment-feedback: gedetailleerde terugkoppeling per deel van de keten
- Geluid aan/uit schakelaar
- Docentenpaneel: eigen scenario's aanmaken en resultaten bekijken
- Scores automatisch naar Canvas gradeboek via LTI 1.1 Outcomes API

---

## Technische stack

- **Backend**: Node.js + Express (LTI 1.1)
- **Database**: MongoDB (lokaal via Docker)
- **Frontend**: Vanilla HTML/CSS/JS
- **Deployment**: Docker op ugreen NAS
- **Tunnel**: Cloudflare Tunnel → Nginx Proxy Manager

---

## Installatie op ugreen NAS

### Vereisten
- Docker actief op de NAS
- Cloudflare Tunnel geconfigureerd
- Nginx Proxy Manager actief (Stack 2)
- MongoDB bereikbaar via Docker netwerk

### Stap 1 — Bestanden ophalen

```bash
cd /volume1/docker
git clone https://github.com/jellec/pet-lti.git stack-8-pet-lti
cd stack-8-pet-lti
```

### Stap 2 — .env aanmaken

```bash
cp .env.example .env
```

Vul in:
```
APP_URL=https://pet-lti.fjhome.eu
TIMEZONE=Europe/Brussels
NAS_LOCAL_IP=192.168.10.25
LTI_KEY=pet-lti-key
LTI_SECRET=AMn5yj7Zf/bMOhEPCnZm1szDYORIvUotiduNKmrg9D0=
MONGODB_URI=mongodb://pet-lti-mongo:27017/pet-lti
```

Genereer een sterk wachtwoord:
```bash
openssl rand -base64 32
```

### Stap 3 — Docker netwerk aanmaken (eenmalig)

Het `pet-lti-intern` netwerk wordt automatisch aangemaakt door Docker Compose.
Het `intern` netwerk moet al bestaan (aangemaakt door Stack 2).

### Stap 4 — Deployen via ugreen Docker app

1. Ga naar de ugreen Docker UI
2. Nieuwe stack → plak inhoud van `docker-compose.yml`
3. Voeg environment variabelen toe (uit `.env`)
4. Deploy

### Stap 5 — Nginx Proxy Manager

Nieuwe proxy host:

| Veld | Waarde |
|------|--------|
| Domain | `pet-lti.fjhome.eu` |
| Forward Hostname | `pet-lti-app` |
| Forward Port | `3000` |
| Websockets | Aan |
| SSL | Let's Encrypt + Force SSL |

### Stap 6 — Cloudflare Tunnel

Zero Trust → Tunnels → ugreen-fjhome → Public Hostname → Add:

| Veld | Waarde |
|------|--------|
| Subdomain | `pet-lti` |
| Domain | `fjhome.eu` |
| Type | `HTTP` |
| URL | `nginx-proxy-manager:80` |

### Stap 7 — Testen

```
https://pet-lti.fjhome.eu/health
→ {"status":"ok","version":"2.0.0","lti":"1.1"}
```

---

## Canvas koppelen

### App toevoegen aan cursus

Cursus → Instellingen → Apps → App toevoegen → Handmatige invoer:

| Veld | Waarde |
|------|--------|
| Naam | Pet LTI |
| Sleutel voor klant | waarde van `LTI_KEY` in `.env` |
| Gedeeld geheim | waarde van `LTI_SECRET` in `.env` |
| URL starten | `https://pet-lti.fjhome.eu/launch` |
| Privacyniveau | **Publiek** |

### Opdracht aanmaken

1. Cursus → Opdrachten → + Opdracht
2. Stel punten in (bv. 20)
3. Type inzending → **Externe tool**
4. URL invoeren: `https://pet-lti.fjhome.eu/launch`
5. **Nieuw tabblad uit**
6. Opslaan (eerst leeg opslaan, dan URL toevoegen)

### Optioneel: specifiek scenario koppelen

Voeg toe aan de app-configuratie onder "Aangepaste velden":
```
custom_scenario_id=live-basis
```

---

## Updates uitrollen

Op de NAS:
```bash
cd /volume1/docker/stack-pet-1-lti
git pull
docker restart pet-lti-app
```

---

## Backup

Dagelijks backuppen:
```bash
/volume1/docker/stack-pet-1-lti/.env
/volume1/docker/stack-pet-1-lti/mongo-data/
```

MongoDB dump:
```bash
docker exec pet-lti-mongo mongodump --db pet-lti --out /data/backup
```



