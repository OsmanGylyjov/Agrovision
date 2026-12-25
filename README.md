AgriVision
TECHNICAL PROJECT DOCUMENTATION  |  Prototype overview  |  December 2026
Repository: https://github.com/OsmanGylyjov/AgroVision
1. Executive summary
AgriVision is a web-based agricultural planning prototype that brings field mapping, historical climate information, satellite-scene discovery, soil observations, and crop reference data into a single interface. Its objective is to provide a foundation for evidence-based field monitoring and future farm-management recommendations.
2. Problem and approach
Farmers may need to consult separate tools for field boundaries, climate conditions, satellite observations, and soil measurements. AgriVision connects these workflows through field-specific records. It is currently a prototype, not a validated agronomic decision-support system.
3. Technology and architecture
Layer	Implementation / responsibility
Frontend	HTML templates, CSS, JavaScript; Leaflet mapping and interactive forms.
Backend	Python and Flask; route modules for authentication, fields, climate, Landsat, crops and soil measurements.
Persistence	PostgreSQL with SQLAlchemy models for users, fields, crops and measurements.
External sources	NASA POWER climate API and USGS LandsatLook STAC satellite-scene search.
Data flow: browser → Flask API → PostgreSQL and/or external data service → JSON response → updated browser interface.
4. Functional modules
Module	Function	Status
My Field	Draw and save field boundaries and metadata.	Implemented
Field Change	Retrieve climate information; search Landsat scenes; display a separate satellite basemap.	Partial
Ground Check	Record and review manual soil measurements.	Implemented
Priorities	Water, soil and crop priorities interface.	UI concept
Rotations	Illustrative crop-rotation interface.	UI concept
Compare Futures	Illustrative strategy-comparison interface.	UI concept
Why This?	Planned explanation of recommendations.	UI concept
Crop & Seed Explorer	Search demonstration crop records.	Implemented
5. Key project files
•	app.py — application initialization and blueprint registration.
•	config.py — application configuration.
•	models/ — SQLAlchemy database models.
•	routes/ — HTTP endpoints grouped by domain.
•	templates/ — rendered HTML pages.
•	static/js/app.js — interactive browser behavior and API calls.
•	static/css/style.css — visual styling.
•	seed_crops.py — initial demonstration crop data.
•	requirements.txt — Python dependencies; .gitignore excludes local and sensitive files.
6. External datasets
NASA POWER: https://power.larc.nasa.gov/ — location- and time-based climate parameters. Exact parameters requested depend on the deployed climate route.
USGS LandsatLook STAC: https://landsatlook.usgs.gov/stac-browser — Landsat Collection 2 Level-2 surface-reflectance scene search and metadata (such as acquisition date, platform and scene cloud cover).
Limitation: the satellite basemap displayed in the prototype is not necessarily an image from the selected Landsat acquisition date; some USGS preview assets require authentication.
7. Setup and development
Clone the repository; create and activate a Python virtual environment; install packages from requirements.txt; configure PostgreSQL and required environment variables (including DATABASE_URL and Flask secrets); then run python app.py. Never commit .env or database credentials.
8. Roadmap and validation
Next steps: integrate rover measurements, implement and test crop/rotation/irrigation recommendation logic, validate satellite-derived field metrics, add data-quality checks, and improve dashboard UX. No verified production deployment, field-level agronomic accuracy, or automatic rover integration is claimed here.
9. Project reference
Source code: https://github.com/OsmanGylyjov/AgroVision
Scope note: This document is based on the development history and features previously demonstrated in the conversation; it is not a complete line-by-line audit of the latest repository revision.
