# API and database reference

[Project guide](../README.md) · [Postman collection](../postman/Campus_Maintenance_Tracker.postman_collection.json)

Use `http://127.0.0.1:5000` as the local base URL. Append the paths below. No authentication header is required. Reads have no request body. Use `Accept: application/json` for data and `Content-Type: application/json` for writes. Examples use illustrative records and a disposable local database.

| Method | Path | Purpose and inputs | Success | Errors |
|---|---|---|---|---|
| GET | / | Render dashboard, no parameters | 200 HTML | 500 |
| GET | /requests | List all rows | 200 JSON array | 500 |
| GET | /requests?status=open | Match one exact status | 200 JSON array | 400, 500 |
| POST | /requests | Create from location and description | 201 JSON object | 400, 500 |
| PATCH | /requests/{id}/status | Set status for integer ID | 200 JSON object | 400, 404, 500 |

## Read the dashboard and requests

In Postman, select GET and enter the base URL followed by each path. The root returns the HTML template, including links to Flask's static CSS and JavaScript. Use the Params tab to add a single `status` field for filtered reads. Omit it to retrieve every row. Valid values are `open`, `in_progress` and `resolved`.

```powershell
curl.exe -H "Accept: text/html" http://127.0.0.1:5000/
curl.exe http://127.0.0.1:5000/requests
curl.exe "http://127.0.0.1:5000/requests?status=open"
curl.exe "http://127.0.0.1:5000/requests?status=in_progress"
curl.exe "http://127.0.0.1:5000/requests?status=resolved"
```

Example 200 for the full list or an open filter when only this row exists.

```json
[{"request_id":7,"location":"Lab A","description":"Loose socket","status":"open"}]
```

No matches return `[]`. Both routes select all columns. SQL does not guarantee ordering here. The dashboard sorts by descending ID.

## Create a request

In Postman, choose POST, use `/requests` and select Body → raw → JSON. The same JSON can be piped to curl in PowerShell.

```powershell
'{"location":"Lab A","description":"Loose socket"}' | curl.exe -H "Content-Type: application/json" --data-binary "@-" http://127.0.0.1:5000/requests
```

Example 201 response

```json
{"request_id":7,"location":"Lab A","description":"Loose socket","status":"open"}
```

Both fields must be strings containing non-whitespace text. The API measures original lengths and stores original strings. The dashboard trims first. Extra fields are ignored. The insert supplies only location and description. The response uses the cursor's last inserted ID and reports open without reading the row back.

## Update a status

Choose PATCH in Postman and substitute the ID returned by your local POST in `/requests/{id}/status`. Use raw JSON again. Replace 7 below with your own sample ID.

```powershell
'{"status":"resolved"}' | curl.exe -X PATCH -H "Content-Type: application/json" --data-binary "@-" http://127.0.0.1:5000/requests/7/status
```

Example 200 response

```json
{"request_id":7,"location":"Lab A","description":"Loose socket","status":"resolved"}
```

Any of the three values is accepted from any current state. The route reads the row, updates its status, commits and returns the selected dictionary with the new status.

## Errors

| Case | HTTP | Response |
|---|---|---|
| Missing, malformed, non-object or non-JSON body on either write | 400 | `{"error":"Invalid JSON"}` |
| Missing, blank or non-string location | 400 | `{"error":"Location is required"}` |
| Missing, blank or non-string description | 400 | `{"error":"Description is required"}` |
| Location over 100 or description over 255 characters | 400 | `{"error":"Input is too long"}` |
| Invalid or empty filter, invalid or missing PATCH status | 400 | `{"error":"Invalid status"}` |
| Valid PATCH for absent integer ID | 404 | `{"error":"Request not found"}` |
| Unmatched path, unsupported method or unhandled database error | 404, 405 or 500 | Default Flask HTML in normal production mode |

## Database contract

[schema.sql](../schema.sql) defines the intended MySQL database `campus_maintenance` and its single table `maintenance_requests`. See the [ER diagram](ARCHITECTURE.md#logical-er-model) and [local installation guide](../README.md#installation-guide).

| Column | MySQL definition | Purpose |
|---|---|---|
| `request_id` | `INT PRIMARY KEY AUTO_INCREMENT` | Unique, non-null integer assigned by MySQL. Flask reads the generated ID from the insert cursor. |
| `location` | `VARCHAR(100) NOT NULL` | Campus location, up to 100 characters. |
| `description` | `VARCHAR(255) NOT NULL` | Issue details, up to 255 characters. |
| `status` | `VARCHAR(20) NOT NULL DEFAULT 'open'` | Current state. MySQL supplies `open` when the insert omits the column. |

### How the routes use the schema

- **POST** inserts only location and description. Flask rejects blank or whitespace-only fields in addition to the database's non-null constraints. MySQL generates the ID and supplies the initial status.
- **GET** reads all columns. For filtered reads, Flask validates the status before passing it to the query.
- **PATCH** looks up the primary key and updates the status in place. Only the current state is stored. The application commits successful writes so later requests can retrieve them.

The status column accepts text up to 20 characters. The three allowed API values (`open`, `in_progress`, `resolved`) are enforced by Flask. The schema declares neither an enum nor a check constraint. The dashboard and reporting queries assume all records follow that convention.

### Read-only reporting queries

```sql
SELECT * FROM maintenance_requests ORDER BY request_id DESC;
SELECT COUNT(*) AS total FROM maintenance_requests;
SELECT status, COUNT(*) AS requests FROM maintenance_requests GROUP BY status;
SELECT * FROM maintenance_requests WHERE status IN ('open','in_progress');
SELECT COALESCE(ROUND(100.0 * SUM(status = 'resolved') /
       NULLIF(COUNT(*), 0), 1), 0) AS resolution_percent
FROM maintenance_requests;
```

The last query returns zero for an empty table. These queries are examples for local inspection. Dashboard calculations run in JavaScript.
