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
    if (raw === "Pendidikan" || raw === "Sekolah") return "Sekolah";
    return raw;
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

// ---------- Tombol Fullscreen Map ----------

 // ---------- Peta dan basemap ----------

// Membuat objek peta Leaflet
const map = L.map("map").setView(
    CONFIG.center,
    CONFIG.zoom
);

// Peta Street (OpenStreetMap Standar) - Bebas watermark & API Key
const osm = L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
        maxZoom: 19,
        attribution: "&copy; <a href='https://www.openstreetmap.org/copyright'>OpenStreetMap</a> contributors"
    }
).addTo(map);

// Peta Modern (CARTO Voyager)
const voyager = L.tileLayer(
    "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
    {
        maxZoom: 19,
        subdomains: "abcd",
        attribution: "&copy; <a href='https://www.openstreetmap.org/copyright'>OpenStreetMap</a> contributors &copy; <a href='https://carto.com/attributions'>CARTO</a>"
    }
);

// Peta Satellite (Esri)
const satellite = L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    {
        maxZoom: 19,
        attribution: "Tiles &copy; Esri"
    }
);

// Peta Terrain (Esri World Topo)
const terrain = L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}",
    {
        maxZoom: 19,
        attribution: "Tiles &copy; Esri"
    }
);

// ---------- Tombol Fullscreen Map ----------
L.control.fullscreen({
    position: "topleft",
    title: "Layar penuh",
    titleCancel: "Keluar layar penuh",
    forceSeparateButton: true
}).addTo(map);

map.on("enterFullscreen exitFullscreen", () => {
    setTimeout(() => map.invalidateSize(), 200);
});

// ---------- URL Permalink State Management ----------
function updatePermalink() {
    const center = map.getCenter();
    const zoom = map.getZoom();
    const hash = `#lat=${center.lat.toFixed(5)}&lng=${center.lng.toFixed(5)}&zoom=${zoom}&cat=${encodeURIComponent(currentCategory)}&kec=${encodeURIComponent(currentKecamatan)}&search=${encodeURIComponent(searchText)}`;
    history.replaceState(null, null, hash);
}

function loadPermalink() {
    const hash = window.location.hash;
    if (!hash || hash.length < 2) return false;
    try {
        const params = new URLSearchParams(hash.substring(1));
        const lat = parseFloat(params.get("lat"));
        const lng = parseFloat(params.get("lng"));
        const zoom = parseInt(params.get("zoom"));
        const cat = params.get("cat");
        const kec = params.get("kec");
        const search = params.get("search");

        let restored = false;
        if (!isNaN(lat) && !isNaN(lng) && !isNaN(zoom)) {
            map.setView([lat, lng], zoom);
            restored = true;
        }
        if (cat) {
            currentCategory = decodeURIComponent(cat);
            const radio = document.querySelector(`input[name="kategori"][value="${currentCategory}"]`);
            if (radio) radio.checked = true;
            updateChipActiveState(currentCategory);
            applyCategoryToMap();
        }
        if (kec) {
            currentKecamatan = decodeURIComponent(kec);
            const kecSelect = document.getElementById("kecFilter");
            if (kecSelect) kecSelect.value = currentKecamatan;
        }
        if (search) {
            searchText = decodeURIComponent(search);
            if (searchInput) searchInput.value = searchText;
            if (mapSearchInput) mapSearchInput.value = searchText;
        }
        return restored;
    } catch (e) {
        return false;
    }
}

map.on("moveend zoomend", updatePermalink);

// ---------- State ----------
let allFeatures = [];
let homeBounds = null;
let currentCategory = "Semua";
let currentKecamatan = "Semua";
let searchText = "";

function makeCluster(color) {
    return L.markerClusterGroup({
        showCoverageOnHover: false,
        maxClusterRadius: 45,
        iconCreateFunction: c => L.divIcon({
            html: `<div style="background:${color};color:#fff;border-radius:50%;width:36px;height:36px;line-height:30px;text-align:center;font-weight:700;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)">${c.getChildCount()}</div>`,
            className: "",
            iconSize: [36, 36]
        })
    });
}

const groups = {
    Sekolah: makeCluster(COLORS.Sekolah),
    Pariwisata: makeCluster(COLORS.Pariwisata),
    Lainnya: makeCluster(COLORS.Lainnya)
};

