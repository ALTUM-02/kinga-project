# Kinga — Threat Scanner

Kinga checks **emails, SMS/WhatsApp messages, links, QR codes, mobile apps, files, passwords and phone unlock patterns** for scams and malware. Each check gives a **risk percentage (0–100%)**, a verdict, a breakdown by category, the highlighted evidence and clear advice on how to stay protected. It also includes a **"Try to catch me"** game where a simulated hacker attacks your password or pattern and lists every guess it tried.

| Layer | Stack |
|---|---|
| Backend | Django 5 · Graphene-Django (GraphQL) · PostgreSQL or SQLite · token auth |
| Frontend | React 19 · TypeScript · Vite |
| Deploy | Docker Compose (Postgres + gunicorn + nginx) or Ubuntu + systemd + nginx |

---

## Project structure

```
kinga-project/
├── backend/                     Django + GraphQL API
│   ├── config/                  settings, urls, root schema, wsgi/asgi
│   ├── scanner/
│   │   ├── engines/             detection engines (pure Python, no Django)
│   │   │   ├── common.py        Finding/Result, scoring, verdicts, advice
│   │   │   ├── urls.py          link analysis (look-alikes, decoys, TLDs…)
│   │   │   ├── messages.py      email, SMS (English + Kiswahili), QR content
│   │   │   ├── apps.py          fake-app / permission analysis
│   │   │   ├── files.py         file & virus heuristics, SHA-256, entropy
│   │   │   └── intel.py         live intel: RDAP domain age, Safe Browsing, VirusTotal
│   │   ├── models.py            Scan (history), ApiToken (hashed bearer tokens)
│   │   ├── auth.py              bearer-token middleware, client id, rate limit
│   │   ├── schema.py            GraphQL queries & mutations
│   │   ├── admin.py, tests.py, migrations/
│   ├── requirements.txt, .env.example, Dockerfile, manage.py
├── frontend/                    React + TypeScript + Vite
│   ├── src/
│   │   ├── api/                 GraphQL client + queries
│   │   ├── components/          Layout, RiskDial, Result/Report, PatternGrid, DropZone…
│   │   ├── context/             AuthContext (sign in / register / sign out)
│   │   ├── lib/                 router, formatting, password, pattern, attack game, content
│   │   ├── pages/               one page per tool + History, Learn, Account, Game
│   │   ├── App.tsx, main.tsx, styles.css
│   ├── vite.config.ts (proxies /graphql to Django), package.json, Dockerfile
├── deploy/                      nginx site + systemd unit for an Ubuntu server
└── docker-compose.yml
```

### What runs where (privacy)

- **On the server:** email, SMS, link, QR, app and file analysis, history, accounts, live threat intel.
- **Only in the browser:** password strength, pattern-lock strength and the "Try to catch me" game. Passwords and patterns are **never sent to the server** and never stored.
- Uploaded files are analysed in memory and **not stored** — only the report is saved.

---

## 1. Run it locally

### Backend (terminal 1)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                 # edit if needed (SQLite is used by default)
python manage.py migrate
python manage.py createsuperuser     # optional, for /admin
python manage.py runserver           # http://127.0.0.1:8000
```

GraphiQL (interactive API explorer) is at **http://127.0.0.1:8000/graphql/** while `DJANGO_DEBUG=True`.

### Frontend (terminal 2)

```bash
cd frontend
npm install
npm run dev                          # http://localhost:5173
```

Vite proxies `/graphql/` to Django on port 8000, so no extra configuration is needed in development.

### Tests

```bash
cd backend && python manage.py test scanner
cd frontend && npm run typecheck
```

---

## 2. Configuration (`backend/.env`)

| Variable | Default | Purpose |
|---|---|---|
| `DJANGO_SECRET_KEY` | dev key | **Set a long random value in production** |
| `DJANGO_DEBUG` | `True` | `False` in production (also turns off GraphiQL) |
| `DJANGO_ALLOWED_HOSTS` | `localhost,127.0.0.1` | Your domain / server IP |
| `CORS_ALLOWED_ORIGINS` | Vite dev URLs | Frontend origin(s) if served from another domain |
| `DATABASE_URL` | SQLite | e.g. `postgres://kinga:pass@localhost:5432/kinga` |
| `KINGA_MAX_UPLOAD_MB` | `15` | Max file size for the file scanner |
| `KINGA_RATE_LIMIT_PER_MIN` | `60` | Analyses per minute per IP |
| `KINGA_TOKEN_DAYS` | `30` | Sign-in token lifetime |
| `KINGA_LIVE_INTEL` | `True` | Allow live threat-intel lookups |
| `GOOGLE_SAFE_BROWSING_KEY` | – | Optional — Google Safe Browsing v4 API key |
| `VIRUSTOTAL_API_KEY` | – | Optional — VirusTotal v3 API key (URL + file hash reputation) |

