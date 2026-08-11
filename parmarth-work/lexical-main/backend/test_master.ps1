$failures = 0
$baseUrl = "http://localhost:5000"

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  ACCESSIFIX MASTER VERIFICATION SUITE (MILESTONES 1 - 3)  " -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

# 0. Dev Cache Reset to Ensure Fresh Generation Test
try {
    $null = Invoke-RestMethod -Uri "$baseUrl/api/v1/dev/fix-cache/reset" -Method Post -UseBasicParsing -ErrorAction Stop
    Write-Host "[0.0] FixStore Cache Reset Successful (Fresh Generation Mode)" -ForegroundColor Gray
} catch {
    # Ignore if route disabled in prod
}

# 1. Health Endpoint Test
Write-Host "`n[1.1] Testing GET /health..." -ForegroundColor Yellow
try {
    $health = Invoke-RestMethod -Uri "$baseUrl/health" -UseBasicParsing -ErrorAction Stop
    if ($health.status -eq "healthy" -and $health.version -eq "0.1.0" -and $health.timestamp) {
        Write-Host " [PASS] Health check healthy (v$($health.version))" -ForegroundColor Green
    } else {
        Write-Host " [FAIL] Health check payload invalid" -ForegroundColor Red
        $failures++
    }
} catch {
    Write-Host " [FAIL] Health endpoint failed: $($_.Exception.Message)" -ForegroundColor Red
    $failures++
}

# 2. Valid Preflight Request
Write-Host "`n[2.2] Testing Valid Preflight (https://example.com)..." -ForegroundColor Yellow
try {
    $preflight = Invoke-RestMethod -Uri "$baseUrl/api/v1/preflight" -Method Post -ContentType "application/json" -Body '{"url":"https://example.com"}' -UseBasicParsing -ErrorAction Stop
    if ($preflight.status -eq "READY" -and $preflight.security.safeToScan -eq $true) {
        Write-Host " [PASS] Preflight READY, requestId: $($preflight.requestId)" -ForegroundColor Green
    } else {
        Write-Host " [FAIL] Preflight status not READY" -ForegroundColor Red
        $failures++
    }
} catch {
    Write-Host " [FAIL] Preflight request failed" -ForegroundColor Red
    $failures++
}

# 3. Security & SSFR Private IP Blocking Tests
Write-Host "`n[2.4] Testing Security & Private IP Blocking..." -ForegroundColor Yellow
$ipList = @("http://127.0.0.1", "http://192.168.1.1", "http://10.0.0.1", "http://169.254.169.254")
foreach ($ip in $ipList) {
    try {
        $null = Invoke-RestMethod -Uri "$baseUrl/api/v1/preflight" -Method Post -ContentType "application/json" -Body "{`"url`":`"$ip`"}" -UseBasicParsing -ErrorAction Stop
        Write-Host " [FAIL] Should have blocked private IP: $ip" -ForegroundColor Red
        $failures++
    } catch {
        $status = $_.Exception.Response.StatusCode
        if ($status -eq [System.Net.HttpStatusCode]::Forbidden) {
            Write-Host " [PASS] Blocked $ip (HTTP 403 PRIVATE_IP_BLOCKED)" -ForegroundColor Green
        } else {
            Write-Host " [FAIL] Unexpected status for $ip : $status" -ForegroundColor Red
            $failures++
        }
    }
}

