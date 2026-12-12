from flask import Blueprint, request, jsonify
from backend.config import get_connection

get_api = Blueprint("get_api", __name__)

@get_api.route("/requests", methods=["GET"])
def get_requests():
    status = request.args.get("status")

    if status is not None and status not in ["open", "in_progress", "resolved"]:
        return jsonify({"error": "Invalid status"}), 400

    db = get_connection()
    cursor = db.cursor(dictionary=True)

    try:
        if status:
            query = "SELECT * FROM maintenance_requests WHERE status = %s"
            cursor.execute(query, (status,))
        else:
            cursor.execute("SELECT * FROM maintenance_requests")

        records = cursor.fetchall()

        return jsonify(records), 200

    finally:
        cursor.close()
        db.close()