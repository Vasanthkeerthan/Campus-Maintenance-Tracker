"""Exercise real Flask routes with a fresh connector mock per test."""
import unittest
from unittest.mock import patch

from app import app


class ApiTests(unittest.TestCase):
    def setUp(self):
        # config.get_connection opens connections only during a request.
        connector = patch("mysql.connector.connect")
        self.connect = connector.start()
        self.addCleanup(connector.stop)
        self.db = self.connect.return_value
        self.cursor = self.db.cursor.return_value
        settings = patch.dict("os.environ", {
            "MYSQLPASSWORD": "test-only", "MYSQLPORT": "3306"
        })
        settings.start()
        self.addCleanup(settings.stop)
        config = patch.dict(app.config, TESTING=True)
        config.start()
        self.addCleanup(config.stop)
        self.client = app.test_client()
        self.fields = {"location": "Lab A", "description": "Loose socket"}
        self.row = dict(self.fields, request_id=7, status="open")
        self.path = "/requests/7/status"

    def check_json(self, response, code, expected):
        self.assertEqual(response.status_code, code)
        self.assertTrue(response.is_json)
        self.assertEqual(response.get_json(), expected)

    def check_closed(self):
        self.cursor.close.assert_called_once_with()
        self.db.close.assert_called_once_with()

    def test_home(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"Campus Maintenance Tracker", response.data)
        self.connect.assert_not_called()

    def test_assets(self):
        for path, mime in [("style.css", "css"), ("script.js", "javascript")]:
            with self.client.get("/static/" + path) as response:
                self.assertEqual(response.status_code, 200)
                self.assertIn(mime, response.mimetype)
                self.assertTrue(response.data)

    def test_list(self):
        rows = [self.row, dict(self.row, request_id=8, status="resolved")]
        self.cursor.fetchall.return_value = rows
        self.check_json(self.client.get("/requests"), 200, rows)
        self.db.cursor.assert_called_once_with(dictionary=True)
        self.cursor.execute.assert_called_once_with("SELECT * FROM maintenance_requests")
        self.db.commit.assert_not_called()
        self.check_closed()

    def test_empty(self):
        self.cursor.fetchall.return_value = []
        self.check_json(self.client.get("/requests"), 200, [])

    def test_filters(self):
        for status in ("open", "in_progress", "resolved"):
            with self.subTest(status=status):
                rows = [dict(self.row, status=status)]
                self.cursor.fetchall.return_value = rows
                self.check_json(self.client.get("/requests?status=" + status), 200, rows)
                self.cursor.execute.assert_called_with(
                    "SELECT * FROM maintenance_requests WHERE status = %s", (status,)
                )

    def test_create(self):
        self.cursor.lastrowid = 7
        self.check_json(self.client.post("/requests", json=self.fields), 201, self.row)
        sql, params = self.cursor.execute.call_args.args
        self.assertEqual(" ".join(sql.split()),
                         "INSERT INTO maintenance_requests (location, description) VALUES (%s, %s)")
        self.assertEqual(params, ("Lab A", "Loose socket"))
        self.db.commit.assert_called_once_with()
        self.check_closed()

    def test_special_characters(self):
        fields = dict(self.fields, description="Fan's switch, Ω\n\"broken\"")
        self.cursor.lastrowid = 8
        self.check_json(self.client.post("/requests", json=fields), 201,
                        dict(fields, request_id=8, status="open"))
        self.assertEqual(self.cursor.execute.call_args.args[1][1], fields["description"])

    def test_limits(self):
        fields = {"location": "a" * 100, "description": "b" * 255}
        self.cursor.lastrowid = 1
        self.check_json(self.client.post("/requests", json=fields), 201,
                        dict(fields, request_id=1, status="open"))

    def test_update(self):
        self.cursor.fetchone.return_value = self.row.copy()
        response = self.client.patch(self.path, json={"status": "resolved"})
        self.check_json(response, 200, dict(self.row, status="resolved"))
        read, write = self.cursor.execute.call_args_list
        self.assertEqual(read.args, ("SELECT * FROM maintenance_requests WHERE request_id = %s", (7,)))
        self.assertEqual(write.args, (
            "UPDATE maintenance_requests SET status = %s WHERE request_id = %s", ("resolved", 7)
        ))
        self.db.commit.assert_called_once_with()
        self.check_closed()

    def test_transitions(self):
        for old in ("open", "in_progress", "resolved"):
            for new in ("open", "in_progress", "resolved"):
                with self.subTest(old=old, new=new):
                    self.cursor.fetchone.return_value = dict(self.row, status=old)
                    response = self.client.patch(self.path, json={"status": new})
                    self.check_json(response, 200, dict(self.row, status=new))

    def test_not_found(self):
        self.cursor.fetchone.return_value = None
        response = self.client.patch(self.path, json={"status": "resolved"})
        self.check_json(response, 404, {"error": "Request not found"})
        self.assertEqual(self.cursor.execute.call_count, 1)
        self.db.commit.assert_not_called()
        self.check_closed()

    def test_invalid_fields(self):
        for key, message in [("location", "Location is required"),
                             ("description", "Description is required")]:
            for value in (None, "", "  \t", 4, [], {}, False):
                with self.subTest(key=key, value=value):
                    fields = dict(self.fields, **{key: value})
                    response = self.client.post("/requests", json=fields)
                    self.check_json(response, 400, {"error": message})
            fields = self.fields.copy()
            del fields[key]
            self.check_json(self.client.post("/requests", json=fields), 400, {"error": message})
        self.connect.assert_not_called()

    def test_too_long(self):
        for key, size in (("location", 101), ("description", 256)):
            fields = dict(self.fields, **{key: "x" * size})
            self.check_json(self.client.post("/requests", json=fields), 400,
                            {"error": "Input is too long"})
        self.connect.assert_not_called()

    def test_invalid_json(self):
        for method, path in (("POST", "/requests"), ("PATCH", self.path)):
            for body in (None, "{", "null", "[]", "123"):
                response = self.client.open(path, method=method, data=body,
                                            content_type="application/json")
                self.check_json(response, 400, {"error": "Invalid JSON"})
        self.connect.assert_not_called()

    def test_invalid_status(self):
        for payload in ({}, {"status": "closed"}, {"status": 1}, {"status": None}):
            self.check_json(self.client.patch(self.path, json=payload), 400,
                            {"error": "Invalid status"})
        for value in ("", "Open", "bad"):
            self.check_json(self.client.get("/requests?status=" + value), 400,
                            {"error": "Invalid status"})
        self.connect.assert_not_called()

    def test_method(self):
        self.assertEqual(self.client.delete("/requests").status_code, 405)
        self.connect.assert_not_called()

    def test_connection_failure(self):
        self.connect.side_effect = ConnectionError("simulated outage")
        # Exercise Flask's default production error response.
        app.config["PROPAGATE_EXCEPTIONS"] = False
        with self.assertLogs(app.logger, level="ERROR"):
            response = self.client.get("/requests")
        self.assertEqual(response.status_code, 500)
        self.assertEqual(response.mimetype, "text/html")
        self.assertNotIn(b"simulated outage", response.data)

    def test_query_failure(self):
        self.cursor.execute.side_effect = RuntimeError("simulated SQL failure")
        with self.assertRaisesRegex(RuntimeError, "simulated SQL failure"):
            self.client.post("/requests", json=self.fields)
        self.db.commit.assert_not_called()
        self.check_closed()