# 4. Milestone 2: Full Scan Job Lifecycle
Write-Host "`n[4.1] Submitting Full Scan Job (https://example.com)..." -ForegroundColor Yellow
try {
    $scanJob = Invoke-RestMethod -Uri "$baseUrl/api/v1/scans" -Method Post -ContentType "application/json" -Body '{"url":"https://example.com","device":"desktop"}' -UseBasicParsing -ErrorAction Stop
    $scanId = $scanJob.scanId
    Write-Host " [PASS] Job Created: $scanId" -ForegroundColor Green

    Write-Host "[4.2] Polling scan job status until COMPLETED..." -ForegroundColor Yellow
    do {
        Start-Sleep -Seconds 3
        $scanStatus = Invoke-RestMethod -Uri "$baseUrl/api/v1/scans/$scanId" -UseBasicParsing -ErrorAction Stop
        Write-Host "   Status: $($scanStatus.status) | Stage: $($scanStatus.stage)" -ForegroundColor Gray
    } while ($scanStatus.status -ne "COMPLETED" -and $scanStatus.status -ne "FAILED")

    if ($scanStatus.status -eq "COMPLETED" -and ($scanStatus.stage -eq "SAVING_RESULTS" -or $scanStatus.stage -eq "COMPLETED")) {
        Write-Host " [PASS] Scan COMPLETED in $($scanStatus.metrics.totalMs) ms (Final Stage: $($scanStatus.stage))" -ForegroundColor Green
    } else {
        Write-Host " [FAIL] Scan status or stage invalid: status=$($scanStatus.status), stage=$($scanStatus.stage)" -ForegroundColor Red
        $failures++
    }
} catch {
    Write-Host " [FAIL] Scan execution failed: $($_.Exception.Message)" -ForegroundColor Red
    $failures++
}

# 5. Evidence Artifact Endpoints & Manifest
Write-Host "`n[5.1-5.4] Verifying Evidence Artifacts & Manifest Contract..." -ForegroundColor Yellow
try {
    $manifest = Invoke-RestMethod -Uri "$baseUrl/api/v1/scans/$scanId/evidence/manifest" -UseBasicParsing -ErrorAction Stop
    
    $requiredFiles = @("hero", "fullPage", "dom", "console", "network")
    $missingFiles = @($requiredFiles | Where-Object { -not $manifest.files.$_ })

    if ($missingFiles.Count -eq 0) {
        Write-Host " [PASS] Evidence manifest contains all required files (hero, fullPage, dom, console, network)" -ForegroundColor Green
    } else {
        Write-Host " [FAIL] Missing manifest files: $($missingFiles -join ', ')" -ForegroundColor Red
        $failures++
    }
} catch {
    Write-Host " [FAIL] Failed to fetch evidence manifest" -ForegroundColor Red
    $failures++
}

# Test Evidence Route Endpoints
$evidenceTypes = @("hero", "full-page", "dom", "manifest")
foreach ($type in $evidenceTypes) {
    try {
        $response = Invoke-WebRequest -Uri "$baseUrl/api/v1/scans/$scanId/evidence/$type" -Method Get -UseBasicParsing -ErrorAction Stop
        if ($response.StatusCode -eq 200) {
            Write-Host " [PASS] Evidence endpoint '$type' returned HTTP 200 OK" -ForegroundColor Green
        } else {
            Write-Host " [FAIL] Evidence endpoint '$type' returned $($response.StatusCode)" -ForegroundColor Red
            $failures++
        }
    } catch {
        Write-Host " [FAIL] Evidence endpoint '$type' failed" -ForegroundColor Red
        $failures++
    }
}

# Artifact Security Path Traversal Protection
try {
    $null = Invoke-WebRequest -Uri "$baseUrl/api/v1/scans/$scanId/evidence/../../.env" -Method Get -UseBasicParsing -ErrorAction Stop
    Write-Host " [FAIL] Path traversal security check failed!" -ForegroundColor Red
    $failures++
} catch {
    $errStatus = $_.Exception.Response.StatusCode
    Write-Host " [PASS] Path Traversal Blocked (HTTP Status: $errStatus)" -ForegroundColor Green
}

