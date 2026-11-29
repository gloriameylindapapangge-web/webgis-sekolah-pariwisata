/* ==========================================================
   WebGIS Sekolah dan Pariwisata - Leaflet.js
   ========================================================== */

// ---------- Konfigurasi (sesuaikan dengan wilayah kelompok) ----------
const CONFIG = {
    center: [0.7357, 124.3130], // pusat peta awal (Kota Kotamobagu)
    zoom: 13,
    dataUrl: "data/sekolah_pariwisata.geojson",
    boundaryKabupatenUrl: "data/batas_kabupaten.geojson",
    boundaryKecamatanUrl: "data/batas_kecamatan.geojson",
    fieldKategori: "Kategori"
};

// Data memakai Kategori "Pendidikan"; di aplikasi ditampilkan sebagai "Sekolah"
function normalizeCategory(raw) {
    if (!raw) return "Lainnya";

    const value = String(raw).trim().toLowerCase();

    if (
        value === "pendidikan" ||
        value === "sekolah"
    ) {
        return "Sekolah";
    }

    if (
        value === "pariwisata" ||
        value === "wisata"
    ) {
        return "Pariwisata";
    }

    return "Lainnya";
}

// Ambil nilai dari beberapa kemungkinan nama field
function pick(p, ...keys) {
    for (const k of keys) {
        if (p[k] !== undefined && p[k] !== null && String(p[k]).trim() !== "") return p[k];
    }
    return null;
}

const COLORS = {
    Sekolah: "#2563eb",
    Pariwisata: "#f97316",
    Lainnya: "#6b7280"
};

const EMPTY_TEXT = "Tidak tersedia";

// Ikon marker kustom (file SVG di assets/icons/)
function makeIcon(file) {
    return L.icon({
        iconUrl: "assets/icons/" + file,
        iconSize: [30, 38],
        iconAnchor: [15, 38],      // ujung bawah pin tepat di koordinat
        popupAnchor: [0, -34],
        tooltipAnchor: [14, -22]
    });
}

const ICONS = {
    Sekolah: makeIcon("sekolah.svg"),
    Pariwisata: makeIcon("pariwisata.svg"),
    Lainnya: makeIcon("lainnya.svg")
};

// ---------- Peta dan basemap ----------
const map = L.map("map").setView(CONFIG.center, CONFIG.zoom);


// ---------- Fullscreen Map (Desktop & Mobile) ----------

const mapWrap = document.querySelector(".map-wrap");

let isMapFullscreen = false;

function toggleMapFullscreen() {
    isMapFullscreen = !isMapFullscreen;

    mapWrap.classList.toggle("is-fullscreen", isMapFullscreen);
    document.body.classList.toggle("map-fullscreen-open", isMapFullscreen);

    fullscreenButton.title = isMapFullscreen
        ? "Keluar layar penuh"
        : "Masuk layar penuh";

    fullscreenButton.setAttribute(
        "aria-pressed",
        String(isMapFullscreen)
    );

    setTimeout(function () {
        map.invalidateSize();
    }, 250);
}

// Tombol Fullscreen Leaflet
const fullscreenControl = L.control({ position: "topleft" });

let fullscreenButton;

fullscreenControl.onAdd = function () {
    const container = L.DomUtil.create(
        "div",
        "leaflet-bar leaflet-control"
    );

    fullscreenButton = L.DomUtil.create(
        "button",
        "fullscreen-btn",
        container
    );

    fullscreenButton.type = "button";
    fullscreenButton.innerHTML = "⛶";
    fullscreenButton.title = "Masuk layar penuh";
    fullscreenButton.setAttribute(
        "aria-label",
        "Masuk layar penuh"
    );

    L.DomEvent.disableClickPropagation(container);
    L.DomEvent.on(fullscreenButton, "click", toggleMapFullscreen);

    return container;
};

fullscreenControl.addTo(map);

// Keluar fullscreen menggunakan tombol Escape
document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && isMapFullscreen) {
        toggleMapFullscreen();
    }
});

// Menyesuaikan ukuran ketika layar HP diputar
window.addEventListener("orientationchange", function () {
    setTimeout(function () {
        map.invalidateSize();
    }, 300);
});


