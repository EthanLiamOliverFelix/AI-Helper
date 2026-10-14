param(
    [string]$JavaHome = $env:JAVA_HOME,
    [string]$AndroidSdk = $env:ANDROID_HOME,
    [string]$GradleCommand = '',
    [switch]$SkipBuild
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path $PSScriptRoot -Parent
if (-not $JavaHome) {
    $JavaHome = (Get-ChildItem "$projectRoot/tmp/android-tools/jdk" -Directory | Select-Object -First 1).FullName
}
if (-not $AndroidSdk) { $AndroidSdk = "$projectRoot/tmp/android-tools/sdk" }
if (-not $GradleCommand) {
    $bundledGradle = "$projectRoot/tmp/android-tools/gradle/gradle-8.14.3/bin/gradle.bat"
    $GradleCommand = if (Test-Path $bundledGradle) { $bundledGradle } else { "$projectRoot/android/gradlew.bat" }
}
$env:JAVA_HOME = $JavaHome
$env:ANDROID_HOME = $AndroidSdk
$env:ANDROID_SDK_ROOT = $AndroidSdk
$buildTools = "$AndroidSdk/build-tools/36.0.0"
foreach ($tool in @("$JavaHome/bin/keytool.exe", "$buildTools/zipalign.exe", "$buildTools/apksigner.bat", $GradleCommand)) {
    if (-not (Test-Path $tool)) { throw "Missing Android build tool: $tool" }
}

Push-Location $projectRoot
try {
    if (-not $SkipBuild) {
        & npm.cmd run android:sync
        if ($LASTEXITCODE -ne 0) { throw 'Mobile asset build failed' }
        $sdkPath = $AndroidSdk.Replace('\', '/').Replace(':', '\:')
        Set-Content "$projectRoot/android/local.properties" "sdk.dir=$sdkPath" -Encoding ASCII
        & $GradleCommand -p android assembleRelease --no-daemon --console=plain
        if ($LASTEXITCODE -ne 0) { throw 'Android release build failed' }
    }

    # Keep a stable signing key outside the repository; its password is protected by Windows DPAPI.
    $signingDirectory = Join-Path $env:LOCALAPPDATA 'AIHelperAndroidBuild/signing'
    New-Item -ItemType Directory -Force -Path $signingDirectory | Out-Null
    $keyPath = Join-Path $signingDirectory 'ai-helper-mobile.jks'
    $passwordPath = Join-Path $signingDirectory 'password.xml'
    if ((Test-Path $keyPath) -and -not (Test-Path $passwordPath)) { throw 'Signing password missing. Restore the original signing credentials before building an update.' }
    if (-not (Test-Path $passwordPath)) {
        $randomBytes = New-Object byte[] 32
        $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
        try { $rng.GetBytes($randomBytes) } finally { $rng.Dispose() }
        $password = [Convert]::ToBase64String($randomBytes)
        ConvertTo-SecureString $password -AsPlainText -Force | Export-Clixml $passwordPath
    }
    $securePassword = Import-Clixml $passwordPath
    $credential = New-Object System.Management.Automation.PSCredential('android-signing', $securePassword)
    $env:AI_HELPER_SIGN_PASSWORD = $credential.GetNetworkCredential().Password
    if (-not (Test-Path $keyPath)) {
        & "$JavaHome/bin/keytool.exe" -genkeypair -keystore $keyPath -storetype JKS -alias ai-helper-mobile -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=AI Helper Mobile, O=AI Helper, C=CN' -storepass:env AI_HELPER_SIGN_PASSWORD -keypass:env AI_HELPER_SIGN_PASSWORD
        if ($LASTEXITCODE -ne 0) { throw 'Signing key creation failed' }
    }
    $versionText = Get-Content "$projectRoot/android/app/build.gradle" -Raw
    $version = [regex]::Match($versionText, 'versionName\s+"([^"]+)"').Groups[1].Value
    if (-not $version) { throw 'Android versionName missing' }
    $releaseDirectory = "$projectRoot/output/releases/android"
    New-Item -ItemType Directory -Force -Path $releaseDirectory | Out-Null
    $unsignedApk = "$projectRoot/android/app/build/outputs/apk/release/app-release-unsigned.apk"
    $alignedApk = "$projectRoot/android/app/build/outputs/apk/release/app-release-aligned.apk"
    $finalApk = "$releaseDirectory/AI-Helper-$version.apk"
    & "$buildTools/zipalign.exe" -f -p 4 $unsignedApk $alignedApk
    if ($LASTEXITCODE -ne 0) { throw 'APK alignment failed' }
    & "$buildTools/apksigner.bat" sign --ks $keyPath --ks-key-alias ai-helper-mobile --ks-pass env:AI_HELPER_SIGN_PASSWORD --key-pass env:AI_HELPER_SIGN_PASSWORD --out $finalApk $alignedApk
    if ($LASTEXITCODE -ne 0) { throw 'APK signing failed' }
    & "$buildTools/apksigner.bat" verify --verbose $finalApk
    if ($LASTEXITCODE -ne 0) { throw 'APK signature verification failed' }
    $hash = (Get-FileHash $finalApk -Algorithm SHA256).Hash.ToLowerInvariant()
    Set-Content "$finalApk.sha256" "$hash  $(Split-Path $finalApk -Leaf)" -Encoding ASCII
    Write-Output "Signed APK: $finalApk"
} finally {
    Remove-Item Env:AI_HELPER_SIGN_PASSWORD -ErrorAction SilentlyContinue
    Pop-Location
}
