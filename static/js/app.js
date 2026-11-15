
const pages = {
    field: ["My Field", "Draw your field boundary.", 1],
    change: ["Your Field Is Changing", "Explore historical climate conditions.", 2],
    ground: ["Ground Check", "Collect field measurements.", 3],
    priorities: ["Farmer Priorities", "Choose what matters most.", 4],
    rotations: ["Rotation Explorer", "Explore crop rotations.", 5],
    compare: ["Compare Futures", "Compare scenarios.", 6],
    why: ["Why This Rotation?", "Understand recommendations.", 7],
crops: ["Crop & Seed Explorer", "Search crops, varieties and growing requirements.", 8]
};

// SIDEBAR NAVIGATION

document.querySelectorAll(".nav-item").forEach(button => {
    button.addEventListener("click", () => {
        const name = button.dataset.page;
        const page = pages[name];

        document.querySelectorAll(".nav-item").forEach(btn => {
            btn.classList.remove("active");
        });

        button.classList.add("active");

        document.getElementById("page-title").textContent = page[0];
        document.getElementById("page-description").textContent = page[1];
        document.getElementById("step-label").textContent =
            `STEP ${page[2]} / 8`;


        document.querySelectorAll(".page").forEach(section => {
            section.classList.remove("active");
        });

        if (name === "field") {
            document.getElementById("field-page").classList.add("active");
            setTimeout(() => map.invalidateSize(), 100);

      } else if (name === "change") {
    document.getElementById("climate-page").classList.add("active");

} 
 else if (name === "ground") {
    document.getElementById("ground-page").classList.add("active");
    window.loadGroundFields();

} else if (name === "crops") {
    document.getElementById("crops-page").classList.add("active");
} else {
            document.getElementById("other-page").classList.add("active");
            document.getElementById("other-heading").textContent = page[0];
        }
    });
});


// INITIALIZE MAP
// Initial view: Ashgabat region

const map = L.map("field-map").setView([37.95, 58.38], 11);

const cartoApiKey = "cb1_5625_1_15e83e3e616381a84f253696";

L.tileLayer(
    "https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png?key=" + cartoApiKey,
    {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors &copy; CARTO'
    }
).addTo(map);


// DRAWN FIELD LAYERS

const drawnItems = new L.FeatureGroup();
map.addLayer(drawnItems);

const drawControl = new L.Control.Draw({
    position: "topleft",

    draw: {
        polygon: {
            allowIntersection: false,
            shapeOptions: {
                color: "#287fff",
                weight: 3,
                fillOpacity: 0.2
            }
        },
        rectangle: false,
        polyline: false,
        circle: false,
        circlemarker: false,
        marker: false
    },

    edit: {
        featureGroup: drawnItems,
        remove: true
    }
});

map.addControl(drawControl);


// CALCULATE POLYGON AREA IN HECTARES

function calculateArea(latlngs) {
    const area = L.GeometryUtil.geodesicArea(latlngs);
    return area / 10000;
}


// UPDATE FIELD INFORMATION

function updateField(layer) {
    const latlngs = layer.getLatLngs()[0];

    const area = calculateArea(latlngs);
    const center = layer.getBounds().getCenter();

    document.getElementById("area-value").textContent =
        area.toFixed(2) + " ha";

    document.getElementById("points-value").textContent =
        latlngs.length + " points";

    document.getElementById("location-text").textContent =
        `${center.lat.toFixed(5)}, ${center.lng.toFixed(5)}`;

    document.getElementById("field-status").textContent = "Ready";
    document.getElementById("boundary-status").textContent =
        "Boundary selected";

    document.getElementById("analyze-button").disabled = false;
}


// RESET FIELD

function resetField() {
    document.getElementById("area-value").textContent = "— ha";
    document.getElementById("points-value").textContent = "0 points";
    document.getElementById("location-text").textContent =
        "Select your field on the map";

    document.getElementById("field-status").textContent = "Not set";
    document.getElementById("boundary-status").textContent =
        "No boundary selected";

    document.getElementById("analyze-button").disabled = true;
}


// WHEN USER DRAWS A POLYGON

map.on(L.Draw.Event.CREATED, function(event) {
    drawnItems.clearLayers();

    const layer = event.layer;
    drawnItems.addLayer(layer);

    updateField(layer);
});


// WHEN USER EDITS THE POLYGON

map.on(L.Draw.Event.EDITED, function(event) {
    event.layers.eachLayer(layer => {
        updateField(layer);
    });
});


