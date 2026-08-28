FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV TZ=UTC

# Install minimal dependencies for Playwright
RUN apt-get update && apt-get install -y --no-install-recommends \
    wget \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy requirements first for better caching
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Install Playwright browsers (Chromium only, ~150MB vs ~350MB for system Chromium)
RUN playwright install chromium

# Create directories the app needs
RUN mkdir -p web_outputs web_profiles

# Copy the rest of the application
COPY . .

EXPOSE 5000

CMD ["python", "app.py"]
