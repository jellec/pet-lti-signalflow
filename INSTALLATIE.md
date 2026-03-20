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
```
APP_URL=https://pet-lti.fjhome.eu
LTI_KEY=<willekeurige string 1>
LTI_ENCRYPTION_KEY=<willekeurige string 2>
```

Willekeurige strings genereren via SSH:
```bash
cat /proc/sys/kernel/random/uuid | tr -d '-'
# twee keer uitvoeren voor twee verschillende sleutels
```

---

## Stap 3 — Deployen via Portainer

1. Ga naar https://portainer.local.fjhome.eu
2. Stacks → + Add stack
3. Naam: stack-8-pet-lti
4. Plak de inhoud van docker-compose.yml
5. Voeg environment variabelen toe: APP_URL, LTI_KEY, LTI_ENCRYPTION_KEY
6. Deploy the stack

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

Zelfde patroon als immich.fjhome.eu.

---

## Stap 6 — Pi-hole (lokale toegang, optioneel)

Local DNS → DNS Records: pet-lti.local.fjhome.eu → 192.168.10.25
En extra proxy host in NPM met mkcert wildcard cert.

---

## Stap 7 — Testen

https://pet-lti.fjhome.eu/health        → {"status":"ok",...}
https://pet-lti.fjhome.eu/tool.html     → drag-and-drop in demo-modus

---

## Stap 8 — Canvas koppelen

Admin → Developer Keys → + Developer Key → LTI Key:

| Veld                              | Waarde                              |
|-----------------------------------|-------------------------------------|
| Key name                          | Audio Workflow Tool                 |
| Redirect URIs                     | https://pet-lti.fjhome.eu/          |
| Target Link URI                   | https://pet-lti.fjhome.eu/          |
| OpenID Connect Initiation URL     | https://pet-lti.fjhome.eu/login     |
| JWK Method                        | Public JWK URL                      |
| Public JWK URL                    | https://pet-lti.fjhome.eu/keys      |

LTI Advantage Services: alle drie de gradebook-opties aanzetten.
Noteer de Client ID.

Cursus → Settings → Apps → + App → By Client ID → voer Client ID in.

---

## Troubleshooting

Container start niet:
  docker logs pet-lti-app

NPM kan app niet bereiken:
  Controleer of pet-lti-app op het 'intern' netwerk zit (Portainer → Containers → Networks)

Cloudflare geeft 502:
  Wacht ~20s voor MongoDB healthcheck klaar is

Canvas geeft "Invalid LTI launch":
  Controleer alle URLs exact — APP_URL moet https://pet-lti.fjhome.eu zijn

---

## Backup

Voeg toe aan je bestaande backup:
  /volume1/docker/stack-8-pet-lti/.env
  /volume1/docker/stack-8-pet-lti/mongo-data/

MongoDB dump:
  docker exec pet-lti-mongo mongodump --db pet-lti --out /data/backup
