#!/bin/bash

# Script de deploy para o backend do FinancePro

# Verificar se o Vercel CLI está instalado
if ! command -v vercel &> /dev/null
then
    echo "Instalando Vercel CLI..."
    npm install -g vercel
fi

# Navegar para o diretório do backend
cd "$(dirname "$0")"

# Fazer login no Vercel (se necessário)
# vercel login

# Deploy do backend
vercel --prod --yes

# Configurar variáveis de ambiente (valores do backend/.env)
vercel env add NODE_ENV production --prod --yes
vercel env add PORT 3000 --prod --yes
vercel env add CORS_ORIGINS "https://*.financepro.com.br,https://*.vercel.app" --prod --yes

# MONGODB_URI e FIREBASE_SERVICE_ACCOUNT_PATH devem ser configuradas manualmente
# com os valores do backend/.env (não commitar credenciais no repositório)

# Adicionar o service account do Firebase (se existir)
if [ -f "firebase-service-account.json" ]; then
    vercel env add FIREBASE_SERVICE_ACCOUNT_PATH firebase-service-account.json --yes
fi

# Adicionar CORS_ORIGINS
vercel env add CORS_ORIGINS "https://*.financepro.com.br,https://*.vercel.app" --yes

# Re-deploy com as variáveis atualizadas
vercel --prod --yes

echo "Deploy do backend concluído!"
