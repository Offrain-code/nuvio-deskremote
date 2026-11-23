<#
.SYNOPSIS
    Automated privacy and hygiene audit for the Nuvio DeskRemote repository.
.DESCRIPTION
    Scans all trackable files (excluding node_modules, dist, build, logs, binaries, and local.properties)
    for personal local paths, ad-hoc tunnel URLs, session tokens, and forbidden tracked files.
    Optional machine-local blocklist rules can be placed in `.privacy-blocklist.local` (git-ignored),
    using either `RuleName=Regex` or a raw `Regex` per non-comment line.
    Exits with code 1 if any match is found.
#>
param(
    [string]$RootDir = (Split-Path $PSScriptRoot -Parent)
)

$ErrorActionPreference = "Stop"

# Generic public patterns only — never hardcode personal terms in the tracked script.
$patterns = [System.Collections.Generic.List[hashtable]]::new()
$patterns.Add(@{ Name = "PersonalUserPath"; Regex = "C:[\\/]{1,2}Users[\\/]{1,2}[A-Za-z0-9._-]+" })
$patterns.Add(@{ Name = "LocalWindowsDrivePath"; Regex = "[D-Z]:[\\/]{1,2}(Users|OneDrive|Desktop|Downloads|Meu Drive|Ferramentas)[\\/]" })
$patterns.Add(@{ Name = "QuickTunnelUrl"; Regex = "([a-z0-9]+-){3}[a-z0-9]+\.trycloudflare\.com" })
$patterns.Add(@{ Name = "LeakedSessionToken"; Regex = "nuvio_sec_[0-9a-fA-F]{32,}" })

# Load optional git-ignored local personal blocklist (`.privacy-blocklist.local`)
$localBlocklistPath = Join-Path $RootDir ".privacy-blocklist.local"
$localRulesCount = 0
if (Test-Path -LiteralPath $localBlocklistPath) {
    $rawRules = @(Get-Content -LiteralPath $localBlocklistPath -Encoding UTF8 -ErrorAction SilentlyContinue)
    foreach ($rawLine in $rawRules) {
        $trimmed = ([string]$rawLine).Trim()
        if ([string]::IsNullOrWhiteSpace($trimmed) -or $trimmed.StartsWith("#")) { continue }
        $eqIdx = $trimmed.IndexOf("=")
        if ($eqIdx -gt 0 -and $trimmed.Substring(0, $eqIdx) -match '^[A-Za-z0-9_.-]+$') {
            $ruleName = "Local:" + $trimmed.Substring(0, $eqIdx).Trim()
            $ruleRegex = $trimmed.Substring($eqIdx + 1).Trim()
        } else {
            $ruleName = "LocalBlocklist"
            $ruleRegex = $trimmed
        }
        if (-not [string]::IsNullOrWhiteSpace($ruleRegex)) {
            $patterns.Add(@{ Name = $ruleName; Regex = $ruleRegex })
            $localRulesCount += 1
        }
    }
}

$documentedExampleToken = "nuvio_sec_7f9c3a1b8e4d2091c5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8"

$excludedDirs = '[\\/](node_modules|\.git|\.gradle|\.kotlin|\.idea|build|dist|target)[\\/]'
$excludedExts = @('.apk', '.zip', '.exe', '.dll', '.jar', '.png', '.jpg', '.jpeg', '.webp', '.ico', '.log', '.old', '.jks', '.keystore')
$excludedFiles = @('local.properties', 'package-lock.json', 'privacy-audit.ps1', '.privacy-blocklist.local')
$excludedFilePatterns = @('build-log.*\.txt$')

$findings = @()

# 1. Fail if any sensitive/log/keystore/secret/local-blocklist file is tracked in Git
if (Get-Command git -ErrorAction SilentlyContinue) {
    $trackedFiles = @(git -C $RootDir ls-files 2>$null)
    $forbiddenTrackedRegex = '(?i)(\.log(\.old|\.\d+)?$|\.jks$|\.keystore$|\.pem$|\.key$|(^|[\\/])local\.properties$|(^|[\\/])paired-devices\.json$|(^|[\\/])nuvio-bridge\.json$|(^|[\\/])\.env(\.|$)|(^|[\\/])\.privacy-blocklist\.local$|^server/config\.json$)'
    foreach ($tf in $trackedFiles) {
        if ($tf -match $forbiddenTrackedRegex) {
            $findings += [PSCustomObject]@{
                Rule = "ForbiddenTrackedFile"
                File = $tf
                Line = 0
                Snippet = "Sensitive or local runtime file tracked in git index"
            }
        }
    }
}

$files = Get-ChildItem -Path $RootDir -Recurse -File | Where-Object {
    if ($_.FullName -match $excludedDirs) { return $false }
    if ($excludedExts -contains $_.Extension.ToLowerInvariant()) { return $false }
    if ($excludedFiles -contains $_.Name) { return $false }
    foreach ($fp in $excludedFilePatterns) {
        if ($_.Name -match $fp) { return $false }
    }
    return $true
}

foreach ($file in $files) {
    $rel = $file.FullName.Substring($RootDir.Length).TrimStart('\', '/')
    $relNormalized = $rel.Replace('\', '/')
    $lines = @(Get-Content -Path $file.FullName -Encoding UTF8 -ErrorAction SilentlyContinue)
    if ($lines.Count -eq 0) { continue }
    for ($i = 0; $i -lt $lines.Count; $i++) {
        $line = [string]$lines[$i]
        foreach ($p in $patterns) {
            if ($line -match $p.Regex) {
                # Allow only the exact documented example token in SECURITY.md
                if ($p.Name -eq "LeakedSessionToken" -and $relNormalized -eq "SECURITY.md") {
                    $matchesInLine = [regex]::Matches($line, $p.Regex)
                    $allExample = ($matchesInLine.Count -gt 0)
                    foreach ($m in $matchesInLine) {
                        if ($m.Value -ne $documentedExampleToken) { $allExample = $false }
                    }
                    if ($allExample) { continue }
                }
                $findings += [PSCustomObject]@{
                    Rule = $p.Name
                    File = $relNormalized
                    Line = $i + 1
                    Snippet = $line.Trim().Substring(0, [Math]::Min(120, $line.Trim().Length))
                }
            }
        }
    }
}

if ($findings.Count -gt 0) {
    Write-Host "[FAIL] Found $($findings.Count) personal/sensitive occurrence(s):" -ForegroundColor Red
    $findings | Format-Table -AutoSize
    exit 1
}

$localNote = if ($localRulesCount -gt 0) { "; $localRulesCount local blocklist rule(s)" } else { "" }
Write-Host "[PASS] Privacy audit clean ($($files.Count) files scanned$localNote; 0 findings)." -ForegroundColor Green
exit 0
