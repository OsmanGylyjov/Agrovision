
import os
import requests
from dotenv import load_dotenv

load_dotenv()

api_key = os.getenv("PERENUAL_API_KEY")

search = requests.get(
    "https://www.perenual.com/api/v2/species-list",
    params={"key": api_key, "q": "watermelon"},
    timeout=20
)

search.raise_for_status()

plants = search.json().get("data", [])

for plant in plants:
    name = (plant.get("common_name") or "").lower()

    if name == "watermelon":
        plant_id = plant["id"]

        print("Plant ID:", plant_id)

        details = requests.get(
            f"https://www.perenual.com/api/v2/species/details/{plant_id}",
            params={"key": api_key},
            timeout=20
        )

        print("Details HTTP status:", details.status_code)

        if details.ok:
            data = details.json()

            for field in [
                "common_name",
                "scientific_name",
                "watering",
                "sunlight",
                "soil",
                "growth_rate",
                "hardiness",
                "description"
            ]:
                print(field, ":", data.get(field))
        else:
            print("Details unavailable:", details.status_code)

        break
else:
    print("Exact watermelon match not found.")