// WHEN USER DELETES THE POLYGON

map.on(L.Draw.Event.DELETED, function() {
    resetField();
});


// ANALYZE BUTTON

document.getElementById("analyze-button").addEventListener("click", () => {
    alert(
        "Field boundary selected successfully! " +
        "Next, we will connect NASA climate analysis."
    );
});


/* =====================================
   AGRIVISION — SAVE AND LOAD FIELDS
===================================== */

const saveFieldButton = document.getElementById("save-field-button");
const fieldNameInput = document.getElementById("field-name");
const saveMessage = document.getElementById("save-message");
const savedFieldsList = document.getElementById("saved-fields-list");

// Enable saving when a polygon exists
function updateSaveButton() {
    if (!saveFieldButton) return;

    saveFieldButton.disabled =
        drawnItems.getLayers().length === 0;
}

// Listen for drawing, editing, and deletion
map.on(L.Draw.Event.CREATED, updateSaveButton);
map.on(L.Draw.Event.EDITED, updateSaveButton);
map.on(L.Draw.Event.DELETED, function() {
    updateSaveButton();
});

// Load saved fields from PostgreSQL
async function loadSavedFields() {
    if (!savedFieldsList) return;

    savedFieldsList.textContent = "Loading fields...";

    try {
        const response = await fetch("/api/fields");

        if (response.status === 401) {
            savedFieldsList.textContent =
                "Please log in to view your fields.";
            return;
        }

        if (!response.ok) {
            throw new Error("Failed to load fields.");
        }

        const fields = await response.json();

        savedFieldsList.replaceChildren();

        if (fields.length === 0) {
            savedFieldsList.textContent = "No saved fields yet.";
            return;
        }

        fields.forEach(field => {
            const item = document.createElement("div");
            item.className = "saved-field-item";

            const title = document.createElement("strong");
            title.textContent = field.name;

            const area = document.createElement("p");
            area.textContent =
                `${Number(field.area_ha).toFixed(2)} ha`;

            item.append(title, area);

            item.addEventListener("click", () => {
                const layerGroup = L.geoJSON({
                    type: "Feature",
                    geometry: field.boundary,
                    properties: {}
                });

                drawnItems.clearLayers();

                layerGroup.eachLayer(layer => {
                    drawnItems.addLayer(layer);
                    updateField(layer);
                });

                map.fitBounds(layerGroup.getBounds());

                fieldNameInput.value = field.name;
                updateSaveButton();
            });

            savedFieldsList.appendChild(item);
        });

    } catch (error) {
        savedFieldsList.textContent = error.message;
    }
}

// Save the selected polygon
if (saveFieldButton) {
    saveFieldButton.addEventListener("click", async () => {
        const name = fieldNameInput.value.trim();
        const layer = drawnItems.getLayers()[0];

        if (!name) {
            saveMessage.textContent = "Please enter a field name.";
            return;
        }

        if (!layer) {
            saveMessage.textContent = "Please draw a field first.";
            return;
        }

        const boundary = layer.toGeoJSON().geometry;

        saveFieldButton.disabled = true;
        saveMessage.textContent = "Saving field...";

        try {
            const response = await fetch("/api/fields", {

                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "same-origin",
                body: JSON.stringify({
                    name: name,
                    boundary: boundary
                })
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.error || "Failed to save field."
                );
            }

            saveMessage.textContent =
                `Field saved successfully! Area: ${Number(result.area_ha).toFixed(2)} ha`;

            await loadSavedFields();

        } catch (error) {
            saveMessage.textContent = error.message;
        } finally {
            updateSaveButton();
        }
    });
}

updateSaveButton();
loadSavedFields();

/* =====================================
   AGRIVISION — HISTORICAL CLIMATE
   NASA POWER: 2006–2026
===================================== */

const climateField = document.getElementById("climate-field");
const climateYear = document.getElementById("climate-year");
const climateStatus = document.getElementById("climate-status");
const climateNote = document.getElementById("climate-note");
const loadClimateButton = document.getElementById("load-climate");

let temperatureChart = null;
let rainfallChart = null;

const monthNames = [
    "Jan", "Feb", "Mar", "Apr",
    "May", "Jun", "Jul", "Aug",
    "Sep", "Oct", "Nov", "Dec"
];


// =====================================
// 1. POPULATE YEAR SELECTOR
// =====================================

