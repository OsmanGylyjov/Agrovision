
import os
from flask_login import login_required
from flask import Flask, render_template, jsonify
from flask_login import LoginManager
from dotenv import load_dotenv
from routes.ground import ground_bp
from models import db, User, Field, Crop, SoilMeasurement


load_dotenv()

app = Flask(__name__)

app.config["SECRET_KEY"] = os.environ["SECRET_KEY"]
app.config["SQLALCHEMY_DATABASE_URI"] = os.environ["DATABASE_URL"]
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

db.init_app(app)
from routes.auth import auth_bp
app.register_blueprint(auth_bp)

from routes.fields import fields_bp
app.register_blueprint(fields_bp)
from routes.climate import climate_bp

app.register_blueprint(climate_bp)

from routes.landsat import landsat_bp
app.register_blueprint(landsat_bp)

from routes.crops import crops_bp
app.register_blueprint(crops_bp)

app.register_blueprint(ground_bp)

login_manager = LoginManager()
login_manager.login_view = "login_page"
login_manager.init_app(app)


@login_manager.user_loader
def load_user(user_id):
    return db.session.get(User, int(user_id))


@app.route("/login")
def login_page():
    return render_template("login.html")


@app.route("/register")
def register_page():
    return render_template("register.html")


from flask import redirect, url_for

@app.route("/")
def home():
    return redirect(url_for("login_page"))


@app.route("/dashboard")
@login_required
def dashboard():
    return render_template("index.html")


@app.route("/api/health")
def health():
    return jsonify({
        "status": "ok",
        "database": "configured"
    })


if __name__ == "__main__":
    with app.app_context():
        db.create_all()
        print("Database tables initialized successfully!")

    app.run(debug=True)