// ---------- Geolocation ----------
const locateControl = L.control({ position: "topleft" });

locateControl.onAdd = function () {
    const button = L.DomUtil.create("button", "locate-btn");

    button.innerHTML = "📍";
    button.title = "Lokasi saya";
    button.setAttribute("aria-label", "Tampilkan lokasi saya");

    button.style.width = "40px";
    button.style.height = "40px";
    button.style.fontSize = "20px";
    button.style.cursor = "pointer";
    button.style.background = "white";
    button.style.border = "2px solid #ccc";
    button.style.borderRadius = "5px";

    L.DomEvent.disableClickPropagation(button);

    button.onclick = function () {
        map.locate({
            setView: true,
            maxZoom: 16,
            enableHighAccuracy: true
        });
    };

    return button;
};

locateControl.addTo(map);

// Marker lokasi pengguna
let userLocationMarker = null;
let userLocationCircle = null;

// Ketika lokasi berhasil ditemukan
map.on("locationfound", function (e) {

    if (userLocationMarker) {
        map.removeLayer(userLocationMarker);
    }

    if (userLocationCircle) {
        map.removeLayer(userLocationCircle);
    }

    userLocationMarker = L.marker(e.latlng)
        .addTo(map)
        .bindPopup("Lokasi Anda saat ini");

    userLocationCircle = L.circle(e.latlng, {
        radius: e.accuracy,
        color: "#2563eb",
        fillColor: "#3b82f6",
        fillOpacity: 0.15
    }).addTo(map);

    userLocationMarker.openPopup();
});

// Ketika lokasi gagal ditemukan
map.on("locationerror", function () {
    alert("Lokasi tidak dapat ditemukan. Pastikan izin lokasi pada browser telah diaktifkan.");
});
const osm = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap contributors"
}).addTo(map);

// Satellite Map
const satellite = L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    {
        maxZoom: 19,
        attribution: "Tiles &copy; Esri"
    }
);

// Terrain Map
const terrain = L.tileLayer(
    "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    {
        maxZoom: 17,
        attribution: "Map data: &copy; OpenStreetMap contributors, SRTM | Map style: &copy; OpenTopoMap"
    }
);

// ---------- State ----------
let allFeatures = [];
let homeBounds = null;
let currentCategory = "Semua";
let searchText = "";
let currentKecamatan = "Semua";

// Satu layer group per kategori, agar bisa diatur lewat Layer Control
const groups = {
    Sekolah: L.markerClusterGroup({
        showCoverageOnHover: false,
        spiderfyOnMaxZoom: true,
        maxClusterRadius: 50
    }),

    Pariwisata: L.markerClusterGroup({
        showCoverageOnHover: false,
        spiderfyOnMaxZoom: true,
        maxClusterRadius: 50
    }),

    Lainnya: L.markerClusterGroup({
        showCoverageOnHover: false,
        spiderfyOnMaxZoom: true,
        maxClusterRadius: 50
    })
};

const layerControl = L.control.layers(
    {
        "Street Map": osm,
        "Satellite Map": satellite,
        "Terrain Map": terrain
    },
    {
        "Sekolah": groups.Sekolah,
        "Pariwisata": groups.Pariwisata
    },
    { collapsed: window.innerWidth < 768 }
).addTo(map);

// ---------- Fungsi bantu ----------
function getMarkerColor(category) {
    return COLORS[category] || COLORS.Lainnya;
}

function groupKey(category) {
    return category === "Sekolah" || category === "Pariwisata" ? category : "Lainnya";
}