for (let year = 2026; year >= 2006; year--) {
    const option = document.createElement("option");

    option.value = year;
    option.textContent = year;

    climateYear.appendChild(option);
}

// Default to the last completed year
climateYear.value = "2025";


// =====================================
// 2. LOAD SAVED FIELDS
// =====================================

async function loadClimateFields() {
    climateStatus.textContent = "Loading saved fields...";

    try {
        const response = await fetch("/api/fields", {
            credentials: "same-origin"
        });

        if (response.status === 401) {
            throw new Error(
                "Please log in to view your fields."
            );
        }

        if (!response.ok) {
            throw new Error(
                "Could not load saved fields."
            );
        }

        const fields = await response.json();

        climateField.replaceChildren();

        fields.forEach(field => {
            const option = document.createElement("option");

            option.value = field.id;
            option.textContent = field.name;

            climateField.appendChild(option);
        });

        if (fields.length === 0) {
            climateStatus.textContent =
                "Please create and save a field first.";
        } else {
            climateStatus.textContent =
                `${fields.length} saved field(s) available.`;
        }

    } catch (error) {
        climateStatus.textContent = error.message;
    }
}


// =====================================
// 3. DRAW CLIMATE CHARTS
// =====================================

function drawClimateChart(
    canvasId,
    selected,
    baseline,
    key,
    label,
    unit
) {
    const canvas = document.getElementById(canvasId);

    const selectedValues = selected.monthly.map(
        month => month[key]
    );

    const baselineValues = baseline.monthly.map(
        month => month[key]
    );

    return new Chart(canvas, {
        type: "line",

        data: {
            labels: monthNames,

            datasets: [
                {
                    label: `${selected.year} ${label}`,
                    data: selectedValues,
                    borderColor: "#2563eb",
                    backgroundColor: "rgba(37, 99, 235, 0.12)",
                    borderWidth: 3,
                    tension: 0.3,
                    pointRadius: 4,
                    spanGaps: false
                },
                {
                    label: `2006 ${label}`,
                    data: baselineValues,
                    borderColor: "#16a34a",
                    borderWidth: 2,
                    borderDash: [6, 4],
                    tension: 0.3,
                    pointRadius: 3,
                    spanGaps: false
                }
            ]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: {
                    display: true,
                    position: "top"
                },

                tooltip: {
                    callbacks: {
                        label: context => {
                            if (context.parsed.y === null) {
                                return "No data";
                            }

                            return (
                                `${context.dataset.label}: ` +
                                `${context.parsed.y} ${unit}`
                            );
                        }
                    }
                }
            },

            scales: {
                x: {
                    title: {
                        display: true,
                        text: "Month"
                    }
                },

                y: {
                    title: {
                        display: true,
                        text: unit
                    }
                }
            }
        }
    });
}


// =====================================
// 4. LOAD NASA POWER CLIMATE DATA
// =====================================

async function loadClimateData() {
    const fieldId = climateField.value;
    const year = climateYear.value;

    if (!fieldId) {
        climateStatus.textContent =
            "Please select a saved field.";
        return;
    }

    if (typeof Chart === "undefined") {
        climateStatus.textContent =
            "Chart.js is not loaded. Check index.html.";
        return;
    }

    climateStatus.textContent =
        "Loading NASA POWER climate data...";

    climateNote.textContent = "";
    loadClimateButton.disabled = true;

    try {
        const url =
            `/api/climate/field/${encodeURIComponent(fieldId)}` +
            `/history?year=${encodeURIComponent(year)}`;

        const response = await fetch(url, {
            credentials: "same-origin"
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error || "Climate request failed."
            );
        }

        const selected = data.selected;
        const baseline = data.baseline;

        // Compare selected year with 2006
        const selectedTemp = selected.average_temperature_c;
        const baselineTemp = baseline.average_temperature_c;

        const selectedRain = selected.total_precipitation_mm;
        const baselineRain = baseline.total_precipitation_mm;

        const tempChange =
            selectedTemp == null || baselineTemp == null
                ? null
                : selectedTemp - baselineTemp;

        const rainChange =
            selectedRain == null || baselineRain == null
                ? null
                : selectedRain - baselineRain;

        document.getElementById("temperature-change").textContent =
            tempChange === null
                ? "—"
                : `${tempChange >= 0 ? "+" : ""}${tempChange.toFixed(2)} °C`;

        document.getElementById("rainfall-change").textContent =
            rainChange === null
                ? "—"
                : `${rainChange >= 0 ? "+" : ""}${rainChange.toFixed(2)} mm`;

        // Update summary statistics
        document.getElementById(
            "climate-temperature"
        ).textContent =
            selected.average_temperature_c === null
                ? "—"
                : `${selected.average_temperature_c} °C`;

        document.getElementById(
            "climate-rainfall"
        ).textContent =
            selected.total_precipitation_mm === null
                ? "—"
                : `${selected.total_precipitation_mm} mm`;

        // Remove old charts
        if (temperatureChart) {
            temperatureChart.destroy();
        }

        if (rainfallChart) {
            rainfallChart.destroy();
        }

        // Temperature comparison
        temperatureChart = drawClimateChart(
            "temperature-chart",
            selected,
            baseline,
            "temperature_c",
            "Temperature",
            "°C"
        );

        // Precipitation comparison
        rainfallChart = drawClimateChart(
            "rainfall-chart",
            selected,
            baseline,
            "precipitation_mm",
            "Precipitation",
            "mm"
        );

        climateStatus.textContent =
            `Loaded ${selected.year} climate data ` +
            `for ${data.field_name}.`;

        // Data availability information
        if (selected.complete) {
            climateNote.textContent =
                "Source: NASA POWER. " +
                "Full-year observations compared with 2006.";
        } else {
            climateNote.textContent =
                `Source: NASA POWER. ` +
                `Observations through ${selected.end_date}. ` +
                "This year is incomplete or contains " +
                "missing observations. Totals are provisional.";
        }

    } catch (error) {
        climateStatus.textContent = error.message;
    } finally {
        loadClimateButton.disabled = false;
    }
}


