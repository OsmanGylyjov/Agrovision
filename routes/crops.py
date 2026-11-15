
import os
import requests

from dotenv import load_dotenv
from flask import Blueprint, jsonify, request
from flask_login import login_required
from sqlalchemy import or_

from models import Crop

load_dotenv()

crops_bp = Blueprint("crops", __name__)

PERENUAL_URL = "https://www.perenual.com/api/v2/species-list"


@crops_bp.route("/api/crops", methods=["GET"])
@login_required
def get_crops():
    query = request.args.get("search", "").strip()

    # Search our local PostgreSQL database
    local_query = Crop.query

    if query:
        pattern = f"%{query}%"
        local_query = local_query.filter(
            or_(
                Crop.name.ilike(pattern),
                Crop.variety.ilike(pattern),
                Crop.scientific_name.ilike(pattern)
            )
        )

    local_crops = local_query.order_by(
        Crop.name.asc()
    ).limit(100).all()

    results = []

    for crop in local_crops:
        item = crop.to_dict()
        item["source"] = "PostgreSQL"
        results.append(item)

    # Search the external plant API
    api_key = os.getenv("PERENUAL_API_KEY")
    api_error = None

    if query and api_key:
        try:
            response = requests.get(
                PERENUAL_URL,
                params={
                    "key": api_key,
                    "q": query
                },
                timeout=15
            )

            response.raise_for_status()

            api_data = response.json()

            for plant in api_data.get("data", []):
                scientific = plant.get("scientific_name") or []
                if isinstance(scientific, str):
                    scientific = [scientific]

                common_name = plant.get("common_name") or ""

                # Avoid duplicate names from the local catalog
                existing_names = {
                    (item.get("name") or "").lower()
                    for item in results
                }

                if common_name.lower() in existing_names:
                    continue

                results.append({
                    "id": plant.get("id"),
                    "name": common_name or "Unknown",
                    "scientific_name": ", ".join(scientific),
                    "variety": None,
                    "category": "Plant",
                    "min_temp_c": None,
                    "max_temp_c": None,
                    "min_soil_ph": None,
                    "max_soil_ph": None,
                    "water_requirement": plant.get("watering"),
                    "soil_type": None,
                    "growing_season": None,
                    "days_to_harvest": None,
                    "description": None,
                    "source": "Perenual"
                })

        except (requests.RequestException, ValueError) as error:
            api_error = type(error).__name__

    return jsonify({
        "success": True,
        "count": len(results),
        "crops": results,
        "api_error": api_error
    })


@crops_bp.route("/api/crops/<int:crop_id>", methods=["GET"])
@login_required
def get_crop(crop_id):
    crop = Crop.query.get_or_404(crop_id)

    return jsonify({
        "success": True,
        "crop": crop.to_dict()
    })

@crops_bp.route("/api/perenual/<int:plant_id>", methods=["GET"])
@login_required
def get_perenual_details(plant_id):
    api_key = os.getenv("PERENUAL_API_KEY")

    if not api_key:
        return jsonify({
            "success": False,
            "error": "Perenual API key is not configured"
        }), 503

    try:
        response = requests.get(
            f"https://www.perenual.com/api/v2/species/details/{plant_id}",
            params={"key": api_key},
            timeout=20
        )

        response.raise_for_status()
        plant = response.json()

        return jsonify({
            "success": True,
            "plant": {
                "id": plant.get("id"),
                "name": plant.get("common_name"),
                "scientific_name": plant.get("scientific_name"),
                "watering": plant.get("watering"),
                "sunlight": plant.get("sunlight"),
                "soil": plant.get("soil"),
                "growth_rate": plant.get("growth_rate"),
                "hardiness": plant.get("hardiness"),
                "description": plant.get("description")
            }
        })

    except requests.RequestException:
        return jsonify({
            "success": False,
            "error": "Unable to retrieve plant details"
        }), 502