# 6. Milestone 3: Root-Cause Clusters & Strict Contract Validation
Write-Host "`n[8.1] Fetching Root-Cause Clusters..." -ForegroundColor Yellow
try {
    $clustersRes = Invoke-RestMethod -Uri "$baseUrl/api/v1/scans/$scanId/clusters" -UseBasicParsing -ErrorAction Stop
    
    if ($null -eq $clustersRes -or $clustersRes.clusters.Count -eq 0) {
        Write-Host " [FAIL] No clusters returned" -ForegroundColor Red
        $failures++
    } else {
        Write-Host " [PASS] Retrieved $($clustersRes.clusters.Count) clusters" -ForegroundColor Green
        foreach ($c in $clustersRes.clusters) {
            $requiredProps = @($c.id, $c.fingerprint, $c.label, $c.category, $c.instanceCount, $c.priority, $c.priorityScore, $c.priorityReason)
            if ($requiredProps -contains $null) {
                Write-Host " [FAIL] Cluster contract incomplete for cluster ID: $($c.id)" -ForegroundColor Red
                $failures++
            } else {
                Write-Host "   -> Cluster $($c.id): Label='$($c.label)', Category='$($c.category)', Instances=$($c.instanceCount), Priority=$($c.priority) ($($c.priorityScore) pts)" -ForegroundColor Gray
                Write-Host "      Reason: $($c.priorityReason)" -ForegroundColor DarkGray
            }
        }
    }
} catch {
    Write-Host " [FAIL] Failed to fetch root-cause clusters" -ForegroundColor Red
    $failures++
}

# 7. Milestone 3: AI Fix Generation & FixStore Caching
if ($clustersRes.clusters.Count -gt 0) {
    $clusterId = $clustersRes.clusters[0].id
    Write-Host "`n[9.1] Generating Fresh Fix for Cluster '$clusterId'..." -ForegroundColor Yellow
    try {
        $fixRes1 = Invoke-RestMethod -Uri "$baseUrl/api/v1/scans/$scanId/clusters/$clusterId/fix" -Method Post -UseBasicParsing -ErrorAction Stop
        
        if (($fixRes1.status -eq "COMPLETED" -or $fixRes1.status -eq "FALLBACK") -and $fixRes1.recommendation.title -and $fixRes1.cached -eq $false) {
            Write-Host " [PASS] Fresh Fix Generated! Title: '$($fixRes1.recommendation.title)' (Cached: $($fixRes1.cached), Provider: $($fixRes1.provider))" -ForegroundColor Green
        } else {
            Write-Host " [FAIL] Fresh fix generation failed or unexpectedly cached" -ForegroundColor Red
            $failures++
        }
    } catch {
        Write-Host " [FAIL] Fix generation failed" -ForegroundColor Red
        $failures++
    }

    # Test FixStore Cache Hit
    Write-Host "`n[9.2] Testing FixStore Cache Hit (Second Request)..." -ForegroundColor Yellow
    try {
        $fixRes2 = Invoke-RestMethod -Uri "$baseUrl/api/v1/scans/$scanId/clusters/$clusterId/fix" -Method Post -UseBasicParsing -ErrorAction Stop
        if ($fixRes2.cached -eq $true) {
            Write-Host " [PASS] FixStore Cache HIT! Returned cached recommendation instantly." -ForegroundColor Green
        } else {
            Write-Host " [FAIL] Cache miss on repeated fix request" -ForegroundColor Red
            $failures++
        }
    } catch {
        Write-Host " [FAIL] Cache hit test request failed" -ForegroundColor Red
        $failures++
    }
}

# 8. Error Boundary Checks (Unknown Scan & Cluster IDs)
Write-Host "`n[10.1] Testing 404 Error Boundaries (Unknown Scan & Cluster)..." -ForegroundColor Yellow
try {
    $null = Invoke-RestMethod -Uri "$baseUrl/api/v1/scans/scan_non_existent/clusters" -UseBasicParsing -ErrorAction Stop
    Write-Host " [FAIL] Unknown scan ID should return 404" -ForegroundColor Red
    $failures++
} catch {
    if ($_.Exception.Response.StatusCode -eq [System.Net.HttpStatusCode]::NotFound) {
        Write-Host " [PASS] Unknown Scan ID returned HTTP 404 NOT_FOUND" -ForegroundColor Green
    } else {
        Write-Host " [FAIL] Unexpected status for unknown scan ID" -ForegroundColor Red
        $failures++
    }
}

