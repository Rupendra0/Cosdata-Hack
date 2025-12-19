$token = $env:HF_API_TOKEN
if (-not $token) {
	throw 'HF_API_TOKEN environment variable is not set.'
}

$headers = @{ Authorization = "Bearer $token" }
$body = '{"inputs":["cosdata"]}'
Invoke-WebRequest -Uri 'https://router.huggingface.co/hf-inference/models/BAAI/bge-small-en-v1.5' -Method POST -Headers $headers -Body $body -ContentType 'application/json' | Select-Object StatusCode, Content