// Mencegah HTML/script dari data ikut dieksekusi di popup
function escapeHtml(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function valueOrEmpty(value) {
    if (value === null || value === undefined) return EMPTY_TEXT;
    const text = String(value).trim();
    return text === "" ? EMPTY_TEXT : escapeHtml(text);
}

function safeUrl(value) {
    if (!value) return null;
    const text = String(value).trim();
    return /^https?:\/\//i.test(text) ? escapeHtml(text) : null;
}

function buildPopup(p) {
    const foto = safeUrl(pick(p, "FOTO_URL", "Foto_URL"));
    const web = safeUrl(pick(p, "WEBSITE", "Website"));
    const nama = pick(p, "Nama_Objek", "NAMA_OBJ");

    let html = `<div class="popup"><h3>${valueOrEmpty(nama)}</h3>`;

    if (foto) {
        html += `<img src="${foto}" alt="Foto ${valueOrEmpty(nama)}" loading="lazy">`;
    }

    html += `
        <table>
            <tr><td>Kategori</td><td>${valueOrEmpty(pick(p, "Kategori", "KATEGORI"))}</td></tr>
            <tr><td>Subkategori</td><td>${valueOrEmpty(pick(p, "Sub_Katego", "SUB_KAT"))}</td></tr>
            <tr><td>Alamat</td><td>${valueOrEmpty(pick(p, "Alamat", "ALAMAT"))}</td></tr>
            <tr><td>Desa/Kelurahan</td><td>${valueOrEmpty(pick(p, "Desa_Kel", "DESA_KEL"))}</td></tr>
            <tr><td>Kecamatan</td><td>${valueOrEmpty(pick(p, "Kecamatan", "KECAMATAN"))}</td></tr>
            <tr><td>Kabupaten/Kota</td><td>${valueOrEmpty(pick(p, "Kabupaten", "KABUPATEN"))}</td></tr>
        </table>`;

    html += `<div class="popup-links">`;
    if (web) {
        html += `<a href="${web}" target="_blank" rel="noopener noreferrer">Website</a>`;
    }
    return html + `</div></div>`;
}

function createMarker(feature, latlng) {
    const category = feature.properties._kat;

    const marker = L.marker(latlng, {
        icon: ICONS[category] || ICONS.Lainnya
    });

    marker.bindPopup(buildPopup(feature.properties));
    const nama = pick(feature.properties, "Nama_Objek", "NAMA_OBJ");
    marker.bindTooltip(nama ? String(nama) : EMPTY_TEXT);
    return marker;
}

function showNotice(text) {
    const box = document.getElementById("dataNotice");
    document.getElementById("dataNoticeText").textContent = text;
    box.hidden = false;
}

// ---------- Filter kecamatan ----------
function populateKecamatanFilter() {
    const select = document.getElementById("filterKecamatan");

    if (!select) return;

    const kecamatanSet = new Set();

    allFeatures.forEach(feature => {
        const p = feature.properties || {};

        const kecamatan = pick(
            p,
            "Kecamatan",
            "KECAMATAN",
            "Kecamatan_",
            "KECAMATAN_",
            "WADMKC",
            "NAMKCM"
        );

        if (kecamatan) {
            kecamatanSet.add(String(kecamatan).trim());
        }
    });

    select.innerHTML = '<option value="Semua">Semua Kecamatan</option>';

    [...kecamatanSet]
        .sort((a, b) => a.localeCompare(b, "id"))
        .forEach(kecamatan => {
            const option = document.createElement("option");

            option.value = kecamatan;
            option.textContent = kecamatan;

            select.appendChild(option);
        });
}

// ---------- Render marker berdasarkan filter + pencarian ----------
function renderMarkers() {
    Object.values(groups).forEach(g => g.clearLayers());

    const query = searchText.trim().toLowerCase();
    let visible = 0;

    allFeatures.forEach(feature => {
        const p = feature.properties || {};
        const category = p._kat;

        const matchCategory =
            currentCategory === "Semua" ||
            category === currentCategory;

        const nama = String(
            pick(p, "Nama_Objek", "NAMA_OBJ") || ""
        ).toLowerCase();

        const matchSearch =
            query === "" || nama.includes(query);

        const kecamatan = String(
            pick(
                p,
                "Kecamatan",
                "KECAMATAN",
                "Kecamatan_",
                "KECAMATAN_",
                "WADMKC",
                "NAMKCM"
            ) || ""
        ).trim();

        const matchKecamatan =
            currentKecamatan === "Semua" ||
            kecamatan === currentKecamatan;

        if (matchCategory && matchSearch && matchKecamatan) {
            const [lng, lat] = feature.geometry.coordinates;

            createMarker(
                feature,
                L.latLng(lat, lng)
            ).addTo(groups[groupKey(category)]);

            visible++;
        }
    });

    document.getElementById("countVisible").textContent = visible;
}

// Sinkronkan layer group di peta dengan pilihan filter
function applyCategoryToMap() {
    ["Sekolah", "Pariwisata"].forEach(name => {
        const shouldShow = currentCategory === "Semua" || currentCategory === name;
        if (shouldShow && !map.hasLayer(groups[name])) map.addLayer(groups[name]);
        if (!shouldShow && map.hasLayer(groups[name])) map.removeLayer(groups[name]);
    });

    if (currentCategory === "Semua" && !map.hasLayer(groups.Lainnya)) {
        map.addLayer(groups.Lainnya);
    }
    if (currentCategory !== "Semua" && map.hasLayer(groups.Lainnya)) {
        map.removeLayer(groups.Lainnya);
    }
}

function updateStats() {
    // Hitung jumlah objek berdasarkan kategori
    const jumlahSekolah = allFeatures.filter(
        f => f.properties._kat === "Sekolah"
    ).length;

    const jumlahPariwisata = allFeatures.filter(
        f => f.properties._kat === "Pariwisata"
    ).length;

    const jumlahTotal = allFeatures.length;

    // Update statistik pada kartu
    const cardSekolah = document.getElementById("cardCountSekolah");
    const cardPariwisata = document.getElementById("cardCountPariwisata");
    const cardTotal = document.getElementById("cardCountTotal");

    if (cardSekolah) cardSekolah.textContent = jumlahSekolah;
    if (cardPariwisata) cardPariwisata.textContent = jumlahPariwisata;
    if (cardTotal) cardTotal.textContent = jumlahTotal;

    // Update statistik pada ringkasan panel
    const countSekolah = document.getElementById("countSekolah");
    const countPariwisata = document.getElementById("countPariwisata");
    const countTotal = document.getElementById("countTotal");

    if (countSekolah) countSekolah.textContent = jumlahSekolah;
    if (countPariwisata) countPariwisata.textContent = jumlahPariwisata;
    if (countTotal) countTotal.textContent = jumlahTotal;

    // Hitung jumlah objek yang tampil sesuai filter dan pencarian
    const query = searchText.trim().toLowerCase();

    const filteredFeatures = allFeatures.filter(feature => {
        const p = feature.properties;
        const kategori = p._kat;

        const matchCategory =
            currentCategory === "Semua" ||
            kategori === currentCategory;

        const nama = String(
            pick(p, "Nama_Objek", "NAMA_OBJ") || ""
        ).toLowerCase();

        const matchSearch =
            query === "" || nama.includes(query);

        return matchCategory && matchSearch;
    });

    const visibleCount = document.getElementById("countVisible");

    if (visibleCount) {
        visibleCount.textContent = filteredFeatures.length;
    }
}

// ---------- Memuat data GeoJSON utama ----------
function isValidPoint(feature) {
    const g = feature && feature.geometry;
    return g && g.type === "Point" && Array.isArray(g.coordinates) &&
        g.coordinates.length >= 2 &&
        Number.isFinite(g.coordinates[0]) && Number.isFinite(g.coordinates[1]);
}

fetch(CONFIG.dataUrl)
    .then(response => {
        if (!response.ok) {
            throw new Error("Gagal memuat GeoJSON (" + response.status + ")");
        }
        return response.json();
    })
    .then(data => {
    const features = (data.features || []);
    allFeatures = features.filter(isValidPoint);

    // DEBUG: melihat struktur data GeoJSON
    console.log("Jumlah fitur:", allFeatures.length);
    console.log("Contoh properties:", allFeatures[0]?.properties);
    console.log(
        "Semua nama kolom:",
        Object.keys(allFeatures[0]?.properties || {})
    );
    console.table(
        allFeatures.slice(0, 10).map(f => f.properties)
    );

    // Membaca dan mengelompokkan kategori setiap fitur
    
allFeatures.forEach(feature => {
    if (!feature.properties) {
        feature.properties = {};
    }

    const p = feature.properties;

    // Cari kolom kategori secara otomatis
    const categoryKey = Object.keys(p).find(key =>
        /kategori|category|jenis/i.test(key)
    );

    const rawCategory = categoryKey
        ? p[categoryKey]
        : null;

    const value = String(rawCategory || "")
        .trim()
        .toLowerCase();

    if (
        value.includes("pendidikan") ||
        value.includes("sekolah") ||
        value.includes("education")
    ) {
        p._kat = "Sekolah";
    } else if (
        value.includes("pariwisata") ||
        value.includes("wisata") ||
        value.includes("tourism")
    ) {
        p._kat = "Pariwisata";
    } else {
        p._kat = "Lainnya";
    }
});

// Tampilkan hasil pengelompokan di Console
console.log("Jumlah Sekolah:",
    allFeatures.filter(f => f.properties._kat === "Sekolah").length
);

console.log("Jumlah Pariwisata:",
    allFeatures.filter(f => f.properties._kat === "Pariwisata").length
);

console.log("Jumlah Lainnya:",
    allFeatures.filter(f => f.properties._kat === "Lainnya").length
);

        const skipped = features.length - allFeatures.length;
        if (skipped > 0) {
            showNotice(skipped + " fitur dilewati karena bukan titik (Point) atau koordinatnya tidak valid.");
        }

        if (data.metadata) {
            if (data.metadata.wilayah) document.getElementById("regionName").textContent = data.metadata.wilayah;
            if (data.metadata.sumber) document.getElementById("dataSource").textContent = data.metadata.sumber;
            if (data.metadata.tahun) document.getElementById("dataYear").textContent = data.metadata.tahun;
            if (data.metadata.catatan) showNotice(data.metadata.catatan);
        }

        // Mengisi pilihan kecamatan berdasarkan data GeoJSON
populateKecamatanFilter();

// Memperbarui statistik
updateStats();

// Mengatur layer kategori
applyCategoryToMap();

// Menampilkan marker berdasarkan filter
renderMarkers();

        if (allFeatures.length > 0) {
            const pts = allFeatures.map(f => [f.geometry.coordinates[1], f.geometry.coordinates[0]]);
            homeBounds = L.latLngBounds(pts);
            map.fitBounds(homeBounds, { padding: [30, 30] });
        }
    })
    .catch(error => {
        console.error(error);
        showNotice(
            "Data tidak dapat dimuat. Pastikan file data/sekolah_pariwisata.geojson ada dan " +
            "aplikasi dijalankan lewat server (Live Server / GitHub Pages), bukan dibuka langsung dari file explorer."
        );
    });

// ---------- Batas administrasi (opsional) ----------
// Pane khusus agar poligon batas selalu di bawah marker (klik marker tidak terhalang)
map.createPane("batas");
map.getPane("batas").style.zIndex = 350;

function loadBoundary(url, label, style) {
    return fetch(url)
        .then(r => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
        .then(data => {
            const layer = L.geoJSON(data, {
                pane: "batas",
                style: style,
                onEachFeature: (feature, l) => {
                    const p = feature.properties || {};
                    const name = p.NAMA || p.NAMOBJ || p.WADMKK || p.WADMKC || p.nama;
                    if (name) l.bindTooltip(String(name), { sticky: true });
                }
            });
            layerControl.addOverlay(layer, label);
            return layer;
        })
        .catch(() => {
            console.info("Layer opsional '" + label + "' tidak dimuat (file tidak ada).");
            return null;
        });
}

const boundaryState = { kabupaten: false, kecamatan: false };

Promise.all([
    loadBoundary(CONFIG.boundaryKabupatenUrl, "Batas Kabupaten/Kota", {
        color: "#7c3aed", weight: 3, fillOpacity: 0, dashArray: "6 4"
    }),
    loadBoundary(CONFIG.boundaryKecamatanUrl, "Batas Kecamatan", {
        color: "#16a34a", weight: 1.5, fillOpacity: 0
    })
]).then(([kab, kec]) => {
    boundaryState.kabupaten = !!kab;
    boundaryState.kecamatan = !!kec;
    if (kab) kab.addTo(map);
    if (kec) kec.addTo(map);
    legend.addTo(map); // render ulang legenda sesuai layer yang ada
});

// ---------- Legenda ----------
const legend = L.control({ position: "bottomright" });

legend.onAdd = function () {
    const div = L.DomUtil.create("div", "legend");
    let html = `
        <h4>Legenda</h4>
        <div class="legend-item"><img class="legend-icon" src="assets/icons/sekolah.svg" alt=""> Sekolah</div>
        <div class="legend-item"><img class="legend-icon" src="assets/icons/pariwisata.svg" alt=""> Pariwisata</div>`;

    if (boundaryState.kabupaten) {
        html += `<div class="legend-item"><span class="legend-line" style="border-color:#7c3aed;border-top-style:dashed"></span> Batas Kabupaten/Kota</div>`;
    }
    if (boundaryState.kecamatan) {
        html += `<div class="legend-item"><span class="legend-line" style="border-color:#16a34a"></span> Batas Kecamatan</div>`;
    }
    div.innerHTML = html;
    // Hindari klik legenda ikut menggeser peta
    L.DomEvent.disableClickPropagation(div);
    return div;
};

legend.addTo(map);

// ---------- Interaksi panel ----------
document.querySelectorAll('input[name="kategori"]').forEach(radio => {
    radio.addEventListener("change", event => {
        currentCategory = event.target.value;
        applyCategoryToMap();
        renderMarkers();
    });
});

document.getElementById("searchInput").addEventListener("input", event => {
    searchText = event.target.value;
    renderMarkers();
});

// Filter berdasarkan kecamatan
document.getElementById("filterKecamatan").addEventListener("change", event => {

    currentKecamatan = event.target.value;

    renderMarkers();

});

document.getElementById("resetView").addEventListener("click", () => {

    // Reset kategori
    currentCategory = "Semua";

    document.querySelector('input[name="kategori"][value="Semua"]').checked = true;

    // Reset pencarian
    searchText = "";
    document.getElementById("searchInput").value = "";

    // Reset kecamatan
    currentKecamatan = "Semua";
    document.getElementById("filterKecamatan").value = "Semua";

    // Tampilkan kembali seluruh layer
    applyCategoryToMap();
    renderMarkers();

    // Kembali ke posisi awal
    if (homeBounds) {
        map.fitBounds(homeBounds, { padding: [30, 30] });
    } else {
        map.setView(CONFIG.center, CONFIG.zoom);
    }

});

// Tombol panel (mobile)
const panel = document.getElementById("sidePanel");
const toggle = document.getElementById("panelToggle");

toggle.addEventListener("click", () => {
    const collapsed = panel.classList.toggle("is-collapsed");
    toggle.setAttribute("aria-expanded", String(!collapsed));
    setTimeout(() => map.invalidateSize(), 200);
});

// Panel tertutup otomatis di layar kecil agar peta luas
if (window.innerWidth <= 768) {
    panel.classList.add("is-collapsed");
    toggle.setAttribute("aria-expanded", "false");
    setTimeout(() => map.invalidateSize(), 100);
}

window.addEventListener("resize", () => map.invalidateSize());

// ==========================
// DARK MODE
// ==========================

const darkModeToggle = document.getElementById("darkModeToggle");

// Basemap untuk Dark Mode
const darkMap = L.tileLayer(
    "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    {
        attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
        subdomains: "abcd",
        maxZoom: 19
    }
);

// Fungsi mengaktifkan dan menonaktifkan Dark Mode
function setDarkMode(enabled) {
    document.body.classList.toggle("dark-mode", enabled);

    if (enabled) {
        map.removeLayer(osm);
        darkMap.addTo(map);
        darkModeToggle.textContent = "☀️ Light Mode";
    } else {
        map.removeLayer(darkMap);
        osm.addTo(map);
        darkModeToggle.textContent = "🌙 Dark Mode";
    }

    localStorage.setItem("darkMode", enabled);
}

// Tombol Dark Mode
if (darkModeToggle) {
    darkModeToggle.addEventListener("click", () => {
        const isDark = document.body.classList.contains("dark-mode");
        setDarkMode(!isDark);
    });
}

// Memeriksa tema yang tersimpan
const savedTheme = localStorage.getItem("darkMode");

if (savedTheme === "true") {
    setDarkMode(true);
} else {
    setDarkMode(false);
}
