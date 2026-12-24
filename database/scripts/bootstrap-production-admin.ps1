param(
    [string]$Configuration = "Release",
    [string]$Environment = "Production"
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..\..")

if ([string]::IsNullOrWhiteSpace($env:BOOTSTRAP_ADMIN_EMAIL)) {
    throw "BOOTSTRAP_ADMIN_EMAIL must be set via environment/Secret Manager."
}
if ([string]::IsNullOrWhiteSpace($env:BOOTSTRAP_ADMIN_PASSWORD)) {
    $secPass = Read-Host "Enter strong Admin password for $Environment bootstrap" -AsSecureString
    $ptr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secPass)
    try {
        $env:BOOTSTRAP_ADMIN_PASSWORD = [System.Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
    } finally {
        [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
    }
}

$env:ASPNETCORE_ENVIRONMENT = $Environment
$identityProj = Join-Path $RepoRoot "backend\Services\Identity\Identity.Api\Identity.Api.csproj"

dotnet run --project $identityProj -c $Configuration -- --bootstrap-admin
$exitCode = $LASTEXITCODE
if ($exitCode -ne 0) {
    throw "Production Admin bootstrap failed with exit code $exitCode"
}

Write-Host "Production Admin bootstrap succeeded for environment '$Environment'." -ForegroundColor Green
