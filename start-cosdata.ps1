# Start Cosdata with admin key
docker rm -f cosdata-server 2>$null

# Use echo to pipe credentials non-interactively
Write-Host "Starting Cosdata server..."
Start-Job -ScriptBlock {
    "admin123`nadmin123" | docker run --rm --name cosdata-server -p 8443:8443 -p 50051:50051 -i cosdataio/cosdata:latest 2>&1
} | Out-Null

Start-Sleep -Seconds 8
Write-Host "Cosdata should be running on http://localhost:8443"