const layerControl = L.control.layers(
    {
        "OpenStreetMap (Standar)": osm,
        "Peta Modern (Carto)": voyager,
        "Satellite (Esri)": satellite,
        "Terrain (Esri)": terrain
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
    const kat = p._kat || pick(p, "Kategori", "KATEGORI") || "Lainnya";

    let html = `<div class="popup"><h3>${escapeHtml(valueOrEmpty(nama))}</h3>`;

    if (foto) {
        html += `<img src="${foto}" alt="Foto ${escapeHtml(valueOrEmpty(nama))}" loading="lazy">`;
    }

    html += `
        <table>
            <tr><td>Kategori</td><td><span class="drawer-badge ${kat === "Sekolah" ? "badge-sekolah" : "badge-pariwisata"}">${escapeHtml(valueOrEmpty(kat))}</span></td></tr>
            <tr><td>Subkategori</td><td>${escapeHtml(valueOrEmpty(pick(p, "Sub_Katego", "SUB_KAT")))}</td></tr>
            <tr><td>Kecamatan</td><td>${escapeHtml(valueOrEmpty(pick(p, "Kecamatan", "KECAMATAN")))}</td></tr>
            <tr><td>Desa/Kelurahan</td><td>${escapeHtml(valueOrEmpty(pick(p, "Desa_Kel", "DESA_KEL")))}</td></tr>
        </table>`;

    html += `<div class="popup-actions">`;
    if (web) {
        html += `<a href="${web}" class="popup-btn popup-btn-secondary" target="_blank" rel="noopener noreferrer">🌐 Website</a>`;
    }
    html += `</div></div>`;
    return html;
}

// ---------- Toast Notification System ----------
function showToast(message, type = "info") {
    let container = document.getElementById("toastContainer");
    if (!container) {
        container = document.createElement("div");
        container.id = "toastContainer";
        container.className = "toast-container";
        document.body.appendChild(container);
    }
    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    const icon = type === "success" ? "✅" : type === "warn" ? "⚠️" : type === "error" ? "❌" : "ℹ️";
    toast.innerHTML = `<span>${icon}</span> <span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);

    setTimeout(() => toast.classList.add("show"), 10);
    setTimeout(() => {
        toast.classList.remove("show");
        setTimeout(() => toast.remove(), 300);
    }, 3200);
}

// ---------- Autocomplete Search Setup ----------
function setupAutocomplete(inputEl, dropdownId) {
    if (!inputEl) return;

    let dropdown = document.getElementById(dropdownId);
    if (!dropdown) {
        dropdown = document.createElement("div");
        dropdown.id = dropdownId;
        dropdown.className = "search-autocomplete-dropdown";
        if (inputEl.parentNode) {
            inputEl.parentNode.style.position = "relative";
            inputEl.parentNode.appendChild(dropdown);
        }
    }

    inputEl.addEventListener("input", e => {
        const query = e.target.value.trim().toLowerCase();
        if (query.length < 2) {
            dropdown.classList.remove("show");
            dropdown.innerHTML = "";
            return;
        }

        const matches = allFeatures.filter(f => {
            const name = String(pick(f.properties, "Nama_Objek", "NAMA_OBJ") || "").toLowerCase();
            return name.includes(query);
        }).slice(0, 6);

        if (matches.length === 0) {
            dropdown.innerHTML = `<div class="autocomplete-item"><div class="autocomplete-item-info"><div class="autocomplete-item-name" style="color:var(--text-muted)">Tidak ditemukan objek</div></div></div>`;
            dropdown.classList.add("show");
            return;
        }

        let html = "";
        matches.forEach(feat => {
            const p = feat.properties;
            const name = pick(p, "Nama_Objek", "NAMA_OBJ") || "Tanpa Nama";
            const kat = p._kat || pick(p, "Kategori", "KATEGORI") || "Lainnya";
            const kec = pick(p, "Kecamatan", "KECAMATAN") || "";
            const iconSymbol = kat === "Sekolah" ? "🏫" : "🏝️";

            html += `
                <div class="autocomplete-item">
                    <div class="autocomplete-item-icon">${iconSymbol}</div>
                    <div class="autocomplete-item-info">
                        <div class="autocomplete-item-name">${escapeHtml(name)}</div>
                        <div class="autocomplete-item-sub">${escapeHtml(kat)} ${kec ? '&bull; ' + escapeHtml(kec) : ''}</div>
                    </div>
                </div>
            `;
        });

        dropdown.innerHTML = html;
        dropdown.classList.add("show");

        dropdown.querySelectorAll(".autocomplete-item").forEach((item, idx) => {
            item.addEventListener("click", () => {
                const feat = matches[idx];
                const [lng, lat] = feat.geometry.coordinates;
                map.flyTo([lat, lng], 17, { animate: true, duration: 1.2 });
                openDetailDrawer(feat, L.latLng(lat, lng));
                dropdown.classList.remove("show");
                inputEl.value = pick(feat.properties, "Nama_Objek", "NAMA_OBJ") || "";
                searchText = inputEl.value;
                if (mapSearchInput) mapSearchInput.value = searchText;
                if (searchInput) searchInput.value = searchText;
                renderMarkers();
                showToast(`Menemukan: ${pick(feat.properties, "Nama_Objek", "NAMA_OBJ")}`, "success");
            });
        });
    });

    document.addEventListener("click", e => {
        if (!inputEl.contains(e.target) && !dropdown.contains(e.target)) {
            dropdown.classList.remove("show");
        }
    });
}

// ---------- Marker Pulse Highlight & Detail Drawer ----------
let activeMarkerCircle = null;

function highlightActiveMarker(latlng) {
    if (activeMarkerCircle) {
        map.removeLayer(activeMarkerCircle);
    }
    activeMarkerCircle = L.circleMarker(latlng, {
        radius: 16,
        color: "#2563eb",
        fillColor: "#3b82f6",
        fillOpacity: 0.25,
        weight: 3
    }).addTo(map);
}

function openDetailDrawer(feature, latlng) {
    const p = (feature && feature.properties) || {};
    const nama = pick(p, "Nama_Objek", "NAMA_OBJ") || "Detail Objek";
    const kat = p._kat || pick(p, "Kategori", "KATEGORI") || "Lainnya";
    const sub = pick(p, "Sub_Katego", "SUB_KAT") || "-";
    const alamat = pick(p, "Alamat", "ALAMAT") || "-";
    const desa = pick(p, "Desa_Kel", "DESA_KEL") || "-";
    const kec = pick(p, "Kecamatan", "KECAMATAN") || "-";
    const kab = pick(p, "Kabupaten", "KABUPATEN") || "-";
    const foto = safeUrl(pick(p, "FOTO_URL", "Foto_URL"));
    const web = safeUrl(pick(p, "WEBSITE", "Website"));

    let lat = 0, lng = 0;
    if (latlng) {
        lat = latlng.lat;
        lng = latlng.lng;
    } else if (feature && feature.geometry && feature.geometry.coordinates) {
        lng = feature.geometry.coordinates[0];
        lat = feature.geometry.coordinates[1];
    }

    if (lat && lng) {
        highlightActiveMarker(L.latLng(lat, lng));
    }

    const drawerTitle = document.getElementById("drawerTitle");
    if (drawerTitle) drawerTitle.textContent = nama;

    const badge = document.getElementById("drawerBadge");
    if (badge) {
        badge.textContent = kat;
        badge.className = "drawer-badge " + (kat === "Sekolah" ? "badge-sekolah" : "badge-pariwisata");
    }

    const subEl = document.getElementById("drawerSubKat");
    if (subEl) subEl.textContent = sub;

    const kecEl = document.getElementById("drawerKecamatan");
    if (kecEl) kecEl.textContent = kec;

    const desaEl = document.getElementById("drawerDesa");
    if (desaEl) desaEl.textContent = desa;

    const alamatEl = document.getElementById("drawerAlamat");
    if (alamatEl) alamatEl.textContent = alamat;

    const kabEl = document.getElementById("drawerKabupaten");
    if (kabEl) kabEl.textContent = kab;

    const coordEl = document.getElementById("drawerKoordinat");
    if (coordEl) coordEl.textContent = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;

    const copyBtn = document.getElementById("drawerBtnCopyCoord");
    if (copyBtn) {
        copyBtn.onclick = () => {
            const textToCopy = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
            if (navigator.clipboard) {
                navigator.clipboard.writeText(textToCopy).then(() => {
                    showToast("Koordinat lokasi berhasil disalin!", "success");
                }).catch(() => {
                    showToast("Koordinat: " + textToCopy, "info");
                });
            } else {
                showToast("Koordinat: " + textToCopy, "info");
            }
        };
    }

    const imgEl = document.getElementById("drawerImage");
    const mediaEl = document.querySelector(".drawer-media");
    if (imgEl && mediaEl) {
        if (foto) {
            imgEl.src = foto;
            mediaEl.classList.add("has-image");
        } else {
            imgEl.src = "";
            mediaEl.classList.remove("has-image");
        }
    }

    const gmapsBtn = document.getElementById("drawerBtnGmaps");
    if (gmapsBtn) {
        gmapsBtn.href = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    }

    const webBtn = document.getElementById("drawerBtnWeb");
    if (webBtn) {
        if (web) {
            webBtn.href = web;
            webBtn.hidden = false;
        } else {
            webBtn.hidden = true;
        }
    }

    const routeBtn = document.getElementById("drawerBtnRoute");
    if (routeBtn) {
        routeBtn.onclick = () => {
            closeDetailDrawer();
            const targetLatLng = L.latLng(lat, lng);
            const idx = routeTargets.findIndex(t => map.distance(t.latlng, targetLatLng) < 5);
            if (idx >= 0) {
                routeDestIdx = idx;
                const destSel = document.getElementById("routeDest");
                if (destSel) destSel.value = String(idx);

                // Pindah ke tab spasial jika tersembunyi
                const spatialTabBtn = document.querySelector('.tab-btn[data-tab="tab-spatial"]');
                if (spatialTabBtn) spatialTabBtn.click();

                updateRoute();
                showToast(`Rute ke ${nama} disiapkan`, "info");
            }
        };
    }

    const drawer = document.getElementById("detailDrawer");
    const overlay = document.getElementById("detailDrawerOverlay");
    if (drawer) drawer.classList.add("open");
    if (overlay) overlay.classList.add("open");
    if (drawer) drawer.setAttribute("aria-hidden", "false");
}

function closeDetailDrawer() {
    const drawer = document.getElementById("detailDrawer");
    const overlay = document.getElementById("detailDrawerOverlay");
    if (drawer) drawer.classList.remove("open");
    if (overlay) overlay.classList.remove("open");
    if (drawer) drawer.setAttribute("aria-hidden", "true");
    if (activeMarkerCircle) {
        map.removeLayer(activeMarkerCircle);
        activeMarkerCircle = null;
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const closeBtn = document.getElementById("closeDrawerBtn");
    const overlay = document.getElementById("detailDrawerOverlay");
    if (closeBtn) closeBtn.addEventListener("click", closeDetailDrawer);
    if (overlay) overlay.addEventListener("click", closeDetailDrawer);
});

function createMarker(feature, latlng) {
    const category = feature.properties._kat;

    const marker = L.marker(latlng, {
        icon: ICONS[category] || ICONS.Lainnya
    });

    marker.bindPopup(buildPopup(feature.properties));
    const nama = pick(feature.properties, "Nama_Objek", "NAMA_OBJ");
    marker.bindTooltip(nama ? String(nama) : EMPTY_TEXT);

    marker.on("click", () => {
        openDetailDrawer(feature, latlng);
    });

    return marker;
}

function showNotice(text) {
    const box = document.getElementById("dataNotice");
    const noticeText = document.getElementById("dataNoticeText");
    if (box && noticeText) {
        noticeText.textContent = text;
        box.hidden = false;
    }
}

// ---------- Render marker berdasarkan filter + pencarian ----------
function renderMarkers() {
    Object.values(groups).forEach(g => g.clearLayers());

    const query = searchText.trim().toLowerCase();
    let visible = 0;

    allFeatures.forEach(feature => {
        const p = feature.properties;
        const category = p._kat;

        const matchCategory = currentCategory === "Semua" || category === currentCategory;
        const name = String(pick(p, "Nama_Objek", "NAMA_OBJ") || "").toLowerCase();
        const matchSearch = query === "" || name.includes(query);

        const matchKec = currentKecamatan === "Semua" ||
    pick(p, "Kecamatan", "KECAMATAN") === currentKecamatan;
       
if (matchCategory && matchSearch && matchKec) {
            const [lng, lat] = feature.geometry.coordinates;
            createMarker(feature, L.latLng(lat, lng)).addTo(groups[groupKey(category)]);
            visible++;
        }
    });

    const elCountVisible = document.getElementById("countVisible");
    if (elCountVisible) elCountVisible.textContent = visible;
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

function animateCount(elementId, targetValue) {
    const el = document.getElementById(elementId);
    if (!el) return;
    const startValue = parseInt(el.textContent) || 0;
    if (startValue === targetValue) return;
    const duration = 600;
    const startTime = performance.now();
    function step(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        el.textContent = Math.floor(startValue + (targetValue - startValue) * progress);
        if (progress < 1) {
            requestAnimationFrame(step);
        } else {
            el.textContent = targetValue;
        }
    }
    requestAnimationFrame(step);
}

function updateStats() {
    const count = name => allFeatures.filter(f => f.properties._kat === name).length;
    const cSekolah = count("Sekolah");
    const cWisata = count("Pariwisata");
    const cTotal = allFeatures.length;

    animateCount("countSekolah", cSekolah);
    animateCount("countPariwisata", cWisata);
    animateCount("countTotal", cTotal);
    animateCount("cardCountSekolah", cSekolah);
    animateCount("cardCountPariwisata", cWisata);
    animateCount("cardCountTotal", cTotal);

    // Dynamic stats for Landing Hero Summary Bar
    animateCount("statTotalHero", cTotal);
    animateCount("statSekolahHero", cSekolah);
    animateCount("statWisataHero", cWisata);
    animateCount("heroTotalCount", cTotal);

    const sekolahPct = cTotal > 0 ? Math.round((cSekolah / cTotal) * 100) : 0;
    const wisataPct = cTotal > 0 ? Math.round((cWisata / cTotal) * 100) : 0;
    const elSekolahPct = document.getElementById("heroSekolahPct");
    if (elSekolahPct) elSekolahPct.textContent = sekolahPct + "%";
    const elWisataPct = document.getElementById("heroWisataPct");
    if (elWisataPct) elWisataPct.textContent = wisataPct + "%";

    // Kecamatan summary
    const kecCounts = {};
    allFeatures.forEach(f => {
        const k = pick(f.properties, "Kecamatan", "KECAMATAN") || "Lainnya";
        kecCounts[k] = (kecCounts[k] || 0) + 1;
    });

    const uniqueKecCount = Object.keys(kecCounts).length;
    animateCount("statKecHero", uniqueKecCount);
    animateCount("heroKecCount", uniqueKecCount);

    let maxKec = "";
    let maxNum = 0;
    for (const [k, n] of Object.entries(kecCounts)) {
        if (n > maxNum) {
            maxNum = n;
            maxKec = k;
        }
    }
    const elKecTerpadat = document.getElementById("heroKecTerpadat");
    if (elKecTerpadat && maxKec) {
        elKecTerpadat.textContent = `Kec. ${maxKec} (${maxNum} objek)`;
    }
}

// ---------- Memuat data GeoJSON utama ----------
function isValidPoint(feature) {
    const g = feature && feature.geometry;
    return g && g.type === "Point" && Array.isArray(g.coordinates) &&
        g.coordinates.length >= 2 &&
        Number.isFinite(g.coordinates[0]) && Number.isFinite(g.coordinates[1]);
}

function processGeoJsonData(data) {
    const features = (data.features || []);
    allFeatures = features.filter(isValidPoint);

    // Membaca dan mengelompokkan kategori setiap fitur
    allFeatures.forEach(feature => {
        const p = feature.properties || {};

        const rawCategory = pick(
            p,
            "Kategori",
            "KATEGORI",
            "kategori",
            "Kategor",
            "KATEGOR",
            "Category",
            "category",
            "Jenis",
            "jenis"
        );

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

    updateStats();
    populateKecamatanFilter();
    updateDashboardCharts();
    applyCategoryToMap();
    renderMarkers();

    let permalinkRestored = false;
    try {
        permalinkRestored = loadPermalink();
    } catch (e) {
        console.warn("Permalink load error:", e);
    }

    if (!permalinkRestored && allFeatures.length > 0) {
        const pts = allFeatures.map(f => [f.geometry.coordinates[1], f.geometry.coordinates[0]]);
        homeBounds = L.latLngBounds(pts);
        map.fitBounds(homeBounds, { padding: [30, 30] });
    }

    setTimeout(() => map.invalidateSize(), 300);

    setupAutocomplete(searchInput, "searchDropdown");
    setupAutocomplete(mapSearchInput, "mapSearchDropdown");
}

function loadGeoJsonData() {
    // Prioritaskan window.GEOJSON_DATA yang sudah dimuat lokal di index.html (anti 404 GitHub Pages)
    if (window.GEOJSON_DATA && window.GEOJSON_DATA.features && window.GEOJSON_DATA.features.length > 0) {
        console.log("WebGIS: Memuat", window.GEOJSON_DATA.features.length, "fitur dari data lokal.");
        processGeoJsonData(window.GEOJSON_DATA);
        return;
    }

    fetch(CONFIG.dataUrl)
        .then(response => {
            if (!response.ok) {
                throw new Error("Gagal memuat GeoJSON (" + response.status + ")");
            }
            return response.json();
        })
        .then(data => {
            processGeoJsonData(data);
        })
        .catch(error => {
            console.error("Gagal memuat data:", error);
            showNotice("Data tidak dapat dimuat.");
        });
}

loadGeoJsonData();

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

// ---------- Interaksi Panel & Map Bar Controls ----------
const mapSearchInput = document.getElementById("mapSearchInput");
const searchInput = document.getElementById("searchInput");

if (mapSearchInput) {
    mapSearchInput.addEventListener("input", event => {
        searchText = event.target.value;
        if (searchInput) searchInput.value = searchText;
        renderMarkers();
    });
}

if (searchInput) {
    searchInput.addEventListener("input", event => {
        searchText = event.target.value;
        if (mapSearchInput) mapSearchInput.value = searchText;
        renderMarkers();
    });
}

const chipBtns = document.querySelectorAll(".chip-btn");

function updateChipActiveState(cat) {
    chipBtns.forEach(btn => {
        btn.classList.toggle("active", btn.getAttribute("data-kat") === cat);
    });
}

chipBtns.forEach(btn => {
    btn.addEventListener("click", () => {
        const cat = btn.getAttribute("data-kat");
        currentCategory = cat;

        updateChipActiveState(cat);

        const radio = document.querySelector(`input[name="kategori"][value="${cat}"]`);
        if (radio) radio.checked = true;

        applyCategoryToMap();
        renderMarkers();
    });
});

document.querySelectorAll('input[name="kategori"]').forEach(radio => {
    radio.addEventListener("change", event => {
        currentCategory = event.target.value;
        updateChipActiveState(currentCategory);
        applyCategoryToMap();
        renderMarkers();
    });
});

const resetViewBtn = document.getElementById("resetView");
if (resetViewBtn) {
    resetViewBtn.addEventListener("click", () => {
        if (homeBounds) {
            map.fitBounds(homeBounds, { padding: [30, 30] });
        } else {
            map.setView(CONFIG.center, CONFIG.zoom);
        }
        showToast("Peta dikembalikan ke posisi awal wilayah", "info");
    });
}

// Tombol panel (default collapsed agar peta tampil penuh seperti screenshot)
const panel = document.getElementById("sidePanel");
const toggle = document.getElementById("panelToggle");

if (panel && toggle) {
    panel.classList.add("is-collapsed");
    toggle.setAttribute("aria-expanded", "false");
    setTimeout(() => {
        if (typeof map !== 'undefined' && map) {
            map.invalidateSize();
        }
    }, 300);

    toggle.addEventListener("click", () => {
        const collapsed = panel.classList.toggle("is-collapsed");
        toggle.setAttribute("aria-expanded", String(!collapsed));
        setTimeout(() => {
            if (typeof map !== 'undefined' && map) {
                map.invalidateSize();
            }
        }, 300);
    });
}

window.addEventListener("resize", () => map.invalidateSize());
// ---------- Analisis Jarak ----------
const analysisLayer = L.layerGroup().addTo(map);
let pickMode = false;
let originLatLng = null;

function formatJarak(m) {
    return m < 1000 ? Math.round(m) + " m" : (m / 1000).toFixed(2) + " km";
}

function runDistanceAnalysis() {
    if (!originLatLng) return;
    analysisLayer.clearLayers();

    const category = document.getElementById("distCategory").value;
    const radius = Number(document.getElementById("distRadius").value) || 1000;

    // 1. Hitung jarak origin -> setiap objek, lalu saring berdasarkan radius
    const results = allFeatures
        .filter(f => category === "Semua" || f.properties._kat === category)
        .map(f => {
            const [lng, lat] = f.geometry.coordinates;
            const latlng = L.latLng(lat, lng);
            return { feature: f, latlng, dist: map.distance(originLatLng, latlng) };
        })
        .filter(r => r.dist <= radius)
        .sort((a, b) => a.dist - b.dist);

    // 2. Gambar titik asal dan lingkaran radius
    L.circleMarker(originLatLng, {
        radius: 8, color: "#dc2626", fillColor: "#dc2626", fillOpacity: 0.9
    }).bindTooltip("Titik analisis").addTo(analysisLayer);

    const circle = L.circle(originLatLng, {
        radius: radius, color: "#dc2626", weight: 2, fillOpacity: 0.08
    }).addTo(analysisLayer);

    // 3. Garis ke 5 objek terdekat
    results.slice(0, 5).forEach(r => {
        L.polyline([originLatLng, r.latlng], {
            color: "#dc2626", weight: 2, dashArray: "6 6"
        }).addTo(analysisLayer);
    });

    // 4. Tampilkan daftar hasil
    const list = document.getElementById("distResult");
    list.innerHTML = "";
    results.forEach(r => {
        const p = r.feature.properties;
        const li = document.createElement("li");
        li.innerHTML =
            `<strong>${valueOrEmpty(pick(p, "Nama_Objek", "NAMA_OBJ"))}</strong> - ${formatJarak(r.dist)}` +
            `<small>${valueOrEmpty(p._kat)} | ${valueOrEmpty(pick(p, "Kecamatan", "KECAMATAN"))}</small>`;
        li.addEventListener("click", () => {
            map.setView(r.latlng, 17);
            L.popup().setLatLng(r.latlng).setContent(buildPopup(p)).openOn(map);
            openDetailDrawer(r.feature, r.latlng);
        });
        list.appendChild(li);
    });

    document.getElementById("distInfo").textContent =
        results.length
            ? `${results.length} objek dalam radius ${formatJarak(radius)}. Terdekat: ${formatJarak(results[0].dist)}.`
            : `Tidak ada objek dalam radius ${formatJarak(radius)}.`;

    map.fitBounds(circle.getBounds(), { padding: [30, 30] });
}

function setOrigin(latlng) {
    originLatLng = latlng;
    runDistanceAnalysis();
}

function stopPickMode() {
    pickMode = false;
    map.getContainer().style.cursor = "";
}

// Mode pilih titik
document.getElementById("btnPickPoint").addEventListener("click", () => {
    pickMode = true;
    map.getContainer().style.cursor = "crosshair";
    document.getElementById("distInfo").textContent = "Klik satu titik di peta...";
    if (window.innerWidth <= 768 && panel) {
        panel.classList.add("is-collapsed");
        if (toggle) toggle.setAttribute("aria-expanded", "false");
        setTimeout(() => map.invalidateSize(), 200);
    }
});

map.on("click", e => {
    if (!pickMode) return;
    stopPickMode();
    setOrigin(e.latlng);
});


 // Lokasi pengguna (GPS & Live Tracking)
let myLocationMarker = null;
let myLocationAccuracy = null;
let watchId = null;

document.getElementById("btnMyLocation").addEventListener("click", () => {
    if (!navigator.geolocation) {
        showToast("Browser tidak mendukung fitur lokasi GPS.", "error");
        return;
    }

    showToast("Memulai pelacakan GPS live...", "info");
    document.getElementById("distInfo").textContent = "Mencari posisi GPS Anda secara akurat...";

    if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
        watchId = null;
    }

    watchId = navigator.geolocation.watchPosition(
        position => {
            const lat = position.coords.latitude;
            const lng = position.coords.longitude;
            const accuracy = position.coords.accuracy;
            const myLatLng = L.latLng(lat, lng);

            if (myLocationMarker) map.removeLayer(myLocationMarker);
            if (myLocationAccuracy) map.removeLayer(myLocationAccuracy);

            myLocationMarker = L.circleMarker(myLatLng, {
                radius: 10,
                color: "#ffffff",
                weight: 3,
                fillColor: "#2563eb",
                fillOpacity: 1
            }).addTo(map);

            myLocationMarker.bindPopup(`
                <strong>📍 Lokasi Anda (Live GPS)</strong><br>
                Lat: ${lat.toFixed(6)}<br>
                Lng: ${lng.toFixed(6)}<br>
                Akurasi: ±${Math.round(accuracy)} m
            `);

            myLocationAccuracy = L.circle(myLatLng, {
                radius: accuracy,
                color: "#2563eb",
                weight: 1,
                fillColor: "#3b82f6",
                fillOpacity: 0.15
            }).addTo(map);

            map.setView(myLatLng, 17, { animate: true });
            setOrigin(myLatLng);
            document.getElementById("distInfo").textContent = `Live GPS aktif. Akurasi ±${Math.round(accuracy)} meter.`;
            showToast("Lokasi GPS diperbarui", "success");
        },
        error => {
            let pesan = "Gagal melacak lokasi.";
            if (error.code === 1) pesan = "Izin lokasi ditolak pengguna.";
            else if (error.code === 2) pesan = "GPS tidak tersedia.";
            else if (error.code === 3) pesan = "Waktu tunggu GPS habis.";
            showToast(pesan, "error");
            document.getElementById("distInfo").textContent = pesan;
        },
        { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
    );
});

            alert(pesan);
            document.getElementById("distInfo").textContent = pesan;
        },

        {
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 0
        }
    );
});


// Hitung ulang saat kategori atau radius diubah
document.getElementById("distCategory").addEventListener("change", runDistanceAnalysis);
document.getElementById("distRadius").addEventListener("change", runDistanceAnalysis);

// Hapus analisis
document.getElementById("btnClearDist").addEventListener("click", () => {
    stopPickMode();
    originLatLng = null;
    analysisLayer.clearLayers();
    document.getElementById("distResult").innerHTML = "";
    document.getElementById("distInfo").textContent = 'Klik "Pilih titik di peta" untuk memulai.';
});
// ---------- Peta Tematik Kecamatan ----------
map.createPane("tematik");
map.getPane("tematik").style.zIndex = 340; // di bawah garis batas (350) dan marker

const THEME_COLORS = {
    Sekolah:    ["#dbeafe", "#93c5fd", "#3b82f6", "#1d4ed8", "#1e3a8a"],
    Pariwisata: ["#ffedd5", "#fdba74", "#fb923c", "#ea580c", "#9a3412"],
    Total:      ["#dcfce7", "#86efac", "#22c55e", "#15803d", "#14532d"]
};

let kecGeojson = null;
let kecCounts = {};
let thematicLayer = null;
let thematicLegend = null;

function kategoriOf(p) {
    const v = String(pick(p, "Kategori", "KATEGORI", "kategori") || "").toLowerCase();
    if (v.includes("pendidikan") || v.includes("sekolah")) return "Sekolah";
    if (v.includes("wisata")) return "Pariwisata";
    return "Lainnya";
}

function classIndex(value, max) {
    return Math.min(4, Math.floor(((value - 1) * 5) / max));
}

function themeColor(value, max, metric) {
    if (!value) return "#f3f4f6";
    return THEME_COLORS[metric][classIndex(value, max)];
}

function renderThematic(metric) {
    if (thematicLayer) { map.removeLayer(thematicLayer); thematicLayer = null; }
    if (thematicLegend) { map.removeControl(thematicLegend); thematicLegend = null; }
    if (metric === "none" || !kecGeojson) return;

    const max = Math.max(1, ...Object.values(kecCounts).map(c => c[metric]));

    thematicLayer = L.geoJSON(kecGeojson, {
        pane: "tematik",
        style: f => {
            const c = kecCounts[f.properties.NAMOBJ];
            return {
                fillColor: themeColor(c ? c[metric] : 0, max, metric),
                fillOpacity: 0.7, color: "#374151", weight: 1
            };
        },
        onEachFeature: (f, layer) => {
            const nama = f.properties.NAMOBJ;
            const c = kecCounts[nama] || { Sekolah: 0, Pariwisata: 0, Total: 0 };
            layer.bindTooltip(
                `<strong>${escapeHtml(nama)}</strong><br>Sekolah: ${c.Sekolah}<br>` +
                `Pariwisata: ${c.Pariwisata}<br>Total: ${c.Total}`,
                { sticky: true }
            );
        }
    }).addTo(map);

    thematicLegend = L.control({ position: "bottomleft" });
    thematicLegend.onAdd = function () {
        const div = L.DomUtil.create("div", "theme-legend");
        let html = `<h4>Jumlah ${metric === "Total" ? "objek" : metric.toLowerCase()}</h4>`;
        html += `<div><i style="background:#f3f4f6"></i>0</div>`;
        for (let i = 0; i < 5; i++) {
            const lo = Math.ceil(1 + (i * max) / 5);
            const hi = i === 4 ? max : Math.ceil(1 + ((i + 1) * max) / 5) - 1;
            if (lo > hi) continue;
            html += `<div><i style="background:${THEME_COLORS[metric][i]}"></i>${lo === hi ? lo : lo + " - " + hi}</div>`;
        }
        div.innerHTML = html;
        return div;
    };
    thematicLegend.addTo(map);
}

function renderThemeTable() {
    const body = document.getElementById("themeTableBody");
    body.innerHTML = "";
    Object.entries(kecCounts)
        .sort((a, b) => b[1].Total - a[1].Total)
        .forEach(([nama, c]) => {
            const tr = document.createElement("tr");
            tr.innerHTML = `<td>${escapeHtml(nama)}</td><td>${c.Sekolah}</td><td>${c.Pariwisata}</td><td>${c.Total}</td>`;
            body.appendChild(tr);
        });
}

Promise.all([
    fetch(CONFIG.dataUrl).then(r => r.json()),
    fetch(CONFIG.boundaryKecamatanUrl).then(r => r.json())
]).then(([data, kec]) => {
    kecGeojson = kec;
    // Hitung jumlah objek per kecamatan dari kolom "Kecamatan"
    (data.features || []).forEach(f => {
        const p = f.properties || {};
        const nama = pick(p, "Kecamatan", "KECAMATAN");
        const kat = kategoriOf(p);
        if (!nama || kat === "Lainnya") return;
        if (!kecCounts[nama]) kecCounts[nama] = { Sekolah: 0, Pariwisata: 0, Total: 0 };
        kecCounts[nama][kat]++;
        kecCounts[nama].Total++;
    });
    renderThemeTable();
}).catch(err => console.error("Peta tematik gagal dimuat:", err));

document.getElementById("themeMetric").addEventListener("change", e => renderThematic(e.target.value));
// ---------- Analisis Persebaran ----------
const spreadLayer = L.layerGroup().addTo(map);
const SPREAD_COLORS = { Sekolah: "#2563eb", Pariwisata: "#f97316" };
let spreadData = null;       // semua titik dari GeoJSON
let spreadKecAreas = {};     // luas per kecamatan (km2, perkiraan)

// Luas poligon (derajat^2) -> km2, perkiraan pada lintang Kotamobagu
function polygonAreaKm2(feature) {
    const ring = feature.geometry.coordinates[0];
    let sum = 0;
    for (let i = 0; i < ring.length - 1; i++) {
        sum += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
    }
    const areaDeg2 = Math.abs(sum) / 2;
    const kmPerDeg = 111.32;
    return areaDeg2 * kmPerDeg * kmPerDeg * Math.cos((0.73 * Math.PI) / 180);
}

function countBy(items, keyFn) {
    const out = {};
    items.forEach(i => { const k = keyFn(i); out[k] = (out[k] || 0) + 1; });
    return out;
}

function barsHtml(counts, color, suffix) {
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const max = Math.max(1, ...entries.map(e => e[1]));
    return entries.map(([label, val]) => `
        <div class="spread-row">
            <div class="spread-label"><span>${escapeHtml(label)}</span><strong>${val}${suffix ? suffix(label, val) : ""}</strong></div>
            <div class="spread-track"><div class="spread-fill" style="width:${(val / max) * 100}%;background:${color}"></div></div>
        </div>`).join("");
}

function runSpreadAnalysis() {
    const cat = document.getElementById("spreadCategory").value;
    const subBox = document.getElementById("spreadSub");
    const kecBox = document.getElementById("spreadKec");
    const summary = document.getElementById("spreadSummary");
    spreadLayer.clearLayers();

    if (cat === "none" || !spreadData) {
        subBox.innerHTML = ""; kecBox.innerHTML = "";
        summary.textContent = "Pilih kategori untuk melihat analisis.";
        return;
    }

    const items = spreadData.filter(f => kategoriOf(f.properties) === cat);
    const color = SPREAD_COLORS[cat];

    const subCounts = countBy(items, f => pick(f.properties, "Sub_Katego", "SUB_KAT") || "Tidak diketahui");
    const kecCountsCat = countBy(items, f => pick(f.properties, "Kecamatan", "KECAMATAN") || "Tidak diketahui");

    subBox.innerHTML = barsHtml(subCounts, color);
    kecBox.innerHTML = barsHtml(kecCountsCat, color, (label, val) => {
        const area = spreadKecAreas[label];
        return area ? ` <span class="spread-note">(${(val / area).toFixed(2)}/km²)</span>` : "";
    });

    // Kesimpulan otomatis
    const topKec = Object.entries(kecCountsCat).sort((a, b) => b[1] - a[1]);
    const topSub = Object.entries(subCounts).sort((a, b) => b[1] - a[1]);
    summary.textContent =
        `Total ${items.length} objek ${cat.toLowerCase()}. Terbanyak di ${topKec[0][0]} (${topKec[0][1]} objek), ` +
        `paling sedikit di ${topKec[topKec.length - 1][0]} (${topKec[topKec.length - 1][1]}). ` +
        `Subkategori dominan: ${topSub[0][0]} (${topSub[0][1]}).`;

    // Pusat persebaran (mean center) dan standard distance
    if (document.getElementById("spreadCenter").checked && items.length > 0) {
        const pts = items.map(f => L.latLng(f.geometry.coordinates[1], f.geometry.coordinates[0]));
        const meanLat = pts.reduce((s, p) => s + p.lat, 0) / pts.length;
        const meanLng = pts.reduce((s, p) => s + p.lng, 0) / pts.length;
        const center = L.latLng(meanLat, meanLng);

        const stdDist = Math.sqrt(
            pts.reduce((s, p) => s + Math.pow(map.distance(center, p), 2), 0) / pts.length
        );

        L.circleMarker(center, { radius: 9, color: "#000", weight: 2, fillColor: color, fillOpacity: 1 })
            .bindTooltip(`Pusat persebaran ${cat}`, { permanent: false }).addTo(spreadLayer);
        const ring = L.circle(center, {
            radius: stdDist, color: color, weight: 2, dashArray: "8 6", fillOpacity: 0.06
        }).bindTooltip(`Standard distance: ${formatJarak(stdDist)}`).addTo(spreadLayer);

        summary.textContent += ` Standard distance: ${formatJarak(stdDist)}.`;
        map.fitBounds(ring.getBounds(), { padding: [30, 30] });
    }
}

Promise.all([
    fetch(CONFIG.dataUrl).then(r => r.json()),
    fetch(CONFIG.boundaryKecamatanUrl).then(r => r.json())
]).then(([data, kec]) => {
    spreadData = (data.features || []).filter(isValidPoint);
    (kec.features || []).forEach(f => {
        spreadKecAreas[f.properties.NAMOBJ] = polygonAreaKm2(f);
    });
    runSpreadAnalysis();
}).catch(err => console.error("Analisis persebaran gagal dimuat:", err));

document.getElementById("spreadCategory").addEventListener("change", runSpreadAnalysis);
document.getElementById("spreadCenter").addEventListener("change", runSpreadAnalysis);
// ---------- Analisis Buffer (1, 3, 5 km) ----------
const bufferLayer = L.layerGroup().addTo(map);
const BUFFER_RADII = [
    { r: 1000, color: "#16a34a", label: "1 km" },
    { r: 3000, color: "#f59e0b", label: "3 km" },
    { r: 5000, color: "#dc2626", label: "5 km" }
];
let bufferPickMode = false;

function runBuffer(latlng) {
    bufferLayer.clearLayers();

    // Gambar dari yang terbesar agar lingkaran kecil tetap bisa disorot
    [...BUFFER_RADII].reverse().forEach(b => {
        L.circle(latlng, {
            radius: b.r, color: b.color, weight: 2, fillColor: b.color, fillOpacity: 0.07
        }).bindTooltip("Buffer " + b.label, { sticky: true }).addTo(bufferLayer);
    });

    L.circleMarker(latlng, {
        radius: 8, color: "#111827", weight: 2, fillColor: "#ffffff", fillOpacity: 1
    }).bindTooltip("Titik pusat buffer").addTo(bufferLayer);

    // Jarak titik pusat ke setiap objek
    const dists = allFeatures.map(f => ({
        kat: f.properties._kat,
        d: map.distance(latlng, L.latLng(f.geometry.coordinates[1], f.geometry.coordinates[0]))
    }));

    const body = document.getElementById("bufferTableBody");
    body.innerHTML = "";
    let last = null;
    BUFFER_RADII.forEach(b => {
        const sek = dists.filter(x => x.kat === "Sekolah" && x.d <= b.r).length;
        const par = dists.filter(x => x.kat === "Pariwisata" && x.d <= b.r).length;
        last = { sek, par };
        const tr = document.createElement("tr");
        tr.innerHTML =
            `<td><span class="buf-dot" style="background:${b.color}"></span>${b.label}</td>` +
            `<td>${sek}</td><td>${par}</td><td>${sek + par}</td>`;
        body.appendChild(tr);
    });

    document.getElementById("bufferInfo").textContent =
        `Dalam radius 5 km terdapat ${last.sek} sekolah dan ${last.par} objek pariwisata ` +
        `(jumlah bersifat kumulatif).`;

    map.fitBounds(L.circle(latlng, { radius: 5000 }).getBounds(), { padding: [30, 30] });
}

function stopBufferPick() {
    bufferPickMode = false;
    map.getContainer().style.cursor = "";
}

document.getElementById("btnBufferPick").addEventListener("click", () => {
    stopPickMode();            // matikan mode pilih titik milik Analisis Jarak
    bufferPickMode = true;
    map.getContainer().style.cursor = "crosshair";
    document.getElementById("bufferInfo").textContent = "Klik satu titik di peta...";
});

// Jika tombol pilih titik Analisis Jarak ditekan, batalkan mode buffer
document.getElementById("btnPickPoint").addEventListener("click", () => { bufferPickMode = false; });

map.on("click", e => {
    if (!bufferPickMode) return;
    stopBufferPick();
    runBuffer(e.latlng);
});

document.getElementById("btnBufferMyLoc").addEventListener("click", () => {
    if (!navigator.geolocation) {
        alert("Browser tidak mendukung geolokasi.");
        return;
    }
    navigator.geolocation.getCurrentPosition(
        pos => runBuffer(L.latLng(pos.coords.latitude, pos.coords.longitude)),
        () => alert("Lokasi tidak dapat diambil. Izinkan akses lokasi di browser.")
    );
});

document.getElementById("btnBufferClear").addEventListener("click", () => {
    stopBufferPick();
    bufferLayer.clearLayers();
    document.getElementById("bufferTableBody").innerHTML = "";
    document.getElementById("bufferInfo").textContent = "Pilih titik untuk membuat buffer 1, 3, dan 5 km.";
});
// ---------- Informasi Rute (OSRM) ----------
const routeLayer = L.layerGroup().addTo(map);
const OSRM_URL = "https://router.project-osrm.org/route/v1/driving/";
let routeTargets = [];
let routeOrigin = null;
let routeDestIdx = -1;
let routePickMode = false;
let routeReq = 0; // penanda permintaan terbaru agar hasil lama tidak menimpa

function formatDurasi(sec) {
    const m = Math.max(1, Math.round(sec / 60));
    if (m < 60) return m + " menit";
    return Math.floor(m / 60) + " jam " + (m % 60) + " menit";
}

function stepText(step) {
    const m = step.maneuver || {};
    const mod = m.modifier || "";
    const arah = {
        "left": "kiri", "right": "kanan",
        "slight left": "sedikit ke kiri", "slight right": "sedikit ke kanan",
        "sharp left": "tajam ke kiri", "sharp right": "tajam ke kanan"
    };
    const jalan = step.name ? " ke " + step.name : "";
    switch (m.type) {
        case "depart": return "Mulai perjalanan" + (step.name ? " di " + step.name : "");
        case "arrive": return "Tiba di tujuan";
        case "roundabout":
        case "rotary": return "Masuk bundaran" + jalan;
        case "merge": return "Bergabung" + jalan;
        case "fork": return "Ambil percabangan " + (arah[mod] || "") + jalan;
        default:
            if (mod === "straight") return "Lurus" + jalan;
            if (mod === "uturn") return "Putar balik";
            if (arah[mod]) return "Belok " + arah[mod] + jalan;
            return "Lanjutkan" + jalan;
    }
}

function updateRoute() {
    const info = document.getElementById("routeInfo");
    const stepsBox = document.getElementById("routeSteps");
    const gmaps = document.getElementById("routeGmaps");
    routeLayer.clearLayers();
    stepsBox.innerHTML = "";
    gmaps.hidden = true;

    if (!routeOrigin && routeDestIdx < 0) {
        info.textContent = "Pilih titik awal dan tujuan untuk melihat rute.";
        return;
    }
    if (!routeOrigin) {
        info.textContent = "Tujuan: " + routeTargets[routeDestIdx].name + ". Sekarang pilih titik awal.";
        return;
    }
    if (routeDestIdx < 0) {
        info.textContent = "Titik awal sudah dipilih. Sekarang pilih tujuan.";
        L.circleMarker(routeOrigin, { radius: 8, color: "#166534", fillColor: "#22c55e", fillOpacity: 1 })
            .bindTooltip("Titik awal").addTo(routeLayer);
        return;
    }

    const dest = routeTargets[routeDestIdx];
    const myReq = ++routeReq;
    info.textContent = "Mencari rute...";

    const url = OSRM_URL + routeOrigin.lng + "," + routeOrigin.lat + ";" +
        dest.latlng.lng + "," + dest.latlng.lat +
        "?overview=full&geometries=geojson&steps=true";

    fetch(url)
        .then(r => r.json())
        .then(data => {
            if (myReq !== routeReq) return; // sudah ada permintaan yang lebih baru
            if (data.code !== "Ok" || !data.routes || !data.routes.length) {
                throw new Error(data.code || "Rute tidak ditemukan");
            }
            const route = data.routes[0];

            const line = L.geoJSON(route.geometry, {
                style: { color: "#2563eb", weight: 5, opacity: 0.85 }
            }).addTo(routeLayer);

            L.circleMarker(routeOrigin, { radius: 8, color: "#166534", fillColor: "#22c55e", fillOpacity: 1 })
                .bindTooltip("Titik awal").addTo(routeLayer);
            L.circleMarker(dest.latlng, { radius: 8, color: "#991b1b", fillColor: "#ef4444", fillOpacity: 1 })
                .bindTooltip("Tujuan: " + dest.name).addTo(routeLayer);

            info.textContent = "Rute ke " + dest.name + ": " + formatJarak(route.distance) +
                ", perkiraan " + formatDurasi(route.duration) + " (kendaraan).";

            (route.legs[0].steps || []).forEach(s => {
                const li = document.createElement("li");
                li.textContent = stepText(s) + (s.distance ? " (" + formatJarak(s.distance) + ")" : "");
                stepsBox.appendChild(li);
            });

            gmaps.href = "https://www.google.com/maps/dir/?api=1&origin=" +
                routeOrigin.lat + "," + routeOrigin.lng +
                "&destination=" + dest.latlng.lat + "," + dest.latlng.lng + "&travelmode=driving";
            gmaps.hidden = false;

            map.fitBounds(line.getBounds(), { padding: [40, 40] });
        })
        .catch(err => {
            if (myReq !== routeReq) return;
            console.error(err);
            info.textContent = "Rute tidak dapat dimuat (" + err.message + "). Periksa koneksi lalu coba lagi.";
        });
}

// Isi dropdown tujuan dari data
fetch(CONFIG.dataUrl)
    .then(r => r.json())
    .then(data => {
        routeTargets = (data.features || []).filter(isValidPoint).map(f => ({
            name: String(pick(f.properties, "Nama_Objek", "NAMA_OBJ") || "Tanpa nama"),
            kat: kategoriOf(f.properties),
            latlng: L.latLng(f.geometry.coordinates[1], f.geometry.coordinates[0])
        })).sort((a, b) => a.name.localeCompare(b.name, "id"));

        const sel = document.getElementById("routeDest");
        routeTargets.forEach((t, i) => {
            const o = document.createElement("option");
            o.value = String(i);
            o.textContent = t.name + " (" + t.kat + ")";
            sel.appendChild(o);
        });
    })
    .catch(err => console.error("Daftar tujuan rute gagal dimuat:", err));

// Tombol dan input
document.getElementById("btnRoutePick").addEventListener("click", () => {
    stopPickMode();
    bufferPickMode = false;
    routePickMode = true;
    map.getContainer().style.cursor = "crosshair";
    document.getElementById("routeInfo").textContent = "Klik titik awal di peta...";
});

// Batalkan mode pilih titik rute jika fitur lain mulai memilih titik
document.getElementById("btnPickPoint").addEventListener("click", () => { routePickMode = false; });
document.getElementById("btnBufferPick").addEventListener("click", () => { routePickMode = false; });

map.on("click", e => {
    if (!routePickMode) return;
    routePickMode = false;
    map.getContainer().style.cursor = "";
    routeOrigin = e.latlng;
    updateRoute();
});

document.getElementById("btnRouteMyLoc").addEventListener("click", () => {
    if (!navigator.geolocation) {
        alert("Browser tidak mendukung geolokasi.");
        return;
    }
    navigator.geolocation.getCurrentPosition(
        pos => { routeOrigin = L.latLng(pos.coords.latitude, pos.coords.longitude); updateRoute(); },
        () => alert("Lokasi tidak dapat diambil. Izinkan akses lokasi di browser.")
    );
});

document.getElementById("routeDest").addEventListener("change", e => {
    routeDestIdx = e.target.value === "" ? -1 : Number(e.target.value);
    updateRoute();
});

document.getElementById("btnRouteClear").addEventListener("click", () => {
    routePickMode = false;
    map.getContainer().style.cursor = "";
    routeOrigin = null;
    routeDestIdx = -1;
    routeReq++;
    document.getElementById("routeDest").value = "";
    updateRoute();
});

// Tombol "Rute ke sini" di setiap popup marker
map.on("popupopen", e => {
    const el = e.popup.getElement();
    if (!el || el.querySelector(".route-btn")) return;
    const box = el.querySelector(".popup");
    if (!box) return;

    const ll = e.popup.getLatLng();
    const idx = routeTargets.findIndex(t => map.distance(t.latlng, ll) < 3);
    if (idx < 0) return;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn route-btn";
    btn.textContent = "Rute ke sini";
    btn.addEventListener("click", () => {
        routeDestIdx = idx;
        document.getElementById("routeDest").value = String(idx);
        map.closePopup();
        if (panel.classList.contains("is-collapsed")) {   // buka panel di layar kecil
            panel.classList.remove("is-collapsed");
            toggle.setAttribute("aria-expanded", "true");
            setTimeout(() => map.invalidateSize(), 200);
        }
        updateRoute();
    });
    box.appendChild(btn);
    e.popup.update();
});


let chartSekolahInst = null;
let chartPariwisataInst = null;
let chartPerbandinganInst = null;

function updateDashboardCharts() {
    if (typeof Chart === "undefined") {
        console.error("Chart.js belum berhasil dimuat.");
        return;
    }

    const dataKecamatan = {};

    allFeatures.forEach(feature => {
        const p = feature.properties;
        const kategori = p._kat;
        const kecamatan = pick(p, "Kecamatan", "KECAMATAN") || "Tidak diketahui";

        if (!dataKecamatan[kecamatan]) {
            dataKecamatan[kecamatan] = {
                sekolah: 0,
                pariwisata: 0
            };
        }

        if (kategori === "Sekolah") {
            dataKecamatan[kecamatan].sekolah++;
        } else if (kategori === "Pariwisata") {
            dataKecamatan[kecamatan].pariwisata++;
        }
    });

    const labels = Object.keys(dataKecamatan).sort();

    const jumlahSekolah = labels.map(k => dataKecamatan[k].sekolah);
    const jumlahPariwisata = labels.map(k => dataKecamatan[k].pariwisata);

    // Hapus chart lama jika sudah ada
    if (chartSekolahInst) chartSekolahInst.destroy();
    if (chartPariwisataInst) chartPariwisataInst.destroy();
    if (chartPerbandinganInst) chartPerbandinganInst.destroy();

    const isDark = document.body.classList.contains("dark-mode");
    const textColor = isDark ? "#f8fafc" : "#334155";
    const gridColor = isDark ? "#334155" : "#e2e8f0";

    // Grafik sekolah berdasarkan kecamatan
    chartSekolahInst = new Chart(document.getElementById("chartSekolah"), {
        type: "bar",
        data: {
            labels,
            datasets: [{
                label: "Jumlah Sekolah",
                data: jumlahSekolah,
                backgroundColor: "#2563eb",
                borderRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { labels: { color: textColor, font: { family: "Plus Jakarta Sans", weight: "600" } } }
            },
            scales: {
                x: { ticks: { color: textColor }, grid: { color: gridColor } },
                y: { ticks: { color: textColor }, grid: { color: gridColor } }
            }
        }
    });

    // Grafik pariwisata berdasarkan kecamatan
    const doughnutColors = ["#f97316", "#06b6d4", "#10b981", "#8b5cf6", "#ec4899", "#3b82f6"];
    chartPariwisataInst = new Chart(document.getElementById("chartPariwisata"), {
        type: "doughnut",
        data: {
            labels,
            datasets: [{
                label: "Jumlah Pariwisata",
                data: jumlahPariwisata,
                backgroundColor: doughnutColors
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { labels: { color: textColor, font: { family: "Plus Jakarta Sans", weight: "600" } } }
            }
        }
    });

    // Grafik perbandingan
    chartPerbandinganInst = new Chart(document.getElementById("chartPerbandingan"), {
        type: "bar",
        data: {
            labels,
            datasets: [
                {
                    label: "Sekolah",
                    data: jumlahSekolah,
                    backgroundColor: "#2563eb",
                    borderRadius: 6
                },
                {
                    label: "Pariwisata",
                    data: jumlahPariwisata,
                    backgroundColor: "#f97316",
                    borderRadius: 6
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { labels: { color: textColor, font: { family: "Plus Jakarta Sans", weight: "600" } } }
            },
            scales: {
                x: { ticks: { color: textColor }, grid: { color: gridColor } },
                y: { ticks: { color: textColor }, grid: { color: gridColor } }
            }
        }
    });

    // Ranking kecamatan berdasarkan jumlah fasilitas
    const ranking = labels
        .map(k => ({
            nama: k,
            total: dataKecamatan[k].sekolah + dataKecamatan[k].pariwisata
        }))
        .sort((a, b) => b.total - a.total);

    const rankingElement = document.getElementById("rankingKecamatan");
    rankingElement.innerHTML = "";

    const maxTotal = ranking.length > 0 ? ranking[0].total : 1;

    ranking.forEach((item, index) => {
        const li = document.createElement("li");
        const pct = Math.round((item.total / maxTotal) * 100);

        let rankBadgeText = String(index + 1);
        if (index === 0) rankBadgeText = "🥇";
        else if (index === 1) rankBadgeText = "🥈";
        else if (index === 2) rankBadgeText = "🥉";

        li.innerHTML = `
            <div class="rank-badge">${rankBadgeText}</div>
            <div class="rank-info">
                <span>${escapeHtml(item.nama)}</span>
                <span class="rank-count">${item.total} Fasilitas</span>
            </div>
            <div style="position:absolute;left:0;bottom:0;top:0;width:${pct}%;background:rgba(37,99,235,0.07);z-index:1;pointer-events:none;border-radius:var(--radius-md);"></div>
        `;
        rankingElement.appendChild(li);
    });
}
// ---------- Filter Kecamatan ----------
function populateKecamatanFilter() {
    const sel = document.getElementById("kecFilter");
    if (!sel) return;
    const names = [...new Set(
        allFeatures
            .map(f => pick(f.properties, "Kecamatan", "KECAMATAN"))
            .filter(Boolean)
    )].sort((a, b) => a.localeCompare(b, "id"));

    sel.innerHTML = '<option value="Semua">Semua kecamatan</option>';
    names.forEach(n => {
        const o = document.createElement("option");
        o.value = n;
        o.textContent = n;
        sel.appendChild(o);
    });
}

const kecFilterEl = document.getElementById("kecFilter");
if (kecFilterEl) {
    kecFilterEl.addEventListener("change", e => {
        currentKecamatan = e.target.value;
        renderMarkers();

        const pts = allFeatures
            .filter(f => currentKecamatan === "Semua" ||
                pick(f.properties, "Kecamatan", "KECAMATAN") === currentKecamatan)
            .map(f => [f.geometry.coordinates[1], f.geometry.coordinates[0]]);
        if (pts.length) map.fitBounds(L.latLngBounds(pts), { padding: [30, 30], maxZoom: 16 });
    });
}

document.getElementById("resetView").addEventListener("click", () => {
    currentCategory = "Semua";
    currentKecamatan = "Semua";
    searchText = "";

    updateChipActiveState("Semua");

    // Reset pilihan kategori
    document.querySelectorAll('input[name="kategori"]').forEach(radio => {
        radio.checked = radio.value === "Semua";
    });

    // Reset pencarian
    const searchInp = document.getElementById("searchInput");
    if (searchInp) searchInp.value = "";
    const mapSearchInp = document.getElementById("mapSearchInput");
    if (mapSearchInp) mapSearchInp.value = "";

    // Reset filter kecamatan
    const kecSel = document.getElementById("kecFilter");
    if (kecSel) kecSel.value = "Semua";

    // Tampilkan kembali semua marker
    applyCategoryToMap();
    renderMarkers();

    // Kembali ke posisi awal
    if (homeBounds) {
        map.fitBounds(homeBounds, {
            padding: [30, 30]
        });
    } else {
        map.setView(CONFIG.center, CONFIG.zoom);
    }
});
/* =====================================
   DARK MODE WEBGIS
   ===================================== */

const darkModeToggle = document.getElementById("darkModeToggle");

function setDarkMode(enabled) {
    document.body.classList.toggle("dark-mode", enabled);

    if (darkModeToggle) {
        darkModeToggle.textContent = enabled ? "☀️" : "🌙";

        darkModeToggle.title = enabled
            ? "Aktifkan mode terang"
            : "Aktifkan mode gelap";
    }

    localStorage.setItem("darkMode", enabled ? "true" : "false");

    // Refresh chart text & grid colors on theme toggle
    if (allFeatures && allFeatures.length > 0) {
        updateDashboardCharts();
    }
}

if (darkModeToggle) {
    darkModeToggle.addEventListener("click", function () {
        const darkModeAktif =
            document.body.classList.contains("dark-mode");

        setDarkMode(!darkModeAktif);
    });
}

setDarkMode(localStorage.getItem("darkMode") === "true");
