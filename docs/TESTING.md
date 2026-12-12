# Automated testing

[Project guide](../README.md) · [Test source](../tests/test_api.py) · [Workflow](../.github/workflows/tests.yml)

## Local execution

From the project root in PowerShell with Python installed, create the environment once if needed.

```powershell
python -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
.\venv\Scripts\python.exe -B -m unittest discover -s tests -v
```

With an activated environment the equivalent test command is `python -B -m unittest discover -s tests -v`. No server or database setup is required.

Flask registers routes on import and connects only inside request handlers. Each test patches the connector before sending requests through Flask's in-process client. Test settings and mocks are restored after each case. The suite exercises real route validation, template rendering, SQL calls, JSON serialization and cleanup. It cannot establish MySQL constraints, browser behavior or cloud availability.

## Local results

Windows, Python 3.14.8, 12 December 2026. **18 executed, 18 passed, 0 failed, 0 errors, 0 skipped.** Each row represents one unittest method. Parameter combinations within a method count once.

| Test ID | Scenario | Expected result | Actual result | Execution status |
|---|---|---|---|---|
| test_assets|Static files|200 with CSS and JavaScript MIME types|Both served with content| Pass |
| test_connection_failure|Connector unavailable|500 without internal details|HTML 500, exception logged| Pass |
| test_create|Valid POST|201 with generated ID and open state|ID 7, correct bound fields, commit and cleanup| Pass |
| test_empty|No results|200 empty array|200 []| Pass |
| test_filters|All three statuses|200 matching rows with bound status|All three SQL bindings and responses matched| Pass |
| test_home|Dashboard|200 with title, no connection|Title present, connector unused| Pass |
| test_invalid_fields|Missing, blank or non-string fields|400 field-specific errors|Both fields rejected before connecting| Pass |
| test_invalid_json|Missing, broken or non-object bodies|400 Invalid JSON|Both write routes rejected payloads| Pass |
| test_invalid_status|Bad filters or missing and invalid target|400 Invalid status|No database call| Pass |
| test_limits|100 and 255 characters|201 at both limits|Both complete values returned| Pass |
| test_list|Multiple rows|200 array, no commit|Both rows returned, resources closed| Pass |
| test_method|DELETE collection|405|405 before connection| Pass |
| test_not_found|Unknown ID|404 without update|One lookup, no commit, resources closed| Pass |
| test_query_failure|Insert raises|Exception propagates in testing, no commit|Exception observed, cursor and connection closed| Pass |
| test_special_characters|Quotes, Unicode and newline|201 unchanged text|Response and SQL parameter preserved| Pass |
| test_too_long|101 or 256 characters|400 Input is too long|Both rejected before connection| Pass |
| test_transitions|Every pair of states|200 including unchanged values|All nine combinations accepted| Pass |
| test_update|Existing request|200 with new status|SELECT and UPDATE parameters correct, committed and closed| Pass |

## Postman

1. Start the app against a fresh disposable local database with no row numbered 0. Confirm the local server does not point at shared infrastructure.
2. Import [the v2.1 collection](../postman/Campus_Maintenance_Tracker.postman_collection.json) in Postman. Keep the collection variable `baseUrl` at `http://127.0.0.1:5000`. Avoid environment overrides.
3. Run in order. Inspect the test results for response codes and JSON fields. Creation saves `createdId` for the following PATCH. Each full run persists one example. ID 0 is only an absent-ID example on this fresh database.
4. Write scripts use `pm.execution.skipRequest()` outside the default local URL. Use a client that supports it. Never point the collection at production. For read-only inspection select only GET requests.

These are manual integration checks. They are separate from the recorded unittest results.

## Continuous integration

The workflow targets pushes to main and pull requests on a standard Ubuntu runner with Python 3.12. It installs Flask and MySQL Connector, uses read-only repository access and limits execution to five minutes. Gunicorn is unnecessary for the test client. The workflow has not been run as part of this review.

Before enabling Actions, check repository visibility and account budgets. Standard GitHub-hosted runners are free for public repositories. Private repositories have plan-dependent allowances and excess usage can incur charges. See [GitHub billing and usage](https://docs.github.com/en/actions/concepts/billing-and-usage).