// =====================================
// 5. BUTTON EVENT
// =====================================

loadClimateButton.addEventListener(
    "click",
    loadClimateData
);


// =====================================
// 6. INITIALIZE CLIMATE DASHBOARD
// =====================================

loadClimateFields();


/* =========================================
   AGRIVISION — LANDSAT SATELLITE MONITORING
   USGS LANDSAT COLLECTION 2
========================================= */

const landsatButton = document.getElementById("load-landsat");
const landsatStatus = document.getElementById("landsat-status");
const landsatResults = document.getElementById("landsat-results");


// Format satellite acquisition dates
function formatLandsatDate(dateString) {
    if (!dateString) {
        return "Unknown date";
    }

    const date = new Date(dateString);

    if (Number.isNaN(date.getTime())) {
        return dateString;
    }

    return date.toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric"
    });
}


// Format cloud cover percentage
function formatCloudCover(value) {
    if (value === null || value === undefined) {
        return "Unknown";
    }

    const number = Number(value);

    if (!Number.isFinite(number)) {
        return "Unknown";
    }

    return `${number.toFixed(1)}%`;
}


// Display one satellite scene

function createLandsatSceneCard(scene) {
    const card = document.createElement("div");
    card.className = "landsat-scene";

    Object.assign(card.style, {
        padding: "16px",
        marginBottom: "12px",
        border: "1px solid #dbe3ef",
        borderRadius: "10px",
        backgroundColor: "#ffffff"
    });

    const title = document.createElement("h4");
    title.textContent = formatLandsatDate(scene.date);

    const satellite = document.createElement("p");
    satellite.textContent =
        `Satellite: ${scene.platform || "Unknown"}`;

    const cloud = document.createElement("p");
    cloud.textContent =
        `Scene cloud cover: ${formatCloudCover(scene.cloud_cover)}`;

    const sceneId = document.createElement("p");
    sceneId.textContent =
        `Scene ID: ${scene.id || "Unknown"}`;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "primary-button";
    button.textContent = "View Satellite Imagery";

    const preview = document.createElement("div");
    preview.style.marginTop = "12px";

    button.addEventListener("click", () => {
        if (preview.childElementCount > 0) {
            preview.replaceChildren();
            button.textContent = "View Satellite Imagery";
            return;
        }

        const notice = document.createElement("p");
        notice.textContent =
            "The USGS preview for this Landsat scene " +
            "requires authentication. The map below " +
            "provides separate satellite basemap imagery, " +
            "not an image from this acquisition date.";

        const mapButton = document.createElement("button");
        mapButton.type = "button";
        mapButton.className = "primary-button";
        mapButton.textContent = "Open Field Satellite Map";

        mapButton.addEventListener("click", () => {
            const loadButton =
                document.getElementById("load-nasa-image");

            if (loadButton) {
                loadButton.click();

                document.getElementById("nasa-satellite-map")
                    ?.scrollIntoView({
                        behavior: "smooth",
                        block: "center"
                    });
            } else {
                alert("Satellite map control not found.");
            }
        });

        preview.append(notice, mapButton);
        button.textContent = "Hide Satellite Imagery";
    });

    card.append(
        title,
        satellite,
        cloud,
        sceneId,
        button,
        preview
    );

    return card;
}


