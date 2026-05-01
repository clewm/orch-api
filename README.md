# AI Gateway

Local **AI unified proxy service** — runs on Windows via Tauri, exposes OpenAI- and Claude-compatible APIs on `http://localhost:3000`, and automatically routes / fails over across multiple providers.

> Clients call **one** local endpoint with **one** local key. The gateway picks the provider, hides upstream keys, and falls back on failure.

---

## Endpoints

| Endpoint | Format | Notes |
|---|---|---|
| `POST /v1/chat/completions` | OpenAI | `model` field is **optional / ignored** |
| `POST /v1/messages` | Anthropic / Claude | same — no `model` needed |
| `GET /admin/providers` | UI | provider CRUD (keys masked) |
| `GET /admin/logs` | UI | rolling in-memory log of last 500 calls |

All `/v1/*` requests require `Authorization: Bearer <localApiKey>`.
The default key is `local-key-123` — change it in **Settings**.

---

## How routing works

1. Providers are sorted by `priority` ascending.
2. The router tries each in order, picking the first model from the provider's `models[]` (or honoring the request `model` if the provider lists it).
3. If the upstream returns non-2xx or throws, the router moves to the next provider.
4. The first 2xx wins. If everything fails, the gateway returns `502` with an `attempts[]` trace.

Providers can be `type: "openai"` or `type: "anthropic"`. The router translates request/response shapes both ways, so a Claude-style request can be served by an OpenAI upstream and vice versa.

---

## Run (dev)

Two terminals:

```bash
# 1) backend
cd backend
npm install
npm run start:dev          # http://127.0.0.1:3000

# 2) frontend
cd frontend
npm install
npm run dev                # http://localhost:1420 (proxies /v1 + /admin)
```

Config is persisted to `~/.ai-gateway/config.json` (override with `AI_GATEWAY_CONFIG_DIR`).

---

## Build .exe (Tauri)

```bash
# 1) build backend and package as a sidecar binary
cd backend && npm install && npm run build
npx pkg . --targets node18-win-x64 \
  --output ../src-tauri/binaries/ai-gateway-backend-x86_64-pc-windows-msvc.exe

# 2) build the Tauri app
cd ..
npm install
npm run tauri:build
```

Tauri starts the bundled backend as a sidecar on launch — double-clicking the produced `.exe` brings up the UI **and** the API simultaneously, no Node install required on the host.

---

## Example call

```bash
curl -X POST http://localhost:3000/v1/chat/completions \
  -H "Authorization: Bearer local-key-123" \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"hi"}]}'
```

Same body works on `/v1/messages` (Claude format). The response shape always matches the endpoint you called.

---

## Provider config example

```json
{
  "localApiKey": "local-key-123",
  "port": 3000,
  "providers": [
    {
      "id": "p_a",
      "name": "openai-main",
      "type": "openai",
      "baseUrl": "https://api.openai.com/v1",
      "apiKey": "sk-xxx",
      "models": ["gpt-4o", "gpt-4o-mini"],
      "priority": 1,
      "enabled": true
    },
    {
      "id": "p_b",
      "name": "claude-backup",
      "type": "anthropic",
      "baseUrl": "https://api.anthropic.com/v1",
      "apiKey": "sk-ant-xxx",
      "models": ["claude-3-5-sonnet-latest"],
      "priority": 2,
      "enabled": true
    }
  ]
}
```

---

## Project layout

```
orch/
├── backend/        NestJS — config, auth, router, logs, /v1 controllers
├── frontend/       Vite + React + Tailwind — dark, bilingual UI
├── src-tauri/      Tauri v2 shell, spawns backend as sidecar
└── package.json    workspace scripts
```
