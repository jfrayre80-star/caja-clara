<#
.SYNOPSIS
    Instalador automatizado para Ollama, descarga de modelo y configuración de Caja Clara.
#>

param(
    [switch]$CheckOnly,
    [string]$TargetModel = "llama3.2"
)

$Host.UI.RawUI.WindowTitle = "Caja Clara - Instalador de Inteligencia Artificial"
Write-Host "=== CAJA CLARA : INSTALADOR DE IA Y OLLAMA ===" -ForegroundColor Cyan
Write-Host ""

function Test-OllamaRunning {
    try {
        $res = Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/tags" -Method Get -TimeoutSec 3 -ErrorAction Stop
        return $true
    } catch {
        return $false
    }
}

$ollamaPaths = @(
    "$env:LOCALAPPDATA\Programs\Ollama\ollama.exe",
    "$env:ProgramFiles\Ollama\ollama.exe"
)

$ollamaExe = $null
foreach ($p in $ollamaPaths) {
    if (Test-Path $p) {
        $ollamaExe = $p
        break
    }
}
if (-not $ollamaExe) {
    $found = Get-Command ollama -ErrorAction SilentlyContinue
    if ($found) { $ollamaExe = $found.Source }
}

if ($CheckOnly) {
    if ($ollamaExe) { Write-Host "Ollama encontrado en: $ollamaExe" -ForegroundColor Green } else { Write-Host "Ollama no encontrado." -ForegroundColor Yellow }
    if (Test-OllamaRunning) { Write-Host "Servicio Ollama activo." -ForegroundColor Green } else { Write-Host "Servicio Ollama inactivo." -ForegroundColor Yellow }
    exit 0
}

if (-not $ollamaExe) {
    Write-Host "[1/4] Ollama no está instalado en este equipo." -ForegroundColor Yellow
    Write-Host "Descargando instalador oficial de Ollama (~2.0 GB)..." -ForegroundColor Cyan
    $installerPath = "$env:TEMP\OllamaSetup.exe"
    
    try {
        $ProgressPreference = 'SilentlyContinue'
        Invoke-WebRequest -Uri "https://ollama.com/download/OllamaSetup.exe" -OutFile $installerPath -TimeoutSec 600
        Write-Host "Ejecutando instalador de Ollama. Por favor completa la instalación en la ventana que se abra..." -ForegroundColor Green
        Start-Process -FilePath $installerPath -Wait
    } catch {
        Write-Host "Error descargando Ollama: $_" -ForegroundColor Red
        Write-Host "Por favor descárgalo manualmente desde https://ollama.com eインstálarlo." -ForegroundColor Yellow
        Pause
        exit 1
    }

    # Re-check
    foreach ($p in $ollamaPaths) {
        if (Test-Path $p) { $ollamaExe = $p; break }
    }
    if (-not $ollamaExe) {
        $found = Get-Command ollama -ErrorAction SilentlyContinue
        if ($found) { $ollamaExe = $found.Source }
    }
} else {
    Write-Host "[1/4] Ollama ya está instalado." -ForegroundColor Green
}

Write-Host "[2/4] Verificando servicio de Ollama..." -ForegroundColor Cyan
if (-not (Test-OllamaRunning)) {
    Write-Host "Iniciando servicio Ollama en segundo plano..." -ForegroundColor Yellow
    if ($ollamaExe) {
        Start-Process -FilePath $ollamaExe -ArgumentList "serve" -WindowStyle Hidden
    } else {
        Start-Process -FilePath "ollama" -ArgumentList "serve" -WindowStyle Hidden
    }
    
    $retry = 0
    while (-not (Test-OllamaRunning) -and $retry -lt 15) {
        Start-Sleep -Seconds 2
        $retry++
        Write-Host -NoNewline "."
    }
    Write-Host ""
}

if (Test-OllamaRunning) {
    Write-Host "¡Ollama está activo y respondiendo!" -ForegroundColor Green
} else {
    Write-Host "No se pudo iniciar el servicio de Ollama automáticamente." -ForegroundColor Red
    Write-Host "Abre la aplicación 'Ollama' desde el menú de inicio de Windows." -ForegroundColor Yellow
}

