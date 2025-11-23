#worldpulse-app.sh
#!/bin/bash

echo "=========================================================="
echo "   🌍 WorldPulse Dashboard - Production Deployment"
echo "=========================================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored output
print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

print_info() {
    echo -e "${YELLOW}ℹ️  $1${NC}"
}

# Step 1: Create temporary directory structure
print_info "Step 1: Creating temporary directories..."
mkdir -p tempdir/templates tempdir/static

if [ $? -eq 0 ]; then
    print_success "Directories created successfully"
else
    print_error "Failed to create directories"
    exit 1
fi

# Step 2: Copy application files
print_info "Step 2: Copying application files..."
cp app.py tempdir/
cp -r templates/* tempdir/templates/
cp -r static/* tempdir/static/

if [ $? -eq 0 ]; then
    print_success "Files copied successfully"
else
    print_error "Failed to copy files"
    exit 1
fi

# Step 3: Create requirements.txt
print_info "Step 3: Creating requirements.txt..."
cat > tempdir/requirements.txt << 'EOF'
Flask==3.0.0
requests==2.31.0
Werkzeug==3.0.1
gunicorn==21.2.0
EOF

if [ $? -eq 0 ]; then
    print_success "requirements.txt created"
else
    print_error "Failed to create requirements.txt"
    exit 1
fi

# Step 4: Generate Dockerfile
print_info "Step 4: Generating Dockerfile..."
cat > tempdir/Dockerfile << 'EOF'
FROM python:3.9

# Set working directory
WORKDIR /home/worldpulse

# Copy requirements and install Python packages
COPY requirements.txt .
RUN pip install --no-cache-dir --progress-bar off -r requirements.txt

# Copy application files
COPY ./static /home/worldpulse/static/
COPY ./templates /home/worldpulse/templates/
COPY app.py /home/worldpulse/

# Create non-root user for security
RUN useradd -m -u 1000 appuser && chown -R appuser:appuser /home/worldpulse
USER appuser

# Expose port
EXPOSE 8080

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD curl -f http://localhost:8080/ || exit 1

# Set environment variables
ENV FLASK_APP=app.py
ENV PYTHONUNBUFFERED=1

# Run application
CMD ["gunicorn", "--bind", "0.0.0.0:8080", "app:app"]
EOF

if [ $? -eq 0 ]; then
    print_success "Dockerfile created successfully"
else
    print_error "Failed to create Dockerfile"
    exit 1
fi

# Step 5: Change to temp directory and build
cd tempdir

print_info "Step 5: Building Docker image..."
print_info "This may take a few minutes on first run..."
docker build -t worldpulseapp .

if [ $? -ne 0 ]; then
    print_error "Docker build failed!"
    exit 1
fi
print_success "Docker image built successfully"

# Step 6: Stop and remove existing container
print_info "Step 6: Checking for existing container..."
if [ "$(docker ps -aq -f name=worldpulserunning)" ]; then
    print_info "Found existing container. Stopping and removing..."
    docker stop worldpulserunning 2>/dev/null
    docker rm worldpulserunning 2>/dev/null
    print_success "Old container removed"
else
    print_success "No existing container found"
fi

# Step 7: Run Docker container
print_info "Step 7: Starting Docker container..."
docker run -t -d -p 8080:8080 \
    --name worldpulserunning \
    --restart unless-stopped \
    worldpulseapp

if [ $? -ne 0 ]; then
    print_error "Failed to start Docker container!"
    exit 1
fi
print_success "Container started successfully"

# Wait for container to be ready
print_info "Waiting for application to start..."
sleep 3

# Step 8: Verify deployment
print_info "Step 8: Verifying deployment..."
echo ""
docker ps -a | grep worldpulserunning

# Test if application is responding
if curl -f http://localhost:8080 > /dev/null 2>&1; then
    print_success "Application is responding!"
else
    print_error "Application is not responding. Check logs with: docker logs worldpulserunning"
fi

echo ""
echo "=========================================================="
echo "   ✅ Deployment Complete!"
echo "=========================================================="
echo ""
echo -e "${GREEN}🌐 Application URL:${NC} http://localhost:8080"
echo -e "${GREEN}🐳 Container name:${NC}  worldpulserunning"
echo -e "${GREEN}📝 Image name:${NC}      worldpulseapp"
echo ""
echo "📋 Quick Commands:"
echo "  View logs:       docker logs worldpulserunning"
echo "  Follow logs:     docker logs -f worldpulserunning"
echo "  Stop container:  docker stop worldpulserunning"
echo "  Start container: docker start worldpulserunning"
echo "  Restart:         docker restart worldpulserunning"
echo "  Remove:          docker rm -f worldpulserunning"
echo "  Shell access:    docker exec -it worldpulserunning /bin/bash"
echo "  Container stats: docker stats worldpulserunning"
echo ""
echo "🔑 API Keys Configured:"
echo "  🌤️  OpenWeather API: d00cf0f3fcd8f387b6e6ed47b6fbdb63"
echo "  📰 News API:         c4af0b73a6e84020b5fc1476ab2ddc9a"
echo ""
echo "✨ Features Available:"
echo "  ✅ Real-time Weather Data (Multi-city support)"
echo "  ✅ Live News from 80+ sources"
echo "  ✅ Bookmarks & Favorites"
echo "  ✅ Dark Mode"
echo "  ✅ Search & Filters"
echo "  ✅ Persistent Storage"
echo "  ✅ Auto-refresh (5 minutes)"
echo ""
echo "🚀 Open your browser and navigate to:"
echo -e "${GREEN}   http://localhost:8080${NC}"
echo ""
echo "=========================================================="
