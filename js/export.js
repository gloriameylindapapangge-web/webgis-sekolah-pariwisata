
/* =====================================================
   FITUR TAMBAHAN: EXPORT DATA WEBGIS
   File: js/export.js
   Tidak mengganti atau menghapus kode utama.
   ===================================================== */

(function () {
    "use strict";

    // Membuat panel ekspor secara otomatis
    function createExportPanel() {
        const sidePanel = document.getElementById("sidePanel");

        if (!sidePanel || document.getElementById("exportToolsCard")) {
            return;
        }

        const card = document.createElement("section");
        card.id = "exportToolsCard";
        card.className = "card";

        const title = document.createElement("h2");
        title.textContent = "Export Data";

        const description = document.createElement("p");
        description.textContent =
            "Unduh data sekolah dan pariwisata dalam format Excel atau CSV.";

        const excelButton = document.createElement("button");
        excelButton.type = "button";
        excelButton.className = "btn";
        excelButton.textContent = "📊 Download Excel (.xlsx)";
        excelButton.style.marginBottom = "8px";
        excelButton.style.width = "100%";
        excelButton.addEventListener("click", exportExcel);

        const csvButton = document.createElement("button");
        csvButton.type = "button";
        csvButton.className = "btn";
        csvButton.textContent = "📄 Download CSV (.csv)";
        csvButton.style.width = "100%";
        csvButton.addEventListener("click", exportCSV);

        const info = document.createElement("p");
        info.id = "exportInfo";
        info.textContent = "Data yang diunduh mengikuti filter aktif.";
        info.style.fontSize = "12px";

        card.appendChild(title);
        card.appendChild(description);
        card.appendChild(excelButton);
        card.appendChild(csvButton);
        card.appendChild(info);

        sidePanel.appendChild(card);
    }

    // Mengambil data sesuai filter yang sedang digunakan
    function getExportData() {
        if (!Array.isArray(allFeatures) || allFeatures.length === 0) {
            alert("Data belum tersedia. Silakan tunggu sampai peta selesai dimuat.");
            return [];
        }

        const query = searchText.trim().toLowerCase();

        const filtered = allFeatures.filter(feature => {
            const p = feature.properties || {};

            const matchCategory =
                currentCategory === "Semua" ||
                p._kat === currentCategory;

            const nama = String(
                pick(p, "Nama_Objek", "NAMA_OBJ") || ""
            ).toLowerCase();

            const matchSearch =
                query === "" || nama.includes(query);

            const kecamatan = String(
                pick(p, "Kecamatan", "KECAMATAN") || ""
            ).trim();

            const matchKecamatan =
                currentKecamatan === "Semua" ||
                kecamatan === currentKecamatan;

            return matchCategory && matchSearch && matchKecamatan;
        });

        if (filtered.length === 0) {
            alert("Tidak ada data yang sesuai dengan filter.");
            return [];
        }

        // Menggabungkan seluruh nama kolom yang tersedia
        const columns = new Set();

        filtered.forEach(feature => {
            Object.keys(feature.properties || {}).forEach(key => {
                if (key !== "_kat") {
                    columns.add(key);
                }
            });
        });

        const propertyColumns = [...columns];

        return filtered.map((feature, index) => {
            const p = feature.properties || {};
            const coordinates = feature.geometry.coordinates;

            const row = {
                "No": index + 1,
                "Kategori Tampilan": p._kat || "Lainnya"
            };

            propertyColumns.forEach(key => {
                const value = p[key];

                row[key] =
                    value === null || value === undefined
                        ? ""
                        : typeof value === "object"
                            ? JSON.stringify(value)
                            : value;
            });

            row["Longitude"] = coordinates[0];
            row["Latitude"] = coordinates[1];

            return row;
        });
    }

    // Nama file berdasarkan tanggal
    function getFileName(extension) {
        const date = new Date().toISOString().slice(0, 10);

        return "Data_WebGIS_Kotamobagu_" + date + "." + extension;
    }

    // Ekspor Excel
    function exportExcel() {
        const data = getExportData();

        if (!data.length) return;

        if (typeof XLSX === "undefined") {
            alert("Library Excel belum berhasil dimuat.");
            return;
        }

        const worksheet = XLSX.utils.json_to_sheet(data);

        worksheet["!cols"] = Object.keys(data[0]).map(key => ({
            wch: Math.max(key.length + 3, 15)
        }));

        const workbook = XLSX.utils.book_new();

        XLSX.utils.book_append_sheet(
            workbook,
            worksheet,
            "Data WebGIS"
        );

        XLSX.writeFile(
            workbook,
            getFileName("xlsx")
        );

        updateExportInfo(data.length, "Excel");
    }

    // Ekspor CSV
    function exportCSV() {
        const data = getExportData();

        if (!data.length) return;

        const columns = Object.keys(data[0]);

        function escapeCSV(value) {
            let text = String(value ?? "");

            // Mencegah formula spreadsheet dijalankan
            if (/^[=+\-@\t\r]/.test(text)) {
                text = "'" + text;
            }

            return '"' + text.replace(/"/g, '""') + '"';
        }

        const rows = [
            columns.map(escapeCSV).join(","),
            ...data.map(row =>
                columns.map(key => escapeCSV(row[key])).join(",")
            )
        ];

        const csvContent = "\uFEFF" + rows.join("\r\n");

        const blob = new Blob(
            [csvContent],
            { type: "text/csv;charset=utf-8;" }
        );

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = getFileName("csv");

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(url);

        updateExportInfo(data.length, "CSV");
    }

    // Menampilkan informasi hasil ekspor
    function updateExportInfo(total, format) {
        const info = document.getElementById("exportInfo");

        if (info) {
            info.textContent =
                total + " objek berhasil disiapkan untuk ekspor " + format + ".";
        }
    }

    // Menjalankan setelah halaman siap
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", createExportPanel);
    } else {
        createExportPanel();
    }

})();
