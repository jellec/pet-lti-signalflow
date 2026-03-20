# Stack 8 — pet-lti — Installatie

## Mapstructuur op NAS

```
/volume1/docker/stack-8-pet-lti/
├── Dockerfile
├── docker-compose.yml
├── .env                  ← aanmaken op basis van .env.example
├── package.json
├── src/
│   └── server.js
├── public/
│   ├── tool.html
│   └── admin.html
├── scenarios/
│   └── default.json
└── mongo-data/           ← automatisch aangemaakt door Docker
```

---

## Stap 1 — Bestanden kopiëren

Kopieer alles naar:
```
/volume1/docker/stack-8-pet-lti/
```

---

## Stap 2 — .env aanmaken

```bash
cp .env.example .env
```

Vul `.env` in:
```env
APP_URL=https://pet-lti.fjhome.eu
LTI_KEY=<willekeurige string>
LTI_SECRET=<willekeurige string>
MONGODB_URI=mongodb://pet-lti-mongo:27017/pet-lti
PORT=3000
NODE_ENV=production
TEST_MODE=false
```

Willekeurige strings genereren via SSH:
```bash
cat /proc/sys/kernel/random/uuid | tr -d '-'
# twee keer uitvoeren voor LTI_KEY en LTI_SECRET
```

---

## Stap 3 — Deployen via ugreen Docker UI

1. Open de Docker UI op het NAS
2. Voeg een nieuwe stack toe met de inhoud van `docker-compose.yml`
3. Naam: `stack-8-pet-lti`
4. Start de stack

---

## Stap 4 — Nginx Proxy Manager

Nieuwe Proxy Host in https://npm.local.fjhome.eu:

| Veld              | Waarde              |
|-------------------|---------------------|
| Domain Names      | pet-lti.fjhome.eu   |
| Scheme            | http                |
| Forward Hostname  | pet-lti-app         |
| Forward Port      | 3000                |
| Websockets        | Aan                 |

SSL tab: Request new Let's Encrypt certificate + Force SSL

---

## Stap 5 — Cloudflare Tunnel

In Cloudflare Zero Trust → Tunnels → ugreen-fjhome → Edit → Public Hostname → Add:

| Veld      | Waarde                  |
|-----------|-------------------------|
| Subdomain | pet-lti                 |
| Domain    | fjhome.eu               |
| Type      | HTTP                    |
| URL       | nginx-proxy-manager:80  |

---

## Stap 6 — Canvas koppelen (LTI 1.1)

Cursus → Settings → Apps → + App → Manual entry:

| Veld              | Waarde                              |
|-------------------|-------------------------------------|
| Name              | Audio Workflow PET                  |
| Consumer key      | waarde van LTI_KEY in .env          |
| Shared secret     | waarde van LTI_SECRET in .env       |
| Launch URL        | https://pet-lti.fjhome.eu/launch    |
| Domain            | pet-lti.fjhome.eu                   |

Custom fields toevoegen (optioneel):
```
custom_scenario_id=<id van een specifieke opdracht>
```

---

## Stap 7 — Testen

```
https://pet-lti.fjhome.eu/health           → {"status":"ok",...}
http://192.168.10.25:3000/testlogin?role=instructor  → docentenpaneel (TEST_MODE=true vereist)
http://192.168.10.25:3000/testlogin?role=student     → studentenview  (TEST_MODE=true vereist)
```

---

## Update uitrollen

```bash
# Op NAS via SSH
cd /volume1/docker/stack-8-pet-lti
git pull
docker restart pet-lti-app
```

---

## Troubleshooting

**Container start niet:**
```bash
docker logs pet-lti-app
```

**NPM kan app niet bereiken:**
Controleer of `pet-lti-app` op het `intern` netwerk zit (Docker UI → Containers → Networks)

**Cloudflare geeft 502:**
Wacht ~20s voor MongoDB healthcheck klaar is

**Canvas geeft "Invalid LTI launch":**
Controleer alle URLs exact — APP_URL moet `https://pet-lti.fjhome.eu` zijn (geen trailing slash)

---

## Backup

Voeg toe aan je bestaande backup:
```
/volume1/docker/stack-8-pet-lti/.env
/volume1/docker/stack-8-pet-lti/mongo-data/
```

MongoDB dump:
```bash
docker exec pet-lti-mongo mongodump --db pet-lti --out /data/backup
```
