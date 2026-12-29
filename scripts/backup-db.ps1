# Money Plant — Manual PostgreSQL Backup (Windows PowerShell)
# Requires `pg_dump` (PostgreSQL client tools) installed locally.
# Reads SUPABASE_DB_URL from environment — NEVER prints or logs the password.
#
# Usage:
#   $env:SUPABASE_DB_URL = "postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres"
#   .\scripts\backup-db.ps1

$ErrorActionPreference = "Stop"

if (-not $env:SUPABASE_DB_URL) {
  Write-Error "SUPABASE_DB_URL environment variable is not set."
  exit 1
}

if (-not (Get-Command pg_dump -ErrorAction SilentlyContinue)) {
  Write-Error "pg_dump is not installed or not in PATH. Install PostgreSQL client tools first."
  exit 1
}

$backupDir = Join-Path $PSScriptRoot "..\backups"
New-Item -ItemType Directory -Force -Path $backupDir | Out-Null

$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$outFile = Join-Path $backupDir "money_plant_$timestamp.dump"

Write-Host "Creating compressed PostgreSQL backup (credentials hidden)..."
pg_dump "$env:SUPABASE_DB_URL" --format=custom --no-owner --no-privileges --schema=public --file="$outFile"

if ($LASTEXITCODE -ne 0) {
  Write-Error "pg_dump failed with exit code $LASTEXITCODE"
  exit $LASTEXITCODE
}

Write-Host "Backup saved to: $outFile"
Write-Host "Note: backups/ is git-ignored. Store an encrypted copy off-site."
