# BigQuery Release Center

A beautiful, interactive web application built with **Python Flask** and **plain vanilla HTML, JavaScript, and CSS** that fetches, parses, and displays the latest BigQuery release notes. It features real-time search, category filtering, caching, and a built-in Tweet/Post composer to share updates on X (Twitter).

---

## Features

- **Live RSS Feed Parsing**: Fetches the official Atom feed from `https://docs.cloud.google.com/feeds/bigquery-release-notes.xml`.
- **Granular Splitting**: Parses the HTML inside the feed entries to split daily release logs into individual, atomic release cards (e.g., separating Features, Changes, and Issues).
- **Advanced Caching**: Features a thread-safe in-memory cache with a 1-hour Time-to-Live (TTL) to avoid querying Google's servers too frequently, while still offering instantaneous updates on demand.
- **Premium User Interface**: A responsive dark-themed dashboard using modern CSS (Inter typography, glassmorphism, responsive grid, dynamic transitions, color-coded badges, and loading shimmer skeleton animations).
- **Search & Filtering**: Real-time client-side search (filters by content, category, or date) and interactive category pills (Announcement, Feature, Change, Breaking, Issue).
- **X (Twitter) Integration**: An elegant modal dialog to review and edit suggested updates, track character limits (280-char warnings), copy text, and post directly to X using Twitter Web Intents.

---

## Project Structure

```text
bq-release-notes/
├── app.py                  # Flask backend (feed fetcher, parser, cache, & API)
├── requirements.txt        # Python dependencies (Flask, requests, bs4)
├── README.md               # Project documentation (this file)
├── templates/
│   └── index.html          # Semantic HTML dashboard template
└── static/
    ├── style.css           # Premium styling, animations, and color system
    └── script.js           # AJAX fetching, search, filtering, and modal logic
```

---

## Installation & Setup

Follow these steps to run the application locally:

### 1. Prerequisites
Ensure you have **Python 3.12+** installed on your system.

### 2. Create and Activate Virtual Environment
Open PowerShell or your preferred terminal in the project directory:

```powershell
# Create a virtual environment
python -m venv venv

# Activate on Windows (PowerShell)
.\venv\Scripts\Activate.ps1

# Activate on macOS/Linux
source venv/bin/activate
```

### 3. Install Dependencies
Install the required packages using pip:

```bash
pip install -r requirements.txt
```

### 4. Start the Application
Run the Flask server:

```bash
python app.py
```

By default, the application runs on **`http://localhost:5000`**. Open this URL in your web browser.

---

## API Documentation

The backend exposes a simple JSON API:

### `GET /api/releases`
Retrieve parsed release notes and categories.

**Parameters:**
- `refresh` (optional): Set to `true` to bypass the cache and force-fetch the latest feed from Google.

**Response Example:**
```json
{
  "notes": [
    {
      "id": "June_16_2026_Announcement_1a2b3c4d",
      "date": "June 16, 2026",
      "updated": "2026-06-16T00:00:00-07:00",
      "type": "Announcement",
      "link": "https://docs.cloud.google.com/bigquery/docs/release-notes#June_16_2026",
      "content_html": "<p>Table Explorer behavior is moving...</p>",
      "content_text": "Table Explorer behavior is moving...",
      "tweet_text": "📢 #BigQuery Update (June 16, 2026) | Announcement\n\nTable Explorer..."
    }
  ],
  "categories": ["Announcement", "Breaking", "Change", "Feature", "Issue"],
  "last_updated": 1718642788.123
}
```