// =====================================
// AGRIVISION — LANDSAT SCENE SEARCH
// =====================================

// Search real Landsat observations
async function loadLandsatData() {

    if (!landsatButton || !landsatStatus || !landsatResults) {
        return;
    }

    const fieldId = climateField.value;
    const year = climateYear.value;

    if (!fieldId) {
        landsatStatus.textContent =
            "Please select a saved field first.";
        return;
    }

    landsatButton.disabled = true;

    landsatStatus.textContent =
        "Searching USGS Landsat satellite observations...";

    landsatResults.replaceChildren();

    try {
        const url =
            `/api/landsat/field/${encodeURIComponent(fieldId)}` +
            `?year=${encodeURIComponent(year)}`;

        const response = await fetch(url, {
            credentials: "same-origin"
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error || "Landsat search failed."
            );
        }

        const scenes = Array.isArray(data.scenes)
            ? data.scenes
            : [];

        landsatStatus.textContent =
            `Retrieved ${scenes.length} Landsat scenes ` +
            `for ${data.field_name} (${data.year}).` +
            (data.has_more
                ? " Additional scenes may be available."
                : "");

        if (scenes.length === 0) {
            const empty = document.createElement("p");

            empty.textContent =
                "No satellite observations were returned for this search.";

            landsatResults.appendChild(empty);
            return;
        }

        // Sort by scene-level cloud cover,
        // lowest cloud cover first.
        scenes.sort((a, b) => {
            const cloudA = a.cloud_cover == null
                ? Infinity
                : Number(a.cloud_cover);

            const cloudB = b.cloud_cover == null
                ? Infinity
                : Number(b.cloud_cover);

            return cloudA - cloudB;
        });

        // Display a summary
        const summary = document.createElement("p");

        summary.textContent =
            "Scenes are sorted by overall scene cloud cover. " +
            "Cloud conditions over the selected field may differ.";

        summary.style.marginBottom = "16px";
        landsatResults.appendChild(summary);

        // Display every returned scene
        scenes.forEach(scene => {
            const card = createLandsatSceneCard(scene);
            landsatResults.appendChild(card);
        });

    } catch (error) {
        landsatStatus.textContent =
            `Landsat error: ${error.message}`;

    } finally {
        landsatButton.disabled = false;
    }
}


// Connect the Landsat search button
if (landsatButton) {
    landsatButton.addEventListener(
        "click",
        loadLandsatData
    );
}


// =====================================
// AGRIVISION — SATELLITE MAP
// HIGHER-RESOLUTION ESRI WORLD IMAGERY
// =====================================

let nasaSatelliteMap = null;
let nasaSatelliteLayer = null;
let nasaFieldBoundary = null;