Write-Host "[3/4] Comprobando modelos instalados..." -ForegroundColor Cyan
try {
    $tags = Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/tags" -Method Get -ErrorAction Stop
    $models = @($tags.models.name)
    Write-Host "Modelos actuales: $(if($models.Count){$models -join ', '}else{'ninguno'})" -ForegroundColor Cyan
    
    if (-not $models -or $models.Count -eq 0) {
        Write-Host ""
        Write-Host "¿Qué modelo deseas descargar para leer tickets e interpretar la caja?" -ForegroundColor Yellow
        Write-Host "1) llama3.2 (2.0 GB - Excelente precisión, recomendado)" -ForegroundColor Cyan
        Write-Host "2) llama3.2:1b (1.3 GB - Más ligero y rápido)" -ForegroundColor Cyan
        Write-Host "3) Omitir descarga por ahora" -ForegroundColor Gray
        $opt = Read-Host "Elige una opción (1/2/3) [1]"
        if ([string]::IsNullOrWhiteSpace($opt)) { $opt = "1" }

        $selectedModel = "llama3.2"
        if ($opt -eq "2") { $selectedModel = "llama3.2:1b" }

        if ($opt -eq "1" -or $opt -eq "2") {
            Write-Host "Descargando $selectedModel (esto puede tardar unos minutos según tu internet)..." -ForegroundColor Green
            if ($ollamaExe) {
                Start-Process -FilePath $ollamaExe -ArgumentList "pull $selectedModel" -NoNewWindow -Wait
            } else {
                ollama pull $selectedModel
            }
        }
    }
} catch {
    Write-Host "No se pudieron listar los modelos: $_" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "[4/5] Idioma del resumen / voz" -ForegroundColor Cyan
Write-Host "¿Qué idioma quieres usar para el resumen y la voz?" -ForegroundColor Yellow
Write-Host "1) Español (recomendado)" -ForegroundColor Cyan
Write-Host "2) English" -ForegroundColor Cyan
Write-Host "3) Português" -ForegroundColor Cyan
$langOpt = Read-Host "Elige una opción (1/2/3) [1]"
if ([string]::IsNullOrWhiteSpace($langOpt)) { $langOpt = "1" }
$summaryLang = "es"
if ($langOpt -eq "2") { $summaryLang = "en" }
if ($langOpt -eq "3") { $summaryLang = "pt" }

# Save language preference for the app (localStorage is browser-side; we store a hint file)
$prefPath = Join-Path $PSScriptRoot "idioma-resumen.txt"
Set-Content -Path $prefPath -Value $summaryLang -Encoding UTF8
Write-Host "Preferencia guardada: $summaryLang (puedes cambiarla en Ajustes dentro de la app)." -ForegroundColor Green

$installVoice = Read-Host "¿Quieres instalar la voz de Windows para este idioma? (S/N) [S]"
if ([string]::IsNullOrWhiteSpace($installVoice)) { $installVoice = "S" }
if ($installVoice -match '^(s|si|sí|y|yes)$') {
    $voiceScript = Join-Path $PSScriptRoot "install-voice.ps1"
    if (Test-Path $voiceScript) {
        Write-Host "Abriendo instalador de voz de Windows..." -ForegroundColor Cyan
        try {
            Start-Process -FilePath powershell.exe -ArgumentList "-ExecutionPolicy Bypass -File `"$voiceScript`" -Language $summaryLang" -Wait
        } catch {
            Write-Host "No se pudo iniciar el instalador de voz: $_" -ForegroundColor Yellow
        }
    } else {
        Write-Host "No se encontró install-voice.ps1. Puedes instalar la voz desde Configuración de Windows." -ForegroundColor Yellow
    }
}

Write-Host ""
Write-Host "[5/5] ¡Todo listo!" -ForegroundColor Green
Write-Host "Iniciando Caja Clara..." -ForegroundColor Cyan
Start-Sleep -Seconds 1
