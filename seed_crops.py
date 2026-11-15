
from app import app
from models import db, Crop

sample_crops = [
    {
        "name": "Apple",
        "scientific_name": "Malus domestica",
        "variety": "Generic",
        "category": "Fruit",
        "description": "Demonstration crop record. Growing requirements not yet verified."
    },
    {
        "name": "Wheat",
        "scientific_name": "Triticum aestivum",
        "variety": "Generic",
        "category": "Cereal",
        "description": "Demonstration crop record. Growing requirements not yet verified."
    },
    {
        "name": "Tomato",
        "scientific_name": "Solanum lycopersicum",
        "variety": "Generic",
        "category": "Vegetable",
        "description": "Demonstration crop record. Growing requirements not yet verified."
    }
]

with app.app_context():
    for data in sample_crops:
        existing = Crop.query.filter_by(
            name=data["name"],
            variety=data["variety"]
        ).first()

        if existing is None:
            db.session.add(Crop(**data))
            print("Added:", data["name"])
        else:
            print("Already exists:", data["name"])

    db.session.commit()
    print("Crop database ready!")