async function loadNasaSatelliteMap() {
    const status = document.getElementById("nasa-image-status");
    const dateInput = document.getElementById("nasa-image-date");
    const fieldId = climateField.value;

    if (!status || !dateInput) {
        console.error("Satellite map controls not found.");
        return;
    }

    if (!fieldId) {
        status.textContent = "Please select a saved field.";
        return;
    }

    status.textContent = "Loading satellite basemap...";

    try {
        // Load saved fields from PostgreSQL
        const response = await fetch("/api/fields", {
            credentials: "same-origin"
        });

        if (!response.ok) {
            throw new Error("Could not load saved fields.");
        }

        const payload = await response.json();

        const fields = Array.isArray(payload)
            ? payload
            : payload.fields;

        if (!Array.isArray(fields)) {
            throw new Error("Unexpected fields response.");
        }

        const field = fields.find(
            item => String(item.id) === String(fieldId)
        );

        if (!field || !field.boundary) {
            throw new Error(
                "Selected field has no saved boundary."
            );
        }

        // Initialize Leaflet map only once
        if (!nasaSatelliteMap) {
            nasaSatelliteMap = L.map("nasa-satellite-map", {
                maxZoom: 19
            }).setView([37.95, 58.38], 8);
        }

        // Remove previous satellite layer
        if (nasaSatelliteLayer) {
            nasaSatelliteMap.removeLayer(nasaSatelliteLayer);
        }

        // Remove previous field boundary
        if (nasaFieldBoundary) {
            nasaSatelliteMap.removeLayer(nasaFieldBoundary);
        }

        // NASA GIBS — date-specific MODIS Terra imagery

const selectedDate = dateInput.value;

if (!selectedDate || selectedDate < "2000-02-24") {
    throw new Error(
        "MODIS Terra imagery is unavailable before February 24, 2000."
    );
}

const nasaLayerUrl =
    "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/" +
    "MODIS_Terra_CorrectedReflectance_TrueColor/default/" +
    selectedDate +
    "/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg";

nasaSatelliteLayer = L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    {
        attribution: "Esri World Imagery",
        maxZoom: 19,
        maxNativeZoom: 19
    }
).addTo(nasaSatelliteMap);

        // Draw saved agricultural field boundary
        nasaFieldBoundary = L.geoJSON(
            field.boundary,
            {
                style: {
                    color: "#ff3333",
                    weight: 3,
                    fillOpacity: 0.08
                }
            }
        ).addTo(nasaSatelliteMap);

        const bounds = nasaFieldBoundary.getBounds();

        if (!bounds.isValid()) {
            throw new Error(
                "The selected field has invalid coordinates."
            );
        }

        // Center and zoom to the selected field
        nasaSatelliteMap.fitBounds(bounds, {
            padding: [30, 30],
            maxZoom: 17
        });

        // Correct map dimensions after rendering
        setTimeout(() => {
            nasaSatelliteMap.invalidateSize();
        }, 200);

       status.textContent =
    `NASA MODIS Terra imagery requested for ${selectedDate}. ` +
    "The red outline shows your saved field boundary. " +
    "Resolution is approximately 250–500 meters; " +
    "individual buildings and small fields may not be visible.";
    } catch (error) {
        status.textContent = error.message;

        console.error(
            "Satellite map error:",
            error
        );
    }
}


// Connect the satellite map button
async function loadHistoricalSatelliteImages() {
    const status = document.getElementById("nasa-image-status");
    const results = document.getElementById("historical-image-results");
    const dateInput = document.getElementById("nasa-image-date");
    const fieldId = climateField.value;

    if (!fieldId) {
        status.textContent = "Please select a saved field.";
        return;
    }

    if (!dateInput.value) {
        status.textContent = "Please select an observation date.";
        return;
    }

    const selectedDate = new Date(dateInput.value + "T00:00:00");
    const year = selectedDate.getFullYear();

    results.replaceChildren();
    status.textContent = `Searching Landsat observations from ${year}...`;

    try {
        const response = await fetch(
            `/api/landsat/field/${encodeURIComponent(fieldId)}?year=${year}`,
            { credentials: "same-origin" }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Landsat search failed.");
        }

        const scenes = (data.scenes || [])
            .filter(scene => scene.browse_url || scene.thumbnail_url)
            .sort((a, b) => {
                const target = selectedDate.getTime();

                return Math.abs(new Date(a.date).getTime() - target) -
                       Math.abs(new Date(b.date).getTime() - target);
            });

        if (scenes.length === 0) {
            status.textContent =
                `No preview images were returned for ${year}.`;
            return;
        }

        status.textContent =
            `Found ${scenes.length} preview images from ${year}. ` +
            `Showing the closest available acquisition dates.`;

        scenes.slice(0, 5).forEach(scene => {
            const card = createLandsatSceneCard(scene);
            results.appendChild(card);
        });

    } catch (error) {
        status.textContent = error.message;
        console.error("Historical imagery error:", error);
    }
}
const nasaLoadButton =
    document.getElementById("load-nasa-image");

