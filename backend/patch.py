from flask import Blueprint, request, jsonify
from backend.config import get_connection

patch_api = Blueprint("patch_api", __name__)

@patch_api.route("/requests/<int:request_id>/status", methods=["PATCH"])
def update_status(request_id):
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "Invalid JSON"}), 400

    status = data.get("status")

    if status not in ["open", "in_progress", "resolved"]:
        return jsonify({"error": "Invalid status"}), 400

    db = get_connection()
    cursor = db.cursor(dictionary=True)

    try:
        cursor.execute(
            "SELECT * FROM maintenance_requests WHERE request_id = %s",
            (request_id,)
        )

        record = cursor.fetchone()

        if not record:
            return jsonify({"error": "Request not found"}), 404

        cursor.execute(
            "UPDATE maintenance_requests SET status = %s WHERE request_id = %s",
            (status, request_id)
        )

        db.commit()
        record["status"] = status

        return jsonify(record), 200

    finally:
        cursor.close()
        db.close()