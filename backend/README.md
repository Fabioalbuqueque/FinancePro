# FinancePro Backend

API REST do FinancePro em NestJS e MongoDB, com autenticação Firebase.

## Variáveis de Ambiente (produção na Vercel)

| Variável | Valor | Descrição |
|----------|-------|-----------|
| `NODE_ENV` | `production` | Ambiente de execução |
| `PORT` | `3000` | Porta do servidor |
| `MONGODB_URI` | `mongodb+srv://...` | String de conexão do MongoDB Atlas |
| `FIREBASE_SERVICE_ACCOUNT_PATH` | `firebase-service-account.json` | Caminho do service account do Firebase |
| `FIREBASE_PROJECT_ID` | `future-c0758` | ID do projeto no Firebase |
| `CORS_ORIGINS` | `https://...` | Domínios permitidos para CORS |

## CORS na Vercel

Para evitar **mixed content** (HTTPS → HTTP bloqueado pelo navegador), o backend roda na Vercel:

```
Front-end:  https://financepro-six-chi.vercel.app  (HTTPS)
Backend:    https://financepro-backend.vercel.app  (HTTPS)
```

Se o backend estivesse local (`http://192.168.1.64:3000`), o browser bloquearia qualquer request HTTPS→HTTP.

## Deploy

### 1. Backend (Vercel)

```bash
cd backend
vercel --prod
```

Ou use o script:

```bash
# Windows PowerShell
./deploy.ps1

# Linux/Mac
./deploy.sh
```

### 2. Front-end (já configurado)

O `financepro/src/services/api.ts` detecta automaticamente o protocolo:

- **HTTPS** (Vercel) → usa `https://financepro-backend.vercel.app`
- **HTTP** (dev local) → usa `http://192.168.1.64:3000`

Para apontar um domínio diferente, defina:

```env
EXPO_PUBLIC_API_BASE_URL=https://api.financepro.com
```

### 3. Endpoints de teste

| Endpoint | Descrição |
|----------|-----------|
| `GET /users/me` | Dados do usuário autenticado |
| `GET /dashboard` | Dashboard financeiro |
| `GET /transactions` | Lista de transações |

## Notas

- O backend na Vercel usa a Vercel Node Function API (serverless)
- `firebase-service-account.json` deve estar no repositório e referenciado via `FIREBASE_SERVICE_ACCOUNT_PATH`
- MongoDB Atlas deve ter IP whitelist de `0.0.0.0/0` para permitir conexões da Vercel
