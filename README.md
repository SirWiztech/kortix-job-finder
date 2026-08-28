# Facebook Customer Finder

Automated lead generation system that scans Facebook groups for potential customers, service requests, and business opportunities. Built for businesses looking to discover leads on Facebook.

## What This Project Does

- Searches Facebook groups by your service/product phrase
- Enables `Public groups` filter before collecting links
- Collects customer posts from groups with:
  - `Author` name
  - `Post Time`
  - `Content`
  - `Clickable Post Link`
- Displays results directly in the web UI with copy-to-clipboard support
- Runs in headless mode by default (invisible browser)

## Quick Start

For the full startup flow, see:

- [RUN_SYSTEM.md](RUN_SYSTEM.md)
- [CLIENT_README.md](CLIENT_README.md)

## Host Requirements

- Windows, macOS, or Linux
- Docker Desktop (recommended) or Python 3.10+
- Internet connection
- A Facebook account (auto-login via `.env` or manual login)

## Run with Docker (Recommended)

```bash
docker compose up --build -d
```

Open `http://localhost:5000`

## Run Locally

```bash
pip install -r requirements.txt
python app.py
```

## Environment Variables

Create a `.env` file in the project root:

```
FB_EMAIL=your-email@gmail.com
FB_PASSWORD=your-password
```

These credentials are used for automatic Facebook login.

## Web UI Features

- **Start Finding Leads** — starts a new customer discovery search
- **Stop** — stops your current search
- **Discovery Log** — shows real-time progress
- **View Leads** — opens a modal with scraped customer posts and clickable links
- **Copy All Leads** — copies all results to clipboard
- **Search History** — shows your previous campaigns
- **Dark/Light Mode** — toggle with the theme button

## Queue Behavior

- Only **one** scraping run executes at a time
- Additional runs are queued and execute in order
- Each browser gets its own `client_id` — users control only their own searches

## Input Fields

| Field | Description |
|-------|-------------|
| **What service or product do you offer?** | Search phrase for Facebook groups |
| **How many groups?** | Number of Facebook groups to scan |
| **Leads per group** | Maximum customer posts to capture from each group |

> Expected results = `groups × leads/group` (best effort)

## Architecture

- `app.py` — Flask web server with API endpoints
- `facebook_scraper/` — Core scraping logic
  - `browser.py` — Chrome WebDriver management
  - `scraper.py` — Facebook search and post extraction
  - `runner.py` — Job orchestration
  - `config.py` — Settings dataclass
  - `job_store.py` — Job persistence (Redis/file)
  - `run_history_store.py` — Run history (PostgreSQL/file)

## Share with Others (ngrok)

1. Start the app: `docker compose up --build -d`
2. Expose port 5000: `ngrok http 5000`
3. Share the `https://...ngrok...` URL

Users only need a browser — no local installation required.

## Troubleshooting

### Facebook login blocked
If automatic login fails, the browser will fall back to manual login. Use the noVNC viewer at `http://localhost:7900` (Docker) to complete login manually.

### Chrome profile issues
Delete `web_profiles/persistent-profile` and restart to get a fresh browser profile.
