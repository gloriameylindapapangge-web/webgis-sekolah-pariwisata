
/* =====================================================
   FITUR TAMBAHAN: PRINT MAP
   File: js/print-map.js
   Tidak mengganti kode utama WebGIS.
   ===================================================== */

(function () {
    "use strict";

    // Membuat panel cetak peta
    function createPrintPanel() {
        const sidePanel = document.getElementById("sidePanel");

        if (!sidePanel || document.getElementById("printMapCard")) {
            return;
        }

        const card = document.createElement("section");
        card.id = "printMapCard";
        card.className = "card";

        const title = document.createElement("h2");
        title.textContent = "Cetak Peta";

        const description = document.createElement("p");
        description.textContent =
            "Cetak tampilan peta WebGIS atau simpan melalui Print to PDF.";

        const button = document.createElement("button");
        button.type = "button";
        button.className = "btn";
        button.style.width = "100%";
        button.textContent = "🖨️ Cetak Peta";

        button.addEventListener("click", printMap);

        const info = document.createElement("p");
        info.id = "printMapInfo";
        info.textContent =
            "Peta akan dicetak sesuai tampilan yang sedang aktif.";
        info.style.fontSize = "12px";
        info.style.marginTop = "8px";

        card.appendChild(title);
        card.appendChild(description);
        card.appendChild(button);
        card.appendChild(info);

        sidePanel.appendChild(card);
    }

    // Menyiapkan tampilan khusus untuk pencetakan
    function printMap() {
        const mapElement = document.getElementById("map");
        const info = document.getElementById("printMapInfo");

        if (!mapElement) {
            alert("Peta tidak ditemukan.");
            return;
        }

        if (typeof map !== "undefined") {
            map.invalidateSize();
        }

        // Menghindari penambahan style berulang
        let printStyle = document.getElementById("printMapStyle");

        if (!printStyle) {
            printStyle = document.createElement("style");
            printStyle.id = "printMapStyle";

            printStyle.textContent = `
                @media print {

                    @page {
                        size: landscape;
                        margin: 10mm;
                    }

                    body * {
                        visibility: hidden !important;
                    }

                    #map,
                    #map * {
                        visibility: visible !important;
                    }

                    #map {
                        position: fixed !important;
                        top: 0 !important;
                        left: 0 !important;
                        width: 100% !important;
                        height: 180mm !important;
                        z-index: 999999 !important;
                        background: white !important;
                    }

                    .leaflet-control-zoom,
                    .leaflet-control-fullscreen {
                        display: none !important;
                    }
                }
            `;

            document.head.appendChild(printStyle);
        }

        if (info) {
            info.textContent = "Membuka pengaturan cetak...";
        }

        // Menunggu peta siap sebelum mencetak
        setTimeout(function () {
            if (typeof map !== "undefined") {
                map.invalidateSize();
            }

            window.print();
        }, 500);
    }

    // Mengembalikan tampilan setelah proses cetak
    window.addEventListener("afterprint", function () {
        const printStyle = document.getElementById("printMapStyle");
        const info = document.getElementById("printMapInfo");

        if (printStyle) {
            printStyle.remove();
        }

        if (typeof map !== "undefined") {
            map.invalidateSize();
        }

        if (info) {
            info.textContent =
                "Peta siap dicetak kembali.";
        }
    });

    // Menjalankan setelah halaman selesai dimuat
    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            createPrintPanel
        );
    } else {
        createPrintPanel();
    }

})();
