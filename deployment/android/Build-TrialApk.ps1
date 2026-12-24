#Requires -Version 7.4
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$trialDir = Join-Path $env:LOCALAPPDATA 'RootedTogether/android-trial'
New-Item -ItemType Directory -Path $trialDir -Force | Out-Null

$caPath = Join-Path $trialDir 'ca.pem'
$certPath = Join-Path $trialDir 'localhost.pem'
$keyPath = Join-Path $trialDir 'localhost-key.pem'
$certFiles = @($caPath, $certPath, $keyPath)
$existing = @($certFiles | Where-Object { Test-Path -LiteralPath $_ })
if ($existing.Count -eq 0) {
    $caKey = [System.Security.Cryptography.RSA]::Create(2048)
    $serverKey = [System.Security.Cryptography.RSA]::Create(2048)
    try {
        $sha = [System.Security.Cryptography.HashAlgorithmName]::SHA256
        $padding = [System.Security.Cryptography.RSASignaturePadding]::Pkcs1
        $caRequest = [System.Security.Cryptography.X509Certificates.CertificateRequest]::new(
            'CN=Rooted Together local trial CA', $caKey, $sha, $padding
        )
        $caRequest.CertificateExtensions.Add(
            [System.Security.Cryptography.X509Certificates.X509BasicConstraintsExtension]::new($true, $true, 0, $true)
        )
        $caRequest.CertificateExtensions.Add(
            [System.Security.Cryptography.X509Certificates.X509KeyUsageExtension]::new('KeyCertSign', $true)
        )
        $from = [DateTimeOffset]::UtcNow.AddMinutes(-10)
        $until = $from.AddYears(1)
        $ca = $caRequest.CreateSelfSigned($from, $until)
        try {
            $request = [System.Security.Cryptography.X509Certificates.CertificateRequest]::new(
                'CN=localhost', $serverKey, $sha, $padding
            )
            $san = [System.Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder]::new()
            $san.AddDnsName('localhost')
            $request.CertificateExtensions.Add($san.Build())
            $request.CertificateExtensions.Add(
                [System.Security.Cryptography.X509Certificates.X509BasicConstraintsExtension]::new($false, $false, 0, $true)
            )
            $serial = [System.Security.Cryptography.RandomNumberGenerator]::GetBytes(16)
            $server = $request.Create($ca, $from, $until.AddDays(-1), $serial)
            try {
                Set-Content -LiteralPath $keyPath -Value $serverKey.ExportPkcs8PrivateKeyPem() -Encoding ascii
                Set-Content -LiteralPath $certPath -Value $server.ExportCertificatePem() -Encoding ascii
                Set-Content -LiteralPath $caPath -Value $ca.ExportCertificatePem() -Encoding ascii
            } finally {
                $server.Dispose()
            }
        } finally {
            $ca.Dispose()
        }
    } finally {
        $serverKey.Dispose()
        $caKey.Dispose()
    }
} elseif ($existing.Count -ne $certFiles.Count) {
    throw "The local TLS identity is incomplete in $trialDir. Restore the missing files before rebuilding."
}

$resourceDir = Join-Path $repo 'frontend/android/app/src/trial/res/raw'
New-Item -ItemType Directory -Path $resourceDir -Force | Out-Null
Copy-Item -LiteralPath $caPath -Destination (Join-Path $resourceDir 'rooted_trial_ca.pem') -Force

$store = Join-Path $trialDir 'trial-signing.p12'
$protectedPassword = Join-Path $trialDir 'signing-password.dpapi'
$keytool = Get-Command keytool -ErrorAction SilentlyContinue
$keytoolPath = if ($keytool) { $keytool.Source } else { Join-Path $env:ProgramFiles 'Android/Android Studio/jbr/bin/keytool.exe' }
if (!(Test-Path -LiteralPath $keytoolPath)) { throw 'Install the Android Studio JDK or put keytool on PATH.' }

$gradleVariables = @(
    'ROOTED_ANDROID_SIGNING_STORE', 'ROOTED_ANDROID_SIGNING_STORE_PASSWORD',
    'ROOTED_ANDROID_SIGNING_ALIAS', 'ROOTED_ANDROID_SIGNING_KEY_PASSWORD',
    'ROOTED_ANDROID_RELEASE_HOST', 'VITE_API_BASE_URL', 'VITE_MAILPIT_URL'
)
$previous = @{}
foreach ($variable in $gradleVariables) { $previous[$variable] = [Environment]::GetEnvironmentVariable($variable, 'Process') }
try {
    $env:ROOTED_ANDROID_SIGNING_STORE = $store
    $env:ROOTED_ANDROID_SIGNING_ALIAS = 'rooted-trial'
    if (!(Test-Path -LiteralPath $store) -and !(Test-Path -LiteralPath $protectedPassword)) {
        $env:ROOTED_ANDROID_SIGNING_STORE_PASSWORD = [Convert]::ToHexString(
            [System.Security.Cryptography.RandomNumberGenerator]::GetBytes(24)
        )
        $keytoolArgs = @(
            '-genkeypair', '-storetype', 'PKCS12', '-keystore', $store,
            '-storepass:env', 'ROOTED_ANDROID_SIGNING_STORE_PASSWORD', '-alias', $env:ROOTED_ANDROID_SIGNING_ALIAS,
            '-keyalg', 'RSA', '-keysize', '2048', '-validity', '3650', '-dname', 'CN=Rooted Together Trial'
        )
        & $keytoolPath @keytoolArgs
        if ($LASTEXITCODE -ne 0) { throw 'Trial signing key generation failed.' }
        ConvertTo-SecureString $env:ROOTED_ANDROID_SIGNING_STORE_PASSWORD -AsPlainText -Force |
            ConvertFrom-SecureString | Set-Content -LiteralPath $protectedPassword
    } elseif (!(Test-Path -LiteralPath $store) -or !(Test-Path -LiteralPath $protectedPassword)) {
        throw "The local signing identity is incomplete in $trialDir. Restore the missing file before rebuilding."
    } else {
        $env:ROOTED_ANDROID_SIGNING_STORE_PASSWORD = Get-Content -LiteralPath $protectedPassword |
            ConvertTo-SecureString | ConvertFrom-SecureString -AsPlainText
    }
    $env:ROOTED_ANDROID_SIGNING_KEY_PASSWORD = $env:ROOTED_ANDROID_SIGNING_STORE_PASSWORD
    $env:ROOTED_ANDROID_RELEASE_HOST = 'localhost'
    $env:VITE_API_BASE_URL = '/api'
    $env:VITE_MAILPIT_URL = ' '

    Push-Location (Join-Path $repo 'frontend')
    try {
        & npm run build
        if ($LASTEXITCODE -ne 0) { throw 'Web build failed.' }
        & npx --no-install cap sync android
        if ($LASTEXITCODE -ne 0) { throw 'Capacitor sync failed.' }
        & .\android\gradlew.bat -p android :app:assembleTrial --console=plain
        if ($LASTEXITCODE -ne 0) { throw 'Trial APK build failed.' }
    } finally {
        Pop-Location
    }
} finally {
    foreach ($variable in $gradleVariables) {
        [Environment]::SetEnvironmentVariable($variable, $previous[$variable], 'Process')
    }
}
Write-Output (Join-Path $repo 'frontend/android/app/build/outputs/apk/trial/app-trial.apk')
