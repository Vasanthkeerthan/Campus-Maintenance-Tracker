# System architecture

[High-level design](../README.md#system-architecture) · [API contract](API.md) · [Tests](TESTING.md)

## Three tiers

```mermaid
flowchart TB
    UI["Presentation · HTML, CSS, JavaScript and Chart.js"]
    APP["Application · Flask, Blueprints and validation"]
    DATA[("Data · campus_maintenance.maintenance_requests")]
    UI -->|HTTP and JSON| APP
    APP -->|Parameterized SQL| DATA
    DATA -->|Rows and insert IDs| APP
    APP -->|HTML or JSON| UI
    style UI fill:#e0e7ff,color:#172554
    style APP fill:#ede9fe,color:#312e81
    style DATA fill:#ccfbf1,color:#134e4a
```

The browser owns form interactions, local filtering, metrics and charts. Flask dispatches to separate read, create and update modules. MySQL stores records and commits changes. These are logical responsibilities within one web application and its database.

## Application workflow

```mermaid
flowchart TD
    A[Open dashboard] --> B[Fetch requests]
    B --> C[Render cards, chart and list]
    C --> D{Next action}
    D -->|Search or filter| E[Render matching rows]
    E --> D
    D -->|New request| F[Enter location and issue]
    F --> G{Valid input}
    G -->|No| F
    G -->|Yes| H[POST request]
    H -->|Created| C
    H -->|Error| F
    D -->|Change status| I{Confirm change}
    I -->|Cancel| D
    I -->|Confirm| J[PATCH status]
    J -->|Success| C
    J -->|Error| K[Keep previous selection]
    K --> D
    style C fill:#e0e7ff,color:#172554
    style K fill:#ffe4e6,color:#881337
```

A typical repair starts open, moves into progress and is marked resolved after completion. The browser updates its current list after successful writes. Refresh retrieves changes made elsewhere.

## Request lifecycle

```mermaid
stateDiagram-v2
    state "Open" as O
    state "In Progress" as P
    state "Resolved" as R
    [*] --> O
    O --> P
    P --> R
    O --> R
    R --> O
    R --> P
    P --> O
    O --> O
    P --> P
    R --> R
```

Open → In Progress → Resolved is the typical path. The API checks only the target value. Reopening, skipping a stage and sending the same value are all permitted. The UI ignores unchanged selections.

## Creation sequence

```mermaid
sequenceDiagram
    actor U as User
    participant B as Browser
    participant F as Flask POST
    participant V as Route validation
    participant M as MySQL
    U->>B: Enter details and submit
    B->>B: Trim and check fields
    B->>F: POST /requests
    F->>V: Check object, strings and lengths
    alt Invalid payload
        V-->>F: Validation message
        F-->>B: 400 JSON error
        B-->>U: Keep form open
    else Accepted
        V-->>F: Valid fields
        F->>M: INSERT location and description, commit
        M-->>F: Generated ID
        F-->>B: 201 JSON with open status
        B->>B: Prepend row, reset filters and recompute totals
        B-->>U: Close form and show confirmation
    end
```

Validation is inline in the Blueprint. Invalid browser fields stop before sending. The server also checks callers that bypass the form.

## Status update sequence

```mermaid
sequenceDiagram
    actor U as User
    participant B as Browser
    participant F as Flask PATCH
    participant M as MySQL
    U->>B: Select and confirm status
    B->>F: PATCH /requests/{id}/status
    F->>F: Check JSON and allowed status
    alt Invalid
        F-->>B: 400 JSON error
    else Valid
        F->>M: SELECT by ID
        M-->>F: Row or no match
        alt Missing
            F-->>B: 404 JSON error
        else Found
            F->>M: UPDATE status and commit
            M-->>F: Commit completes
            F-->>B: 200 updated record
            B->>B: Recompute metrics and filtered rows
        end
    end
    B-->>U: Display result
```

Cancellation sends no request. The dropdown returns to its previous value while the user decides. Only a successful response changes local status.

## Logical ER model

```mermaid
erDiagram
    maintenance_requests {
        INT request_id PK "AUTO_INCREMENT"
        VARCHAR(100) location "NOT NULL"
        VARCHAR(255) description "NOT NULL"
        VARCHAR(20) status "NOT NULL DEFAULT 'open'"
    }
```

[Schema source](../schema.sql) · [Data dictionary](API.md#database-contract)

The `campus_maintenance` database contains one table and no foreign-key relationships. Each row represents one request. MySQL assigns its primary key and defaults its status to `open`. Flask validates the three status names shown in the lifecycle diagram. The database stores the current value as text without recording earlier transitions.

## Cloud deployment

```mermaid
flowchart LR
    D[Developer] --> G[Git]
    G --> H[GitHub repository]
    H -. Source integration if configured .-> R[Railway deployment]
    R --> F[Flask web service]
    V[Environment variables] --> F
    F -->|MySQL connector| M[(MySQL service)]
    U[End user] --> P[Public HTTPS domain]
    P --> F
    style F fill:#ede9fe,color:#312e81
    style M fill:#ccfbf1,color:#134e4a
    style P fill:#e0e7ff,color:#172554
```

The supplied Railway domain is the public entry point. A connected GitHub source can supply builds to Railway. The checkout includes Gunicorn and exposes the Flask object as `app:app`. No tracked deployment manifest confirms the start command, trigger branch, database host or private network settings. Environment values are read by the web service when it connects. The test workflow has no deployment step.

## Data flow

```mermaid
flowchart LR
    A[Form or refresh] -->|Fetch HTTP| B[Flask route]
    B -->|Validated parameters| C[Connector cursor]
    C -->|SQL| D[(maintenance_requests)]
    D -->|Result| C
    C -->|Rows or generated ID| B
    B -->|JSON| E[Browser request list]
    E --> F[Global metrics]
    E --> G[Search and status filter]
    G --> H[Page of ten]
    G --> I[CSV of all matches]
    style E fill:#e0e7ff,color:#172554
    style D fill:#ccfbf1,color:#134e4a
```

The dashboard requests the full list once per load or refresh. Client-side filters feed both the table and CSV export. The API also supports independent status queries for other clients.
