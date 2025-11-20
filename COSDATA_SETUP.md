# 🚀 Cosdata Setup Guide (Docker)

This guide will help you set up Cosdata using Docker for the Smart FAQ Assistant.

## ✅ Prerequisites

- Docker Desktop installed and running
- Windows PowerShell

## 📦 Step 1: Pull Cosdata Docker Image

```powershell
docker pull cosdataio/cosdata:latest
```

## 🚀 Step 2: Run Cosdata Server

```powershell
docker run -d `
  --name cosdata-server `
  -p 8443:8443 `
  -p 50051:50051 `
  cosdataio/cosdata:latest
```

**Explanation:**
- `-d` - Run in detached mode (background)
- `--name cosdata-server` - Name the container
- `-p 8443:8443` - Expose HTTP API port
- `-p 50051:50051` - Expose gRPC port

## ✅ Step 3: Verify Cosdata is Running

```powershell
# Check if container is running
docker ps

# Check logs
docker logs cosdata-server

# Test the health endpoint
curl http://localhost:8443/health
```

You should see: `{"status": "healthy"}`

## 🛑 Managing the Container

**Stop Cosdata:**
```powershell
docker stop cosdata-server
```

**Start Cosdata:**
```powershell
docker start cosdata-server
```

**View Logs:**
```powershell
docker logs -f cosdata-server
```

**Remove Container:**
```powershell
docker rm -f cosdata-server
```

## 🔄 Restart with Persistent Data (Optional)

To keep your data between container restarts:

```powershell
# Create a volume
docker volume create cosdata-data

# Run with volume mount
docker run -d `
  --name cosdata-server `
  -p 8443:8443 `
  -p 50051:50051 `
  -v cosdata-data:/root/.cosdata `
  cosdataio/cosdata:latest
```

## 🔧 Configuration

The backend is already configured to connect to:
- **Host:** `http://localhost:8443`
- **Username:** `admin`
- **Password:** `admin`

Check `backend/.env` if you need to modify these settings.

## 🐛 Troubleshooting

**Port Already in Use?**
```powershell
# Use different ports
docker run -d `
  --name cosdata-server `
  -p 9443:8443 `
  -p 60051:50051 `
  cosdataio/cosdata:latest

# Update backend/.env
# COSDATA_API_URL=http://localhost:9443
```

**Container Won't Start?**
```powershell
# Check logs
docker logs cosdata-server

# Ensure Docker is running
docker info
```

## ✅ Next Steps

Once Cosdata is running:

1. Start the backend: `cd backend && npm run dev`
2. Start the frontend: `cd frontend && npm run dev`
3. Open http://localhost:5173
4. Load sample FAQs and test semantic search!

## 📚 Additional Resources

- [Cosdata GitHub](https://github.com/cosdata/cosdata)
- [Cosdata Documentation](https://docs.cosdata.io/)
- [Docker Documentation](https://docs.docker.com/)
