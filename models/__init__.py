
from flask_sqlalchemy import SQLAlchemy
from flask_login import UserMixin
from werkzeug.security import generate_password_hash, check_password_hash

db = SQLAlchemy()


class User(UserMixin, db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(255), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)

    fields = db.relationship("Field", backref="owner", lazy=True)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)


class Field(db.Model):
    __tablename__ = "fields"

    id = db.Column(db.Integer, primary_key=True)

    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=False
    )

    name = db.Column(db.String(120), nullable=False)
    latitude = db.Column(db.Float, nullable=False)
    longitude = db.Column(db.Float, nullable=False)
    area_ha = db.Column(db.Float, nullable=False)
    boundary = db.Column(db.JSON, nullable=False)

class Crop(db.Model):
    __tablename__ = "crops"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False, index=True)
    scientific_name = db.Column(db.String(180))
    variety = db.Column(db.String(150))
    category = db.Column(db.String(100))

    min_temp_c = db.Column(db.Float)
    max_temp_c = db.Column(db.Float)

    min_soil_ph = db.Column(db.Float)
    max_soil_ph = db.Column(db.Float)

    water_requirement = db.Column(db.String(100))
    soil_type = db.Column(db.String(200))
    growing_season = db.Column(db.String(150))
    days_to_harvest = db.Column(db.Integer)

    description = db.Column(db.Text)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "scientific_name": self.scientific_name,
            "variety": self.variety,
            "category": self.category,
            "min_temp_c": self.min_temp_c,
            "max_temp_c": self.max_temp_c,
            "min_soil_ph": self.min_soil_ph,
            "max_soil_ph": self.max_soil_ph,
            "water_requirement": self.water_requirement,
            "soil_type": self.soil_type,
            "growing_season": self.growing_season,
            "days_to_harvest": self.days_to_harvest,
            "description": self.description,
        }

class SoilMeasurement(db.Model):
    __tablename__ = "soil_measurements"

    id = db.Column(db.Integer, primary_key=True)

    field_id = db.Column(
        db.Integer,
        db.ForeignKey("fields.id"),
        nullable=False,
        index=True
    )

    soil_ph = db.Column(db.Float)
    soil_moisture = db.Column(db.Float)
    soil_temperature = db.Column(db.Float)
    soil_texture = db.Column(db.String(50))

    measurement_date = db.Column(db.Date, nullable=False)
    source = db.Column(db.String(30), nullable=False)

    field = db.relationship(
        "Field",
        backref=db.backref("soil_measurements", lazy=True)
    )

    def to_dict(self):
        return {
            "id": self.id,
            "field_id": self.field_id,
            "soil_ph": self.soil_ph,
            "soil_moisture": self.soil_moisture,
            "soil_temperature": self.soil_temperature,
            "soil_texture": self.soil_texture,
            "measurement_date": self.measurement_date.isoformat(),
            "source": self.source
        }
