# Run WebView2 smoke checks with three invisible windows and a disposable profile.
$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath (Join-Path $PSScriptRoot '..')
try {
    node tools/build.mjs windows
    if ($LASTEXITCODE) { throw 'Frontend build failed' }
    cargo test --release --locked --manifest-path src-tauri/Cargo.toml
    if ($LASTEXITCODE) { throw 'Rust tests failed' }
    cargo build --release --locked --features 'smoke,tauri/custom-protocol' --manifest-path src-tauri/Cargo.toml
    if ($LASTEXITCODE) { throw 'Test build failed' }
    $exe = (Resolve-Path -LiteralPath 'src-tauri/target/release/jimi-pet.exe').Path
    $job = Start-Process -FilePath $exe -PassThru -WindowStyle Hidden
    if (-not $job.WaitForExit(56000)) {
        $job.Kill()
        throw 'Native test timed out'
    }
    $job.Refresh()
    $log = Get-Content -LiteralPath 'build/smoke.jsonl' -Encoding UTF8
    $log
    if ($job.ExitCode -ne 0) { throw "Test exited with $($job.ExitCode)" }
    $states = $log | ForEach-Object { ConvertFrom-Json -InputObject $_ }
    if ($states.failed -contains $true) { throw 'One or more native checks failed' }
    foreach ($stage in 'drawn','hit-test','tray-event','tray','reward','fed','reopened','hunt','confirm','notice','persisted','pickup','finished') {
        if ($states.stage -notcontains $stage) { throw "Missing check $stage" }
    }
} finally {
    Pop-Location
}