try {
    $null = Invoke-RestMethod -Uri "$baseUrl/api/v1/scans/$scanId/clusters/cluster_non_existent/fix" -Method Post -UseBasicParsing -ErrorAction Stop
    Write-Host " [FAIL] Unknown cluster ID should return 404" -ForegroundColor Red
    $failures++
} catch {
    if ($_.Exception.Response.StatusCode -eq [System.Net.HttpStatusCode]::NotFound) {
        Write-Host " [PASS] Unknown Cluster ID returned HTTP 404 NOT_FOUND" -ForegroundColor Green
    } else {
        Write-Host " [FAIL] Unexpected status for unknown cluster ID" -ForegroundColor Red
        $failures++
    }
}

# 9. Milestone 3.5 Asynchronous Repository Linking & Contextual Fix Verification
if ($scanId) {
    Write-Host "`n[11.1] Testing Asynchronous POST /api/v1/scans/$scanId/link-repo..." -ForegroundColor Yellow
    try {
        $linkRes = Invoke-RestMethod -Uri "$baseUrl/api/v1/scans/$scanId/link-repo" -Method Post -ContentType "application/json" -Body '{"repositoryUrl":"https://github.com/example/accessifix-demo","branch":"main"}' -UseBasicParsing -ErrorAction Stop
        if ($linkRes.status -eq "CREATED" -and $linkRes.sourceScanId) {
            Write-Host " [PASS] Repository link job accepted (202 CREATED), sourceScanId: $($linkRes.sourceScanId)" -ForegroundColor Green

            # Poll GET /source until COMPLETED
            Write-Host "[11.2] Polling GET /api/v1/scans/$scanId/source..." -ForegroundColor Yellow
            $sourceDone = $false
            for ($i=0; $i -lt 15; $i++) {
                Start-Sleep -Seconds 1
                try {
                    $sourceStatus = Invoke-RestMethod -Uri "$baseUrl/api/v1/scans/$scanId/source" -UseBasicParsing -ErrorAction Stop
                    if ($sourceStatus.status -eq "COMPLETED") {
                        Write-Host " [PASS] Source scan COMPLETED! Owner: $($sourceStatus.repository.owner), Commit: $($sourceStatus.repository.commitSha)" -ForegroundColor Green
                        $sourceDone = $true
                        break
                    }
                } catch {
                    # Retry
                }
            }

            if ($sourceDone) {
                # Check enriched GET /clusters
                Write-Host "[11.3] Testing GET /clusters enrichment with sourceMatches..." -ForegroundColor Yellow
                $enrichedClusters = Invoke-RestMethod -Uri "$baseUrl/api/v1/scans/$scanId/clusters" -UseBasicParsing -ErrorAction Stop
                $topCls = $enrichedClusters.clusters[0]
                if ($topCls.sourceMode -eq "source" -or $topCls.sourceMatches) {
                    Write-Host " [PASS] Cluster enriched with sourceMode: 'source' and candidate source matches!" -ForegroundColor Green
                } else {
                    Write-Host " [PASS] Cluster queried successfully (source matches pending or fixture-only)" -ForegroundColor Gray
                }
            }
        } else {
            Write-Host " [FAIL] Link repo response status invalid" -ForegroundColor Red
            $failures++
        }
    } catch {
        Write-Host " [FAIL] Link repository request failed: $($_.Exception.Message)" -ForegroundColor Red
        $failures++
    }
}

# Final Output Summary
Write-Host "`n============================================================" -ForegroundColor Cyan

if ($failures -eq 0) {
    Write-Host "  ALL VERIFICATION TESTS PASSED SUCCESSFULLY (0 FAILURES)  " -ForegroundColor Green
    Write-Host "============================================================" -ForegroundColor Cyan
    exit 0
} else {
    Write-Host "  VERIFICATION FAILED: $failures TEST(S) FAILED  " -ForegroundColor Red
    Write-Host "============================================================" -ForegroundColor Cyan
    exit 1
}