if (nasaLoadButton) {

if (nasaLoadButton) {
    nasaLoadButton.addEventListener("click", async () => {
        await loadNasaSatelliteMap();
        await loadHistoricalSatelliteImages();
    });
}



/* =====================================
   AGRIVISION — CROP & SEED EXPLORER
===================================== */

const cropSearchInput = document.getElementById("crop-search");
const cropSearchButton = document.getElementById("crop-search-button");
const cropResults = document.getElementById("crop-results");

async function searchCrops() {
    if (!cropSearchInput || !cropResults) return;

    const query = cropSearchInput.value.trim();

    cropResults.textContent = "Searching crops...";

    try {
        const response = await fetch(
            `/api/crops?search=${encodeURIComponent(query)}`,
            { credentials: "same-origin" }
        );

        if (!response.ok) {
            throw new Error(`Request failed: ${response.status}`);
        }

        const data = await response.json();
        const crops = data.crops || [];

        cropResults.replaceChildren();

        if (crops.length === 0) {
            cropResults.textContent = "No matching crops found.";
            return;
        }

        crops.forEach(crop => {
            const card = document.createElement("div");
            card.className = "panel";
            card.style.marginBottom = "16px";

            const title = document.createElement("h3");
            title.textContent = crop.name +
                (crop.variety ? ` — ${crop.variety}` : "");

            card.appendChild(title);

            const details = [
                ["Scientific name", crop.scientific_name],
                ["Category", crop.category],
                ["Temperature", formatCropRange(
                    crop.min_temp_c, crop.max_temp_c, "°C"
                )],
                ["Soil pH", formatCropRange(
                    crop.min_soil_ph, crop.max_soil_ph, ""
                )],
                ["Water requirement", crop.water_requirement],
                ["Soil type", crop.soil_type],
                ["Growing season", crop.growing_season],
                ["Days to harvest", crop.days_to_harvest],
                ["Description", crop.description]
            ];

           details.forEach(([label, value]) => {
    if (value === null || value === undefined || value === "") {
        return;
    }

    const paragraph = document.createElement("p");
    paragraph.textContent = `${label}: ${value}`;
    card.appendChild(paragraph);
});

if (crop.source === "Perenual" && crop.id) {
    const detailsButton = document.createElement("button");

    detailsButton.type = "button";
    detailsButton.textContent = "View Details";

    detailsButton.style.width = "100%";
    detailsButton.style.marginTop = "15px";
    detailsButton.style.padding = "12px";
    detailsButton.style.backgroundColor = "#2563b8";
    detailsButton.style.color = "white";
    detailsButton.style.border = "none";
    detailsButton.style.borderRadius = "6px";
    detailsButton.style.cursor = "pointer";

    detailsButton.addEventListener("click", () => {
        showPerenualDetails(crop.id, detailsButton);
    });

    card.appendChild(detailsButton);
}

            
            cropResults.appendChild(card);
        });

    } catch (error) {
        cropResults.textContent =
            `Could not load crops: ${error.message}`;
    }
}

function formatCropRange(min, max, unit) {
    if (min == null && max == null) return null;
    if (min == null) return `Up to ${max}${unit}`;
    if (max == null) return `From ${min}${unit}`;
    return `${min}–${max}${unit}`;
}

if (cropSearchButton) {
    cropSearchButton.addEventListener("click", searchCrops);
}

if (cropSearchInput) {
    cropSearchInput.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            searchCrops();
        }
    });
}

async function showPerenualDetails(plantId, button) {
    const originalText = button.textContent;

    button.disabled = true;
    button.textContent = "Loading...";

    try {
        const response = await fetch(
            `/api/perenual/${encodeURIComponent(plantId)}`
        );

        if (!response.ok) {
            throw new Error("Unable to load plant details");
        }

        const result = await response.json();

        if (!result.success) {
            throw new Error(result.error || "API error");
        }

        const plant = result.plant;

        const formatValue = (value) => {
            if (value === null || value === undefined || value === "") {
                return "Not available";
            }

            if (Array.isArray(value)) {
                return value.join(", ") || "Not available";
            }

            if (typeof value === "object") {
                return JSON.stringify(value);
            }

            return String(value);
        };

        const details = document.createElement("div");
        details.className = "plant-details";

        const fields = [
            ["Scientific name", plant.scientific_name],
            ["Watering", plant.watering],
            ["Sunlight", plant.sunlight],
            ["Soil", plant.soil],
            ["Growth rate", plant.growth_rate],
            ["Hardiness zones",
                plant.hardiness
                    ? `${plant.hardiness.min}–${plant.hardiness.max}`
                    : null
            ],
            ["Description", plant.description]
        ];

        const heading = document.createElement("h3");
        heading.textContent = "Detailed Growing Information";
        details.appendChild(heading);

        fields.forEach(([label, value]) => {
            const paragraph = document.createElement("p");
            const strong = document.createElement("strong");

            strong.textContent = `${label}: `;
            paragraph.appendChild(strong);
            paragraph.appendChild(
                document.createTextNode(formatValue(value))
            );

            details.appendChild(paragraph);
        });

        const previous = button.parentElement.querySelector(
            ".plant-details"
        );

        if (previous) {
            previous.remove();
        }

        button.insertAdjacentElement("afterend", details);

    } catch (error) {
        alert(error.message);
    } finally {
        button.disabled = false;
        button.textContent = originalText;
    }
}