When a user ticks **Live threat-intel check**, the backend also looks up the domain's registration date (free RDAP, no key needed) and, if keys are configured, asks Google Safe Browsing and VirusTotal. Every lookup has a 5-second timeout and is skipped silently if unavailable.

Frontend: set `VITE_API_URL` in `frontend/.env` only if the API is on a different domain (e.g. `https://api.example.com/graphql/`).

---

## 3. GraphQL API

Send `POST /graphql/` with JSON `{ "query": ..., "variables": ... }`.

Headers:
- `X-Client-Id: <uuid>` — anonymous browser id; history works before signing in (the frontend sends it automatically).
- `Authorization: Bearer <token>` — after `login` / `register`.

```graphql
mutation {
  analyzeSms(text: "Nimekosea kutuma pesa, nirudishie haraka", sender: "0754123456", live: false) {
    scan { id risk verdict summary findings { title detail weight category } tips categories { name score } }
  }
}
```

| Mutations | Queries |
|---|---|
| `analyzeEmail(raw, live)` | `me` |
| `analyzeSms(text, sender, live)` | `scans(kind, search, limit, offset)` → `{ total items }` |
| `analyzeLink(url, live)` | `scan(id)` |
| `analyzeQr(content, live)` | `stats` → totals, average risk, trend |
| `analyzeApp(input: AppInput)` | `appPermissions` |
| `analyzeFile(name, contentBase64, live)` | |
| `deleteScan(id)`, `clearHistory` | |
| `register`, `login`, `logout` | |

On `register`/`login`, scans made anonymously in that browser are moved into the account (`claimedScans`).

---

## 4. Deploy

### Option A — Docker Compose

```bash
cp backend/.env.example backend/.env     # set DJANGO_SECRET_KEY, DJANGO_DEBUG=False
docker compose up --build -d             # http://localhost:8080
docker compose exec backend python manage.py createsuperuser
```

### Option B — Ubuntu server (e.g. AWS EC2) without Docker

```bash
sudo apt update && sudo apt install -y python3-venv nginx postgresql nodejs npm
git clone <your-repo> ~/kinga-project && cd ~/kinga-project

# database
sudo -u postgres psql -c "CREATE USER kinga WITH PASSWORD 'change-me';"
sudo -u postgres psql -c "CREATE DATABASE kinga OWNER kinga;"

# backend
cd backend && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
cp .env.example .env   # set DJANGO_SECRET_KEY, DJANGO_DEBUG=False, DJANGO_ALLOWED_HOSTS, DATABASE_URL
.venv/bin/python manage.py migrate && .venv/bin/python manage.py collectstatic --noinput
sudo cp ../deploy/kinga-backend.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now kinga-backend

# frontend
cd ../frontend && npm install && npm run build
sudo mkdir -p /var/www/kinga && sudo cp -r dist/* /var/www/kinga/

# nginx
sudo cp ../deploy/nginx-kinga.conf /etc/nginx/sites-available/kinga
sudo ln -s /etc/nginx/sites-available/kinga /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

The backend listens on `127.0.0.1:8010`; change the port in both `deploy/` files if it's already used by another project. Open port 80 (and 443) in the EC2 security group, then add HTTPS with `sudo certbot --nginx`.

---

## 5. Extending the detection

Engines are plain Python in `backend/scanner/engines/`, so they're easy to test and grow:

- Add a rule: append a `F(weight, title, detail, tip_key)` finding in the right engine. Weight ≈ how strongly the sign indicates an attack (5 minor → 45+ severe).
- Add advice: add a key to `TIPS` in `common.py` and use it as the finding's `tip`.
- Add a brand to protect: add it with its official domains to `BRANDS` in `urls.py`.
- Add Kiswahili or English scam phrases: extend `SMS_GROUPS` / `EMAIL_GROUPS` in `messages.py`.

The score combines all weights on a curve (`score()` in `common.py`): one strong sign gives a high score, many weak signs add up without passing 99%.

> Kinga uses heuristics and optional reputation services. It is a strong first check, not a replacement for antivirus or for verifying through an official channel.
# kinga-project
