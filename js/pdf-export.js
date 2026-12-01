
/* =====================================================
   FITUR TAMBAHAN: DOWNLOAD PETA PDF
   File: js/pdf-export.js
   Tidak mengganti kode utama WebGIS.
   ===================================================== */

(function () {
    "use strict";

    // Membuat panel PDF pada sidebar
    function createPdfPanel() {
        const sidePanel = document.getElementById("sidePanel");

        if (!sidePanel || document.getElementById("pdfExportCard")) {
            return;
        }

        const card = document.createElement("section");
        card.id = "pdfExportCard";
        card.className = "card";

        const title = document.createElement("h2");
        title.textContent = "Download Peta PDF";

        const description = document.createElement("p");
        description.textContent =
            "Simpan tampilan peta WebGIS ke dalam dokumen PDF.";

        const button = document.createElement("button");
        button.type = "button";
        button.className = "btn";
        button.textContent = "📄 Download Peta PDF";
        button.style.width = "100%";

        button.addEventListener("click", downloadMapPDF);

        const info = document.createElement("p");
        info.id = "pdfExportInfo";
        info.textContent =
            "Peta akan disimpan sesuai tampilan yang sedang aktif.";
        info.style.fontSize = "12px";
        info.style.marginTop = "8px";

        card.appendChild(title);
        card.appendChild(description);
        card.appendChild(button);
        card.appendChild(info);

        sidePanel.appendChild(card);
    }

    // Mengunduh tampilan peta menjadi PDF
    async function downloadMapPDF() {
        const mapElement = document.getElementById("map");
        const button = document.querySelector(
            "#pdfExportCard button"
        );
        const info = document.getElementById("pdfExportInfo");

        if (!mapElement) {
            alert("Peta tidak ditemukan.");
            return;
        }

        if (
            typeof html2canvas === "undefined" ||
            typeof window.jspdf === "undefined"
        ) {
            alert("Library PDF belum berhasil dimuat.");
            return;
        }

        if (button) {
            button.disabled = true;
            button.textContent = "Sedang membuat PDF...";
        }

        if (info) {
            info.textContent = "Mohon tunggu, peta sedang diproses.";
        }

        try {
            // Memperbarui ukuran peta sebelum mengambil gambar
            if (typeof map !== "undefined") {
                map.invalidateSize();
            }

            // Memberi waktu untuk memuat tampilan peta
            await new Promise(resolve => setTimeout(resolve, 1200));

            // Mengambil gambar dari area peta
            const canvas = await html2canvas(mapElement, {
                useCORS: true,
                allowTaint: false,
                backgroundColor: "#ffffff",
                scale: 2,
                logging: false
            });

            const imageData = canvas.toDataURL("image/png");

            // Membuat dokumen PDF ukuran A4 landscape
            const { jsPDF } = window.jspdf;

            const pdf = new jsPDF({
                orientation: "landscape",
                unit: "mm",
                format: "a4"
            });

            const pageWidth = 297;
            const pageHeight = 210;
            const margin = 10;

            // Judul dokumen
            pdf.setFont("helvetica", "bold");
            pdf.setFontSize(16);
            pdf.text(
                "PETA WEBGIS SEKOLAH DAN PARIWISATA",
                margin,
                12
            );

            pdf.setFont("helvetica", "normal");
            pdf.setFontSize(9);

            const tanggal = new Date().toLocaleDateString("id-ID");

            pdf.text(
                "Kota Kotamobagu, Sulawesi Utara | " + tanggal,
                margin,
                18
            );

            // Menyesuaikan gambar agar muat pada halaman PDF
            const maxWidth = pageWidth - (margin * 2);
            const maxHeight = pageHeight - 35;

            let imageWidth = maxWidth;
            let imageHeight =
                (canvas.height / canvas.width) * imageWidth;

            if (imageHeight > maxHeight) {
                imageHeight = maxHeight;
                imageWidth =
                    (canvas.width / canvas.height) * imageHeight;
            }

            const x = (pageWidth - imageWidth) / 2;
            const y = 24;

            pdf.addImage(
                imageData,
                "PNG",
                x,
                y,
                imageWidth,
                imageHeight,
                undefined,
                "FAST"
            );

            // Keterangan sumber peta
            pdf.setFontSize(8);
            pdf.text(
                "WebGIS Sekolah dan Pariwisata - Kelompok 4",
                margin,
                pageHeight - 5
            );

            // Mengunduh file
            pdf.save(
                "Peta_WebGIS_Kotamobagu_" +
                new Date().toISOString().slice(0, 10) +
                ".pdf"
            );

            if (info) {
                info.textContent = "Peta PDF berhasil dibuat.";
            }

        } catch (error) {
            console.error("Gagal membuat PDF:", error);

            alert(
                "Peta PDF gagal dibuat. Periksa koneksi internet " +
                "atau pemuatan gambar peta, lalu coba kembali."
            );

            if (info) {
                info.textContent = "Gagal membuat PDF. Silakan coba kembali.";
            }

        } finally {
            if (button) {
                button.disabled = false;
                button.textContent = "📄 Download Peta PDF";
            }
        }
    }

    // Menjalankan setelah halaman selesai dimuat
    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            createPdfPanel
        );
    } else {
        createPdfPanel();
    }

})();
