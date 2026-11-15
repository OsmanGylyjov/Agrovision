
from datetime import date

from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user

from models import db, Field, SoilMeasurement

ground_bp = Blueprint("ground", __name__)


@ground_bp.route("/api/ground", methods=["POST"])
@login_required
def save_ground_measurement():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "JSON object required."}), 400

    try:
        field_id = int(data.get("field_id"))
    except (ValueError, TypeError):
        return jsonify({"error": "Select a valid field."}), 400

    field = Field.query.filter_by(
        id=field_id,
        user_id=current_user.id
    ).first()

    if field is None:
        return jsonify({"error": "Field not found."}), 404

    try:
        measurement_date = date.fromisoformat(
            data.get("measurement_date", "")
        )
    except (ValueError, TypeError):
        return jsonify({"error": "Invalid measurement date."}), 400

    def optional_number(key, minimum, maximum):
        value = data.get(key)

        if value is None or value == "":
            return None

        number = float(value)

        if not minimum <= number <= maximum:
            raise ValueError(f"{key} is outside the allowed range.")

        return number

    try:
        soil_ph = optional_number("soil_ph", 0, 14)
        soil_moisture = optional_number("soil_moisture", 0, 100)
        soil_temperature = optional_number(
            "soil_temperature", -50, 80
        )
    except (ValueError, TypeError) as error:
        return jsonify({"error": str(error)}), 400

    soil_texture = data.get("soil_texture") or None
    allowed_textures = {
        "sand", "loamy_sand", "sandy_loam", "loam",
        "silt_loam", "silt", "sandy_clay_loam",
        "clay_loam", "silty_clay_loam",
        "sandy_clay", "silty_clay", "clay"
    }

    if soil_texture not in allowed_textures and soil_texture is not None:
        return jsonify({"error": "Invalid soil texture."}), 400

    source = data.get("source", "manual")

    if source not in {"manual", "sensor", "laboratory"}:
        return jsonify({"error": "Invalid measurement source."}), 400

    if all(value is None for value in (
        soil_ph, soil_moisture, soil_temperature, soil_texture
    )):
        return jsonify({
            "error": "Enter at least one soil measurement."
        }), 400

    measurement = SoilMeasurement(
        field_id=field.id,
        soil_ph=soil_ph,
        soil_moisture=soil_moisture,
        soil_temperature=soil_temperature,
        soil_texture=soil_texture,
        measurement_date=measurement_date,
        source=source
    )

    db.session.add(measurement)
    db.session.commit()

    return jsonify({
        "success": True,
        "measurement": measurement.to_dict()
    }), 201


@ground_bp.route("/api/ground/<int:field_id>", methods=["GET"])
@login_required
def get_ground_measurements(field_id):
    field = Field.query.filter_by(
        id=field_id,
        user_id=current_user.id
    ).first_or_404()

    measurements = SoilMeasurement.query.filter_by(
        field_id=field.id
    ).order_by(
        SoilMeasurement.measurement_date.desc(),
        SoilMeasurement.id.desc()
    ).all()

    return jsonify({
        "success": True,
        "count": len(measurements),
        "measurements": [
            measurement.to_dict()
            for measurement in measurements
        ]
    })
