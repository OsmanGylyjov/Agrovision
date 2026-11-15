
import math

from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from pyproj import Geod

from models import db, Field

fields_bp = Blueprint(
    "fields",
    __name__,
    url_prefix="/api/fields"
)

geod = Geod(ellps="WGS84")


def validate_boundary(boundary):
    if not isinstance(boundary, dict):
        raise ValueError("Invalid field boundary.")

    if boundary.get("type") != "Polygon":
        raise ValueError("Boundary must be a GeoJSON Polygon.")

    coordinates = boundary.get("coordinates")

    if not isinstance(coordinates, list) or len(coordinates) != 1:
        raise ValueError("A single polygon ring is required.")

    ring = coordinates[0]

    if not isinstance(ring, list) or not 4 <= len(ring) <= 1001:
        raise ValueError("Invalid number of boundary points.")

    points = []

    for point in ring:
        if not isinstance(point, list) or len(point) != 2:
            raise ValueError("Invalid coordinate.")

        lon, lat = point

        if (
            isinstance(lon, bool)
            or isinstance(lat, bool)
            or not isinstance(lon, (int, float))
            or not isinstance(lat, (int, float))
            or not math.isfinite(lon)
            or not math.isfinite(lat)
            or not -180 <= lon <= 180
            or not -90 <= lat <= 90
        ):
            raise ValueError("Coordinate outside valid range.")

        points.append((lon, lat))

    if points[0] != points[-1]:
        raise ValueError("Polygon must be closed.")

    if len(set(points[:-1])) < 3:
        raise ValueError("At least three unique vertices are required.")

    lons = [point[0] for point in points]
    lats = [point[1] for point in points]

    area_m2, perimeter_m = geod.polygon_area_perimeter(
        lons, lats
    )

    area_ha = abs(area_m2) / 10000

    if not math.isfinite(area_ha) or area_ha <= 0:
        raise ValueError("Polygon has invalid area.")

    # Approximate representative location
    latitude = sum(lats[:-1]) / (len(lats) - 1)
    longitude = sum(lons[:-1]) / (len(lons) - 1)

    return latitude, longitude, area_ha


def field_to_dict(field):
    return {
        "id": field.id,
        "name": field.name,
        "latitude": field.latitude,
        "longitude": field.longitude,
        "area_ha": field.area_ha,
        "boundary": field.boundary
    }


@fields_bp.route("", methods=["GET"])
@login_required
def list_fields():
    fields = Field.query.filter_by(
        user_id=current_user.id
    ).order_by(Field.id.desc()).all()

    return jsonify([field_to_dict(f) for f in fields])


@fields_bp.route("", methods=["POST"])
@login_required
def create_field():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "JSON object required."}), 400

    name = data.get("name")
    boundary = data.get("boundary")

    if not isinstance(name, str) or not 1 <= len(name.strip()) <= 120:
        return jsonify({"error": "Enter a valid field name."}), 400

    try:
        latitude, longitude, area_ha = validate_boundary(boundary)
    except ValueError as error:
        return jsonify({"error": str(error)}), 400

    field = Field(
        user_id=current_user.id,
        name=name.strip(),
        latitude=latitude,
        longitude=longitude,
        area_ha=area_ha,
        boundary=boundary
    )

    db.session.add(field)
    db.session.commit()

    return jsonify(field_to_dict(field)), 201


@fields_bp.route("/<int:field_id>", methods=["GET"])
@login_required
def get_field(field_id):
    field = Field.query.filter_by(
        id=field_id,
        user_id=current_user.id
    ).first_or_404()

    return jsonify(field_to_dict(field))
