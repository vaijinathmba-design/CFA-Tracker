# CFA Level I — Study Command Centre

A single-directory, zero-build web application that transforms `CFA_L1_Study_Tracker_2Dec.xlsx` into an interactive CFA Level I preparation command centre with live schedule recalculation, IndexedDB persistence, and bidirectional Excel synchronization.

## Flat Project Structure (Zero Subfolders)

```
CFA-Level-1-Study-Command-Centre/
├── index.html                      # Single HTML entry point
├── styles.css                      # White theme & Times New Roman styling
├── app.js                          # State management, Settings & navigation
├── dashboard.js                    # Overview dashboard & Today's Study Plan
├── analytics.js                    # Weekly, Projects, Roadmap & Performance
├── calendar.js                     # Monthly / Weekly / Daily Study Calendar
├── tracker.js                      # Subjects, Lecture Tracker, Readings & Daily Log
├── scheduler.js                    # Baseline & Live schedule recalculation engine
├── excel-handler.js                # SheetJS Excel import/export & initial dataset
├── storage.js                      # IndexedDB persistence
├── charts.js                       # Chart.js visualizations & consistency heatmap
├── config.js                       # Subject metadata, track config & date utilities
├── CFA_L1_Study_Tracker_2Dec.xlsx  # Original Excel workbook
├── README.md
├── .gitignore
└── LICENSE
```

## How to Open & Run

### Option 1: Open Directly
Simply double-click **`index.html`** to open it in any modern browser.
- Initial workbook data is embedded in `excel-handler.js` so it loads immediately even over `file://`.
- All changes auto-save to browser IndexedDB.
- Manual `.xlsx` import (via **Settings & Data**) and `.xlsx` export work directly.

### Option 2: Simple Local Server (Recommended for HTTP `fetch` & clean IndexedDB origin)
If you prefer serving over HTTP:
```bash
# Python 3
python -m http.server 8080
# or Node.js
npx serve .
```
Then open `http://localhost:8080`.

## Uploading to GitHub

```bash
cd CFA-Level-1-Study-Command-Centre
git init
git add .
git commit -m "Initial commit: CFA Level I Study Command Centre"
git branch -M main
git remote add origin https://github.com/<your-username>/CFA-Level-1-Study-Command-Centre.git
git push -u origin main
```

> **Privacy note for public repos**: Uncomment `CFA_L1_Study_Tracker_2Dec.xlsx` in `.gitignore` if you do not want to publish your personal workbook.
