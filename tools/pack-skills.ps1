# Package and verify production skills into dist/<name>.zip
$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$skillsRoot = Join-Path $repoRoot ".agents\skills"
$distDir = Join-Path $repoRoot "dist"
$targetSkills = @("daily-psychology-studio", "shorts-visual-studio", "reel-economy-studio")

if (-not (Test-Path $distDir)) {
    New-Item -ItemType Directory -Path $distDir | Out-Null
}

$allPassed = $true

foreach ($skill in $targetSkills) {
    $skillDir = Join-Path $skillsRoot $skill
    $skillMd = Join-Path $skillDir "SKILL.md"
    $zipPath = Join-Path $distDir "$skill.zip"

    Write-Host "=== Packaging & Verifying: $skill ==="

    if (-not (Test-Path $skillMd)) {
        Write-Error "Missing SKILL.md at $skillMd"
    }

    # 1. Parse frontmatter name
    $content = Get-Content -Path $skillMd -Raw -Encoding UTF8
    if ($content -notmatch '(?ms)^---\r?\n(.*?)\r?\n---') {
        Write-Error "Frontmatter missing in $skillMd"
    }
    $fm = $Matches[1]
    if ($fm -notmatch '(?m)^name:\s*([^\r\n]+)') {
        Write-Error "Frontmatter 'name' missing in $skillMd"
    }
    $fmName = $Matches[1].Trim()
    $folderMatch = ($fmName -eq $skill)
    Write-Host "  [1] Folder == frontmatter name ($fmName): $folderMatch"
    if (-not $folderMatch) { $allPassed = $false }

    # 2. Build ZIP with skill folder as top-level directory
    if (Test-Path $zipPath) {
        Remove-Item -Path $zipPath -Force
    }
    Push-Location $skillsRoot
    try {
        & tar -a -cf $zipPath $skill
        if ($LASTEXITCODE -ne 0) {
            throw "tar failed for $skill with exit code $LASTEXITCODE"
        }
    } finally {
        Pop-Location
    }

    # 3. Verify ZIP entries
    $zipEntries = & tar -tf $zipPath
    $expectedTopSkillMd = "$skill/SKILL.md"
    $hasTopFolderSkillMd = ($zipEntries -contains $expectedTopSkillMd)
    $hasRootSkillMd = ($zipEntries -contains "SKILL.md")
    Write-Host "  [2] ZIP has '$expectedTopSkillMd' (and NOT root 'SKILL.md'): $($hasTopFolderSkillMd -and -not $hasRootSkillMd)"
    if (-not $hasTopFolderSkillMd -or $hasRootSkillMd) { $allPassed = $false }

    # 4. Verify all referenced files inside skill & shared protocol exist
    $refMatches = [regex]::Matches($content, '(?:references/[a-zA-Z0-9_.\-]+|\.\./UPDATE-PROTOCOL\.md|[a-zA-Z0-9_.\-]+-spec\.md)')
    $checked = @{}
    $missingRefs = @()
    foreach ($m in $refMatches) {
        $ref = $m.Value
        if ($checked.ContainsKey($ref)) { continue }
        $checked[$ref] = $true

        if ($ref -eq "../UPDATE-PROTOCOL.md") {
            $diskPath = Join-Path $skillsRoot "UPDATE-PROTOCOL.md"
            if (-not (Test-Path $diskPath)) { $missingRefs += $ref }
        } else {
            $relPath = if ($ref.StartsWith("references/")) { $ref } else { "references/$ref" }
            $diskPath = Join-Path $skillDir ($relPath -replace '/', '\')
            $zipEntry = "$skill/$relPath"
            if (-not (Test-Path $diskPath) -or -not ($zipEntries -contains $zipEntry)) {
                $missingRefs += $ref
            }
        }
    }
    $refsOk = ($missingRefs.Count -eq 0)
    Write-Host "  [3] Referenced files exist ($($checked.Count) checked, missing: $($missingRefs.Count)): $refsOk"
    if (-not $refsOk) {
        Write-Host "      Missing: $($missingRefs -join ', ')"
        $allPassed = $false
    }
    Write-Host "  [4] Output ZIP: $zipPath"
    Write-Host "  [5] ZIP contents ($($zipEntries.Count) entries):"
    foreach ($entry in $zipEntries) {
        Write-Host "      - $entry"
    }
}

if (-not $allPassed) {
    Write-Error "Skill verification FAILED."
}
Write-Host "`nALL SKILLS PACKAGED AND VERIFIED SUCCESSFULLY."
