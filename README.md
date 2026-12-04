# Aurum Cast

Jewellery casting workshop dashboard. React and Vite power the frontend; Django provides the API and stores workshop records in SQLite.

## Project layout

```text
backend/
  config/       Django settings, URLs, ASGI and WSGI
  dashboard/    API app and database migrations
  data/         Local SQLite database (ignored by Git)
  manage.py
  requirements.txt
frontend/
  src/
  package.json
docker/
  entrypoint.sh
.env            Local secrets and settings (ignored by Git)
.env.example    Safe configuration template
.gitignore
Dockerfile
docker-compose.yml
README.md
```

## Run with Docker

Install Docker Desktop. In PowerShell, from the project root:

```powershell
Copy-Item .env.example .env
py -c "import secrets; print(secrets.token_urlsafe(50))"
```

Copy the generated value into `DJANGO_SECRET_KEY` in `.env`, then start the app:

```powershell
docker compose up --build -d
```

Open <http://localhost:3001>. Docker publishes port `3001` and Django also listens on `3001` inside the container. Docker builds the frontend and serves it with Django. SQLite data lives in the persistent `casting_data` volume. Stop the app with `docker compose down`; `docker compose down -v` also deletes the database volume.

Set `PORT` in `.env` to change the host port. For VM access, allow TCP port `3001` in the VM firewall/security group and add the VM hostname or IP to `DJANGO_ALLOWED_HOSTS`. View logs with `docker compose logs -f web`.

## Run locally without Docker

From the project root in PowerShell:

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
# Set a generated random value as DJANGO_SECRET_KEY in .env before starting Django.
py -m venv backend/.venv
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
backend\.venv\Scripts\python.exe backend\manage.py migrate
backend\.venv\Scripts\python.exe backend\manage.py runserver 127.0.0.1:3001
```

In a second terminal:

```powershell
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run dev
```

Open the Vite URL shown in the terminal, usually <http://localhost:5173>. Vite forwards `/api` requests to Django on port `3001`.

## GitHub

Commit `.env.example`, not `.env`. The `.gitignore` excludes credentials, local databases, virtual environments, dependency folders, generated frontend builds, caches and editor files. Never commit real credentials or workshop database files.

## API

- `GET /api/summary/` — dashboard metrics, recent castings, inventory and activity
- `GET|POST /api/castings/` — list, search, filter or create castings
- `PATCH|DELETE /api/castings/<id>/` — update or remove a casting
- `GET|POST /api/orders/` — list or create customer orders
- `GET|POST /api/inventory/` — list or add stock items
- `GET /api/labels/?id=<id>` — casting label records
- `GET /api/audit/` — recent activity
