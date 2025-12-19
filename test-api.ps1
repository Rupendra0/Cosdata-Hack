# Test the Smart FAQ Assistant API

Write-Host "🧪 Testing Smart FAQ Assistant" -ForegroundColor Cyan
Write-Host "==============================" -ForegroundColor Cyan
Write-Host ""

$baseUrl = "http://localhost:5050"

# Test 1: Health Check
Write-Host "1️⃣ Testing health endpoint..." -ForegroundColor Yellow
try {
    $health = Invoke-RestMethod -Uri "$baseUrl/health"
    Write-Host "✅ Health check passed: $($health.message)" -ForegroundColor Green
} catch {
    Write-Host "❌ Health check failed" -ForegroundColor Red
    exit 1
}

# Test 2: Add a single FAQ
Write-Host ""
Write-Host "2️⃣ Adding a test FAQ..." -ForegroundColor Yellow
$faq = @{
    question = "What are your business hours?"
    answer = "We are open Monday to Friday, 9 AM to 6 PM EST."
    category = "general"
} | ConvertTo-Json

try {
    $result = Invoke-RestMethod -Uri "$baseUrl/api/faq" `
        -Method Post `
        -Body $faq `
        -ContentType "application/json"
    
    Write-Host "✅ FAQ added successfully: $($result.data.id)" -ForegroundColor Green
    $faqId = $result.data.id
} catch {
    Write-Host "❌ Failed to add FAQ: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Response: $($_.ErrorDetails.Message)" -ForegroundColor Red
}

# Test 3: Search
Write-Host ""
Write-Host "3️⃣ Testing semantic search..." -ForegroundColor Yellow
Start-Sleep -Seconds 2  # Give time for embedding generation

$searchQuery = @{
    query = "When are you open?"
    topK = 5
} | ConvertTo-Json

try {
    $searchResults = Invoke-RestMethod -Uri "$baseUrl/api/search" `
        -Method Post `
        -Body $searchQuery `
        -ContentType "application/json"
    
    Write-Host "✅ Search completed. Found $($searchResults.data.Count) results" -ForegroundColor Green
    
    if ($searchResults.data.Count -gt 0) {
        Write-Host ""
        Write-Host "📋 Top Result:" -ForegroundColor Cyan
        $top = $searchResults.data[0]
        Write-Host "  Q: $($top.metadata.question)" -ForegroundColor White
        Write-Host "  A: $($top.metadata.answer)" -ForegroundColor White
        if ($top.score) {
            Write-Host "  Similarity: $([math]::Round($top.score * 100, 2))%" -ForegroundColor Yellow
        }
    }
} catch {
    Write-Host "❌ Search failed: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Response: $($_.ErrorDetails.Message)" -ForegroundColor Red
}

# Test 4: Get all FAQs
Write-Host ""
Write-Host "4️⃣ Getting all FAQs..." -ForegroundColor Yellow
try {
    $allFaqs = Invoke-RestMethod -Uri "$baseUrl/api/faq"
    Write-Host "✅ Retrieved $($allFaqs.data.Count) FAQs" -ForegroundColor Green
} catch {
    Write-Host "❌ Failed to get FAQs" -ForegroundColor Red
}

Write-Host ""
Write-Host "==============================" -ForegroundColor Cyan
Write-Host "✅ All tests completed!" -ForegroundColor Green
Write-Host ""
Write-Host "🌐 You can now start the frontend:" -ForegroundColor Cyan
Write-Host "  cd frontend" -ForegroundColor White
Write-Host "  npm run dev" -ForegroundColor White
Write-Host ""
Write-Host "Then open: http://localhost:5173" -ForegroundColor Green
Write-Host "==============================" -ForegroundColor Cyan
