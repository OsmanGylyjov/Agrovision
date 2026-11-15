
from datetime import date, timedelta
from calendar import monthrange
from flask import Blueprint, jsonify, request
from flask_login import login_required, current_user
from models import Field
import requests

climate_bp = Blueprint(
    "climate",
    __name__,
    url_prefix="/api/climate"
)

NASA_URL = "https://power.larc.nasa.gov/api/temporal/daily/point"


def get_year_data(field, year):
    today = date.today()
    end_date = min(
        date(year, 12, 31),
        today - timedelta(days=2)
    )

    if end_date < date(year, 1, 1):
        raise ValueError("No observations available for this year.")

    params = {
        "parameters": "T2M,PRECTOTCORR",
        "community": "AG",
        "longitude": field.longitude,
        "latitude": field.latitude,
        "start": f"{year}0101",
        "end": end_date.strftime("%Y%m%d"),
        "format": "JSON"
    }

    response = requests.get(
        NASA_URL,
        params=params,
        timeout=60
    )
    response.raise_for_status()

    parameters = response.json()["properties"]["parameter"]
    temperatures = parameters["T2M"]
    precipitation = parameters["PRECTOTCORR"]

    monthly = []

    for month in range(1, 13):
        temperature_values = []
        rainfall_values = []

        days = monthrange(year, month)[1]

        for day in range(1, days + 1):
            key = f"{year}{month:02d}{day:02d}"

            temp = temperatures.get(key)
            rain = precipitation.get(key)

            if (
                isinstance(temp, (int, float))
                and temp > -900
            ):
                temperature_values.append(temp)

            if (
                isinstance(rain, (int, float))
                and rain >= 0
            ):
                rainfall_values.append(rain)

        monthly.append({
            "month": month,
            "temperature_c": (
                round(
                    sum(temperature_values) /
                    len(temperature_values), 2
                )
                if temperature_values else None
            ),
            "precipitation_mm": (
                round(sum(rainfall_values), 2)
                if rainfall_values else None
            ),
            "temperature_days": len(temperature_values),
            "precipitation_days": len(rainfall_values)
        })

    total_temp_days = sum(
        m["temperature_days"] for m in monthly
    )

    weighted_temp_sum = sum(
        m["temperature_c"] * m["temperature_days"]
        for m in monthly
        if m["temperature_c"] is not None
    )

    annual_temperature = (
        round(weighted_temp_sum / total_temp_days, 2)
        if total_temp_days else None
    )

    annual_precipitation = round(
        sum(
            m["precipitation_mm"]
            for m in monthly
            if m["precipitation_mm"] is not None
        ),
        2
    )

    precipitation_days = sum(
        m["precipitation_days"] for m in monthly
    )

    expected_days = (
        end_date - date(year, 1, 1)
    ).days + 1

    return {
        "year": year,
        "end_date": end_date.isoformat(),
        "complete": (
            end_date == date(year, 12, 31)
            and total_temp_days == expected_days
            and precipitation_days == expected_days
        ),
        "average_temperature_c": annual_temperature,
        "total_precipitation_mm": (
            annual_precipitation
            if precipitation_days else None
        ),
        "temperature_days": total_temp_days,
        "precipitation_days": precipitation_days,
        "monthly": monthly
    }


@climate_bp.route(
    "/field/<int:field_id>/history",
    methods=["GET"]
)
@login_required
def field_history(field_id):
    field = Field.query.filter_by(
        id=field_id,
        user_id=current_user.id
    ).first_or_404()

    try:
        year = int(request.args.get("year", date.today().year))
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid year."}), 400

    if year < 2006 or year > min(2026, date.today().year):
        return jsonify({
            "error": "Choose a year between 2006 and 2026."
        }), 400

    try:
        selected = get_year_data(field, year)

        baseline = (
            selected
            if year == 2006
            else get_year_data(field, 2006)
        )

        return jsonify({
            "field_id": field.id,
            "field_name": field.name,
            "source": "NASA POWER",
            "selected": selected,
            "baseline": baseline
        })

    except (
        requests.RequestException,
        KeyError,
        ValueError,
        TypeError
    ):
        return jsonify({
            "error": "Unable to retrieve historical climate data."
        }), 502
