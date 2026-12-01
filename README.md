# TioTio — Sistema de Gerenciamento para Transporte Escolar

## Estrutura
- `backend/`: API REST em Node.js, Express, TypeScript, Prisma e PostgreSQL
- `frontend/`: Aplicação web em React, Vite, TypeScript e React Router

## Como executar

### 1. Back-end
```bash
cd backend
npm install
cp .env.example .env
# Edite DATABASE_URL no .env com suas credenciais do PostgreSQL
npx prisma migrate dev --name init
npm run dev
```

### 2. Front-end
```bash
cd frontend
npm install
npm run dev
```
