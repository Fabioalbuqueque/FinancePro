# Script de deploy para o backend do FinancePro (Windows PowerShell)

# Verificar se o Vercel CLI está instalado
$vercelExists = Get-Command vercel -ErrorAction SilentlyContinue
if (-not $vercelExists) {
    Write-Host "Instalando Vercel CLI..."
    npm install -g vercel
}

# Navegar para o diretório do backend
Set-Location -Path $PSScriptRoot

# Fazer login no Vercel (se necessário)
# vercel login

# Deploy do backend
Write-Host "Deployando o backend..."
vercel --prod --yes

# Configurar variáveis de ambiente (valores do backend/.env)
Write-Host "Configurando variáveis de ambiente..."

$envVars = [ordered]@{
    "NODE_ENV" = "production"
    "PORT" = "3000"
    "CORS_ORIGINS" = "https://*.financepro.com.br,https://*.vercel.app"
}

foreach ($envVar in $envVars.GetEnumerator()) {
    Write-Host "  Configurando $($envVar.Key)..."
    vercel env add $envVar.Key $envVar.Value --prod --yes
}

# MONGODB_URI e FIREBASE_SERVICE_ACCOUNT_PATH devem ser configuradas manualmente
# com os valores do backend/.env (não commitar credenciais no repositório)

# Adicionar o service account do Firebase (se existir)
if (Test-Path "firebase-service-account.json") {
    Write-Host "  Configurando FIREBASE_SERVICE_ACCOUNT_PATH..."
    vercel env add FIREBASE_SERVICE_ACCOUNT_PATH "firebase-service-account.json" --prod --yes
}

# Re-deploy com as variáveis atualizadas
Write-Host "Re-deployando com as variáveis atualizadas..."
vercel --prod --yes

Write-Host "Deploy do backend concluído!" -ForegroundColor Green
Write-Host ""
Write-Host "URL do backend: https://financepro-backend.vercel.app"
Write-Host "Frontend: https://financepro-six-chi.vercel.app"
Write-Host ""
Write-Host "Verifique se o frontend está apontando para o backend HTTPS."
