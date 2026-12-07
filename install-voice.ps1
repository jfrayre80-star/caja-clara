param(
    [ValidateSet('es','en','pt')]
    [string]$Language = 'es'
)

$ErrorActionPreference = 'Stop'

$names = @{
    es = 'Español (México/España)'
    en = 'English (US)'
    pt = 'Português (Brasil)'
}

$capabilityPatterns = @{
    es = @('Language.Speech~~~es-ES~*','Language.Speech~~~es-MX~*','Language.TextToSpeech~~~es-ES~*','Language.TextToSpeech~~~es-MX~*')
    en = @('Language.Speech~~~en-US~*','Language.TextToSpeech~~~en-US~*')
    pt = @('Language.Speech~~~pt-BR~*','Language.TextToSpeech~~~pt-BR~*')
}

Write-Host "=== Caja Clara: instalar voz del sistema ===" -ForegroundColor Cyan
Write-Host "Idioma solicitado: $($names[$Language])" -ForegroundColor Cyan

# Self-elevate if needed
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$principal = New-Object Security.Principal.WindowsPrincipal($identity)
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    Write-Host "Se necesitan permisos de administrador para instalar voces de Windows." -ForegroundColor Yellow
    Write-Host "Se va a solicitar permiso (UAC)..." -ForegroundColor Yellow
    $args = "-ExecutionPolicy Bypass -File `"$PSCommandPath`" -Language $Language"
    try {
        Start-Process -FilePath powershell.exe -Verb RunAs -ArgumentList $args -Wait
    } catch {
        Write-Host "No se concedieron permisos. Abre Configuración de Windows > Hora e idioma > Voz y agrega la voz manualmente." -ForegroundColor Red
    }
    exit 0
}

try {
    $caps = Get-WindowsCapability -Online | Where-Object { $_.Name -like 'Language.Speech*' -or $_.Name -like 'Language.TextToSpeech*' }
} catch {
    Write-Host "No se pudieron consultar las voces de Windows: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Abre Configuración > Hora e idioma > Voz y agrega la voz manualmente." -ForegroundColor Yellow
    exit 1
}

$targets = @()
foreach ($pattern in $capabilityPatterns[$Language]) {
    $targets += $caps | Where-Object { $_.Name -like $pattern }
}
$targets = $targets | Sort-Object Name -Unique

if (-not $targets -or $targets.Count -eq 0) {
    Write-Host "No se encontró un paquete de voz para este idioma en Windows Capability." -ForegroundColor Yellow
    Write-Host "Abre Configuración > Hora e idioma > Idioma y región / Voz para agregarlo manualmente." -ForegroundColor Yellow
    Start-Process "ms-settings:speech"
    exit 0
}

foreach ($cap in $targets) {
    if ($cap.State -eq 'Installed') {
        Write-Host "Ya instalado: $($cap.Name)" -ForegroundColor Green
        continue
    }
    Write-Host "Instalando: $($cap.Name) ..." -ForegroundColor Cyan
    try {
        Add-WindowsCapability -Online -Name $cap.Name | Out-Null
        Write-Host "Instalado: $($cap.Name)" -ForegroundColor Green
    } catch {
        Write-Host "No se pudo instalar $($cap.Name): $($_.Exception.Message)" -ForegroundColor Yellow
    }
}

Write-Host ""
Write-Host "Listo. Si la voz no aparece de inmediato, cierra y abre Caja Clara." -ForegroundColor Green
Write-Host "También puedes revisar: Configuración > Hora e idioma > Voz." -ForegroundColor Cyan
Start-Process "ms-settings:speech"
