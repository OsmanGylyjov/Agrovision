
from datetime import datetime
from flask import Blueprint, jsonify, request
from flask_login import login_required, current_user
import requests

from models import db, Field

landsat_bp = Blueprint("landsat", __name__)

USGS_STAC_URL = "https://landsatlook.usgs.gov/stac-server/search"


@landsat_bp.route("/api/landsat/field/<int:field_id>", methods=["GET"])
@login_required
def search_landsat(field_id):
    field = db.session.get(Field, field_id)

    if field is None or field.user_id != current_user.id:
        return jsonify({"error": "Field not found"}), 404

    # Initially search near the saved field center.
    # Exact polygon-based searching will be added next.
    if field.latitude is None or field.longitude is None:
        return jsonify({"error": "Field coordinates are missing"}), 400

    try:
        lat = float(field.latitude)
        lon = float(field.longitude)

        if not (-90 <= lat <= 90 and -180 <= lon <= 180):
            return jsonify({"error": "Invalid field coordinates"}), 400

        year = int(request.args.get("year", 2025))
        if year < 1984 or year > datetime.now().year:
            return jsonify({"error": "Invalid year"}), 400

        payload = {
            "collections": ["landsat-c2l2-sr"],
            "bbox": [
                lon - 0.002,
                lat - 0.002,
                lon + 0.002,
                lat + 0.002
            ],
            "datetime": f"{year}-01-01T00:00:00Z/{year}-12-31T23:59:59Z",
            "limit": 30
        }

        response = requests.post(
            USGS_STAC_URL,
            json=payload,
            timeout=45
        )
        response.raise_for_status()

        data = response.json()
        scenes = []
            
        for item in data.get("features", []):
            properties = item.get("properties", {})
            assets = item.get("assets", {})

            # Get preview URLs from USGS STAC assets
            thumbnail = assets.get("thumbnail") or {}
            browse = assets.get("reduced_resolution_browse") or {}

            scenes.append({
                "id": item.get("id"),
                "date": properties.get("datetime"),
                "cloud_cover": properties.get("eo:cloud_cover"),
                "platform": properties.get("platform"),
                "available_assets": list(assets.keys()),
                "thumbnail_url": thumbnail.get("href"),
                "browse_url": browse.get("href")
            })


        return jsonify({
            "field_id": field.id,
            "field_name": field.name,
            "year": year,
            "source": "USGS LandsatLook STAC",
            "scenes": scenes,
            "count": len(scenes),
            "has_more": any(
                link.get("rel") == "next"
                for link in data.get("links", [])
            )
        })

    except ValueError:
        return jsonify({"error": "Invalid coordinates or year"}), 400

    except requests.RequestException as error:
        return jsonify({
            "error": "USGS Landsat service request failed.",
            "details": str(error)
        }), 502
