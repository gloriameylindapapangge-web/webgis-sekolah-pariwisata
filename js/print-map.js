
/* =====================================================
   FITUR TAMBAHAN: PRINT MAP
   File: js/print-map.js
   Cetak peta dalam satu halaman A4 Landscape.
   ===================================================== */

(function () {
    "use strict";

    let mapElement = null;
    let originalParent = null;
    let placeholder = null;
    let originalStyle = null;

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

    // Membuat tampilan khusus pencetakan
    function printMap() {
        mapElement = document.getElementById("map");
        const info = document.getElementById("printMapInfo");

        if (!mapElement) {
            alert("Peta tidak ditemukan.");
            return;
        }

        // Menyimpan posisi asli peta
        originalParent = mapElement.parentNode;
        originalStyle = mapElement.getAttribute("style");

        placeholder = document.createComment("Posisi asli peta");

        originalParent.insertBefore(placeholder, mapElement);

        // Memindahkan peta langsung ke body
        document.body.appendChild(mapElement);

        // Membuat CSS khusus pencetakan
        let printStyle = document.getElementById("printMapStyle");

        if (!printStyle) {
            printStyle = document.createElement("style");
            printStyle.id = "printMapStyle";

            printStyle.textContent = `
                @media print {

                    @page {
                        size: A4 landscape;
                        margin: 0;
                    }

                    html, body {
                        width: 297mm !important;
                        height: 210mm !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        overflow: hidden !important;
                    }

                    body {
                        display: flex !important;
                        align-items: center !important;
                        justify-content: center !important;
                    }

                    body > *:not(#map) {
                        display: none !important;
                    }

                    body > #map {
                        display: block !important;
                        position: relative !important;
                        width: 277mm !important;
                        height: 190mm !important;
                        margin: 0 auto !important;
                        padding: 0 !important;
                        overflow: hidden !important;
                        background: white !important;
                        visibility: visible !important;
                        page-break-inside: avoid !important;
                        break-inside: avoid !important;
                    }

                    #map * {
                        visibility: visible !important;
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
            info.textContent = "Menyiapkan peta untuk dicetak...";
        }

        // Memperbarui ukuran peta
        setTimeout(function () {

            if (typeof map !== "undefined") {
                map.invalidateSize();
            }

            window.print();

        }, 700);
    }

    // Mengembalikan peta ke posisi semula
    function restoreMap() {

        if (mapElement && placeholder && placeholder.parentNode) {

            placeholder.parentNode.insertBefore(
                mapElement,
                placeholder
            );

            placeholder.remove();
        }

        // Mengembalikan style asli
        if (mapElement) {

            if (originalStyle === null) {
                mapElement.removeAttribute("style");
            } else {
                mapElement.setAttribute("style", originalStyle);
            }
        }

        const printStyle = document.getElementById("printMapStyle");

        if (printStyle) {
            printStyle.remove();
        }

        if (typeof map !== "undefined") {
            map.invalidateSize();
        }

        const info = document.getElementById("printMapInfo");

        if (info) {
            info.textContent = "Peta siap dicetak kembali.";
        }

        mapElement = null;
        originalParent = null;
        placeholder = null;
        originalStyle = null;
    }

    // Mengembalikan tampilan setelah pencetakan
    window.addEventListener("afterprint", restoreMap);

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
