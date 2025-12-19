$body = @{ query = "pricing" } | ConvertTo-Json
Invoke-RestMethod -Uri 'http://localhost:5050/api/search' -Method Post -Body $body -ContentType 'application/json' | ConvertTo-Json -Depth 6