console.log("Ground Check section reached");
window.loadGroundFields = async function loadGroundFields(){
    const select = document.getElementById("ground-field");
    const message = document.getElementById("ground-message");

    if (!select) {
        console.error("Ground field dropdown not found.");
        return;
    }

    select.replaceChildren(new Option("Select a field", ""));

    try {
        const response = await fetch("/api/fields", {
            credentials: "same-origin"
        });

        if (!response.ok) {
            throw new Error("Failed to load saved fields.");
        }

        const payload = await response.json();

        const fields = Array.isArray(payload)
            ? payload
            : payload.fields;

        if (!Array.isArray(fields)) {
            throw new Error("Unexpected API response format.");
        }

        fields.forEach(field => {
            select.add(new Option(field.name, String(field.id)));
        });

        if (message) {
            message.textContent = `${fields.length} saved fields available.`;
        }

    } catch (error) {
        console.error("Ground fields error:", error);

        if (message) {
            message.textContent = error.message;
        }
    }
    window.loadGroundFields = loadGroundFields;
}


document.getElementById("ground-date").value =
    new Date().toLocaleDateString("en-CA");
// GROUND CHECK — PREVENT PAGE RELOAD


// GROUND CHECK — SAVE MEASUREMENTS

document.getElementById("ground-form").addEventListener("submit", async (event) => {
    event.preventDefault();

    const message = document.getElementById("ground-message");
    const fieldId = document.getElementById("ground-field").value;

    if (!fieldId) {
        message.textContent = "Please select a saved field first.";
        return;
    }

    const optionalNumber = (id) => {
        const value = document.getElementById(id).value;
        return value === "" ? null : Number(value);
    };

    const measurement = {
        field_id: Number(fieldId),
        soil_ph: optionalNumber("ground-ph"),
        soil_moisture: optionalNumber("ground-moisture"),
        soil_temperature: optionalNumber("ground-temperature"),
        soil_texture: document.getElementById("ground-texture").value || null,
        measurement_date: document.getElementById("ground-date").value,
        source: document.getElementById("ground-source").value
    };

    message.textContent = "Saving measurement...";

    try {
        const response = await fetch("/api/ground", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(measurement)
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Failed to save measurement.");
        }

        message.textContent = "Soil measurement saved successfully!";

        await loadGroundHistory(fieldId);

    } catch (error) {
        message.textContent = "Error: " + error.message;
        console.error(error);
    }
});

// GROUND CHECK — MEASUREMENT HISTORY

async function loadGroundHistory(fieldId) {
    const history = document.getElementById("ground-history");

    if (!fieldId) {
        history.textContent = "Select a saved field to view its measurements.";
        return;
    }

    history.textContent = "Loading measurements...";

    try {
        const response = await fetch(
            `/api/ground/${encodeURIComponent(fieldId)}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Could not load measurements.");
        }

        history.replaceChildren();

        if (!data.measurements.length) {
            history.textContent = "No measurements recorded for this field.";
            return;
        }

        data.measurements.forEach(measurement => {
            const card = document.createElement("div");

            card.style.border = "1px solid #dbe3ef";
            card.style.borderRadius = "8px";
            card.style.padding = "15px";
            card.style.marginBottom = "12px";
            card.style.backgroundColor = "#ffffff";

            const heading = document.createElement("h4");
            heading.textContent = measurement.measurement_date;
            card.appendChild(heading);

            const details = [
                ["Soil pH", measurement.soil_ph],
                ["Soil moisture", measurement.soil_moisture, "%"],
                ["Soil temperature", measurement.soil_temperature, "°C"],
                ["Soil texture", measurement.soil_texture],
                ["Source", measurement.source]
            ];

            details.forEach(([label, value, unit = ""]) => {
                if (value === null || value === undefined || value === "") {
                    return;
                }

                const paragraph = document.createElement("p");
                paragraph.textContent = `${label}: ${value}${unit}`;
                card.appendChild(paragraph);
            });

            history.appendChild(card);
        });

    } catch (error) {
        history.textContent = "Error: " + error.message;
        console.error(error);
    }
}

// LOAD HISTORY WHEN SELECTING A FIELD

document.getElementById("ground-field").addEventListener("change", (event) => {
    loadGroundHistory(event.target.value);
});
}