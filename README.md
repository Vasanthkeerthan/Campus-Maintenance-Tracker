[![Live Demo](https://img.shields.io/badge/Live_Demo-Open_dashboard-047857?style=for-the-badge)](https://campus-maintenance-tracker-production.up.railway.app/)

<h1 align="center">Campus Maintenance Tracker</h1>

<p align="center">Report campus repairs, track each request and see how much work remains.</p>
<p align="center">Developed by <strong>CH. Vasanth Keerthan</strong></p>

[View Live Application](https://campus-maintenance-tracker-production.up.railway.app/) · [GitHub Repository](https://github.com/Vasanthkeerthan/Campus-Maintenance-Tracker) · [View API Response](https://campus-maintenance-tracker-production.up.railway.app/requests) · [API Documentation](docs/API.md) · [System Architecture](#system-architecture) · [Installation Guide](#installation-guide) · [Automated Testing](#automated-testing)

![Python](https://img.shields.io/badge/Python-255387?style=flat-square) ![Flask](https://img.shields.io/badge/Flask-41388d?style=flat-square) ![MySQL](https://img.shields.io/badge/MySQL-096757?style=flat-square) ![HTML5](https://img.shields.io/badge/HTML5-255387?style=flat-square) ![CSS3](https://img.shields.io/badge/CSS3-41388d?style=flat-square) ![JavaScript](https://img.shields.io/badge/JavaScript-096757?style=flat-square) ![Chart.js](https://img.shields.io/badge/Chart.js-255387?style=flat-square) ![REST API](https://img.shields.io/badge/REST_API-41388d?style=flat-square) ![Git](https://img.shields.io/badge/Git-096757?style=flat-square) ![GitHub](https://img.shields.io/badge/GitHub-255387?style=flat-square) ![Railway](https://img.shields.io/badge/Railway-41388d?style=flat-square) ![Automated Testing](https://img.shields.io/badge/Automated_Testing-096757?style=flat-square)
[![API tests](https://github.com/Vasanthkeerthan/Campus-Maintenance-Tracker/actions/workflows/tests.yml/badge.svg)](https://github.com/Vasanthkeerthan/Campus-Maintenance-Tracker/actions/workflows/tests.yml)

The hosted demo opens in a browser without installation or database credentials. **Use it for read-only exploration.** Requests are shared and the application has no sign-in or role checks.

## Table of contents

- [Overview](#project-overview) · [Problem](#problem-statement) · [Solution](#proposed-solution) · [Objectives](#project-objectives)
- [Features](#key-features) · [One-minute demo](#quick-demonstration-guide) · [Analytics](#dashboard-analytics)
- [Stack](#technology-stack) · [Architecture](#system-architecture) · [Design decisions](#design-decisions) · [Structure](#project-structure)
- [Setup](#installation-guide) · [Testing](#automated-testing) · [API and database](docs/API.md)
- [Error handling](#error-handling) · [Security](#security-considerations) · [Limitations](#current-limitations)
- [Future enhancements](#future-enhancements) · [Learning outcomes](#learning-outcomes) · [Author](#author)

## Project overview

Students and staff can report an issue by recording its location and a description. Facilities teams can use the same dashboard to find the request, update its status and review outstanding work. A request ID gives everyone a common reference when following up.

### Problem statement

When reports are spread across messages, calls and paper logs, it is difficult to find an earlier complaint or tell which repairs still need attention. Counting completed work requires reconciling several sources.

### Proposed solution

One dashboard reads a shared list through Flask REST endpoints. JavaScript turns the returned records into searchable rows and summary metrics. Flask validates new requests and status changes, then commits them to MySQL.

### Project objectives

- Record each accepted issue with a generated ID, location, description and initial status.
- Retrieve all requests or select one of three statuses.
- Show the resolved share of the full list and the number still pending.
- Export every matching record even when the table spans multiple pages.

## Key features

| Area | What you can do |
|---|---|
| Reporting | Submit a validated form with a description counter. The interface blocks repeated submissions while saving. |
| Tracking | Review formatted IDs such as `#REQ-007`, location, issue and status. Confirm or cancel a status change. |
| Discovery | Search by ID, location or description. Filter with a card, dropdown, chart segment or legend. Clear filters, refresh or page through ten rows at a time. |
| Dashboard | Review animated totals, a resolution bar, pending counts and a Chart.js doughnut with count and percentage tooltips. |
| Reporting data | Export filtered results as a dated UTF-8 CSV with quoted fields, escaped quotes and formula-prefix handling. |
| Interface | Switch between light and dark themes, see the IST clock and use responsive layouts, keyboard focus indicators and reduced-motion support. The browser remembers the theme when storage is available. |
| Persistence | Successful writes commit to MySQL. The Railway demo exposes the dashboard and API over HTTPS. |

## Quick demonstration guide

| Time | Action |
|---|---|
| 0–10 s | Open the [live dashboard](https://campus-maintenance-tracker-production.up.railway.app/) and review the request list. |
| 10–20 s | Copy a visible request ID into search. Clear it and try part of a location. |
| 20–35 s | Select Open or In Progress. Compare the matching rows with the global cards. |
| 35–45 s | Review the resolution bar and hover over a chart segment to read its share. |
| 45–60 s | Export the filtered CSV if you are permitted to retain the data. Clear filters to restore the list. |

For a write demonstration, use the [isolated local setup](#installation-guide). Create a sample for “Demo Lab” with “Fan needs inspection”. Record its generated ID, update only that row to In Progress and then Resolved. Refresh to verify persistence. There is no delete endpoint.

## Dashboard analytics

The dashboard uses the full list loaded by GET, including local changes confirmed by the server. Search, pagination and status filters affect only the list and export.

| Metric | Calculation | Illustrative example |
|---|---|---|
| Total requests | Number of records | 3 |
| Open requests | Count where status equals `open` | 1 |
| In progress | Count where status equals `in_progress` | 1 |
| Resolved | Count where status equals `resolved` | 1 |
| Pending | Total − resolved | 2 |
| Overall resolution rate | 100 × resolved ÷ total, rounded to one decimal | 33.3% |
| Status distribution | Each status count ÷ total × 100 | 33.3% each |

With zero records the rate is 0% and the chart is hidden. Resolving the in-progress example raises the rate to 66.7% and leaves one pending. Export includes ID, location, description and status across all matching pages. The filename uses the current date in India.

## Technology stack

| Layer | Technology | Purpose | Reason for selection |
|---|---|---|---|
| Interface | HTML5, CSS3, JavaScript | Responsive dashboard and forms | Native browser controls and layout without a build step |
| Visualization | Chart.js | Interactive status distribution | Built-in doughnut rendering and tooltips |
| Server | Python, Flask, Blueprints | HTML and REST routes | Small handlers organized by operation |
| Integration | Fetch API, HTTP, JSON | Read and update records | Same relative paths locally and online |
| Persistence | MySQL, mysql-connector-python | Store requests and execute SQL | Relational queries and explicit commits |
| Verification | unittest, Flask test client, Postman | Regression tests and manual API checks | Isolated route checks plus reusable HTTP examples |
| Source and CI | Git, GitHub, GitHub Actions | History, review and test workflow | Changes and their checks stay together |
| Hosting | Railway, Gunicorn dependency | Public deployment and WSGI server option | Hosted HTTPS endpoint and configurable runtime |

## System architecture

```mermaid
flowchart LR
    U[Campus user] --> B[Web browser]
    B --> UI[HTML and CSS dashboard]
    UI <--> JS[JavaScript and Chart.js]
    subgraph Cloud[Railway web service]
        F[Flask application]
        A[REST API Blueprints]
        C[Database connection layer]
        F --> A --> C
    end
    B -->|GET root| F
    JS <-->|HTTP and JSON| A
    C <--> M[("MySQL · campus_maintenance")]
    style UI fill:#e0e7ff,color:#172554
    style F fill:#ede9fe,color:#312e81
    style M fill:#ccfbf1,color:#134e4a
```

Flask serves the page and registers the three API Blueprints. Only backend code opens MySQL connections. The browser receives HTML and JSON.

[Explore eight detailed diagrams](docs/ARCHITECTURE.md) covering tiers, workflow, lifecycle, creation, updates, the [database ER diagram](docs/ARCHITECTURE.md#logical-er-model), deployment and data flow.

### Design decisions

Flask serves both the interface and REST API from the same origin. Separating GET, POST and PATCH into Blueprints keeps validation near each operation. MySQL provides persistent rows that can also be queried for reports. Fetch updates the dashboard without reloading the page. The status legend remains usable if Chart.js is unavailable. Railway provides a shareable demo URL while database settings remain on the server.

## Project structure

```text
Campus-Maintenance-Tracker/
├── .github/workflows/tests.yml
├── .gitignore
├── app.py
├── backend/
│   ├── __init__.py
│   ├── config.py
│   ├── get.py
│   ├── patch.py
│   └── post.py
├── docs/
│   ├── API.md
│   ├── ARCHITECTURE.md
│   └── TESTING.md
├── postman/Campus_Maintenance_Tracker.postman_collection.json
├── static/
│   ├── script.js
│   └── style.css
├── templates/index.html
├── tests/test_api.py
├── README.md
├── requirements.txt
└── schema.sql
```

## Installation guide

### 1. Prepare Windows

Install Git, Python with pip, VS Code and a local MySQL server. MySQL Workbench is convenient for running SQL. Postman is optional. For isolated tests you can skip MySQL setup.

```powershell
git clone https://github.com/Vasanthkeerthan/Campus-Maintenance-Tracker.git
Set-Location Campus-Maintenance-Tracker
code .
python -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

If activation is unavailable, replace subsequent `python` commands with `.\venv\Scripts\python.exe`.

### 2. Import the MySQL schema

Use a fresh, isolated MySQL instance for demonstrations. [schema.sql](schema.sql) creates and selects `campus_maintenance` and defines its only table, `maintenance_requests`. The script contains no sample records.

1. In MySQL Workbench, connect to your local instance with a setup account that can create databases and tables.
2. Choose **File > Open SQL Script**, select `schema.sql` from the project root and execute the whole script on that local instance.
3. Refresh the Schemas panel and expand **campus_maintenance > Tables > maintenance_requests**. Compare the four columns with the [data dictionary](docs/API.md#database-contract).
4. Give a dedicated application account SELECT, INSERT and UPDATE privileges on this table. Use that account in the next step.

Both creation statements use `IF NOT EXISTS`. An existing table keeps its current definition and data. Reimporting the script will not migrate an older schema.

### 3. Set process variables and start Flask

[backend/config.py](backend/config.py) reads the process environment directly. No dotenv loader is configured. Enter the local account and password when prompted. The following commands apply to the current PowerShell session.

```powershell
$env:MYSQLHOST = "127.0.0.1"
$env:MYSQLPORT = "3306"
$env:MYSQLDATABASE = "campus_maintenance"
$env:MYSQLUSER = Read-Host "Local MySQL user"
$env:MYSQLPASSWORD = [System.Net.NetworkCredential]::new("", (Read-Host "Local MySQL password" -AsSecureString)).Password
python app.py
```

Open [the local dashboard](http://127.0.0.1:5000/). Stop Flask with Ctrl+C. Clear the password with `Remove-Item Env:MYSQLPASSWORD` when finished.

| Setting | Behavior if omitted |
|---|---|
| MYSQLHOST | localhost |
| MYSQLPORT | 3306, must parse as an integer |
| MYSQLDATABASE | campus_maintenance |
| MYSQLUSER | root, use a dedicated account instead |
| MYSQLPASSWORD | Falls back to MYSQL_PASSWORD when missing or empty. If neither exists, database access fails. |

## Automated testing

```powershell
python -B -m unittest discover -s tests -v
```

[Local test results and Postman instructions](docs/TESTING.md) cover 18 isolated tests. Import the [collection](postman/Campus_Maintenance_Tracker.postman_collection.json) into Postman and keep the default local URL. Run write examples only against a disposable database.

The [workflow](.github/workflows/tests.yml) runs on pushes to main and pull requests once available and enabled on GitHub. It has no deployment step. Review [Actions usage and billing](https://docs.github.com/en/actions/concepts/billing-and-usage) first. Standard public runners are free for public repositories. Private usage beyond included allowances can cost money.

## Error handling

The API returns 400 for invalid inputs and 404 for an absent request on a valid status update. The dashboard displays server validation messages inline or in notifications. Failed updates leave the previous status selected. Unhandled server failures can return HTML, which the browser handles with a generic HTTP error. See [response examples](docs/API.md#errors).

## Security considerations

Database credentials belong in server environment variables. The repository ignores `.env`. SQL uses bound parameters for user values. The dashboard inserts request text through DOM text properties and prefixes potentially formula-like CSV values. Keep sensitive information out of public reports and handle downloads carefully.

## Current limitations

- Anyone able to reach the API can read, create and change requests. Use synthetic data for public demonstrations.
- Flask validates status values. Direct database writes can store other strings because the schema has no status check constraint.
- Each browser loads the full list. Changes made by other users require refresh. The API has no server-side pagination or concurrency checks.
- No timestamps or change history are stored by these routes. Resolution percentages describe current state only.
- Hosting availability and resources depend on Railway configuration. The repository does not specify quotas. Fonts, icons and the chart library use external CDNs.

## Future enhancements

Add student and administrator authentication, role-based permissions, technician assignment and priorities. Attachments and email notifications could improve follow-up. Recording timestamps, departments and status history would enable average resolution time, department reports and service-level monitoring.

## Learning outcomes

The project demonstrates how to connect browser events to Flask routes, bind SQL parameters, validate input at two layers and calculate consistent metrics from one list. The tests show how to isolate database access while exercising actual HTTP handlers.

## Author

**CH. Vasanth Keerthan** · [GitHub profile](https://github.com/Vasanthkeerthan)

[Open the live Campus Maintenance Tracker](https://campus-maintenance-tracker-production.up.railway.app/)
