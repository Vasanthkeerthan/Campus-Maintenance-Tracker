from flask import Blueprint, request, jsonify
from backend.config import get_connection

post_api = Blueprint("post_api", __name__)

@post_api.route("/requests", methods=["POST"])
def create_request():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "Invalid JSON"}), 400

    location = data.get("location")
    description = data.get("description")

    if not isinstance(location, str) or not location.strip():
        return jsonify({"error": "Location is required"}), 400

    if not isinstance(description, str) or not description.strip():
        return jsonify({"error": "Description is required"}), 400

    if len(location) > 100 or len(description) > 255:
        return jsonify({"error": "Input is too long"}), 400

    db = get_connection()
    cursor = db.cursor()

    try:
        query = """
        INSERT INTO maintenance_requests (location, description)
        VALUES (%s, %s)
        """

        cursor.execute(query, (location, description))
        db.commit()

        return jsonify({
            "request_id": cursor.lastrowid,
            "location": location,
            "description": description,
            "status": "open"
        }), 201

    finally:
        cursor.close()
        db.close()