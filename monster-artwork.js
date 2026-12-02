// Pemetaan aset gambar lokal monster Monster Hunter: World & Iceborne.
//
// ATURAN PENTING:
// - Kartu & detail monster HANYA memakai gambar monster. Gambar armor tidak lagi dipakai
//   sebagai pengganti (itulah penyebab gambar armor "menimpa" kartu monster sebelumnya).
// - Jika file belum ada, tampil placeholder bergaya emblem berisi inisial monster.
// - Untuk menambah gambar: simpan file di assets/monsters/ dengan nama slug,
//   mis. "Kulve Taroth" -> assets/monsters/kulve-taroth.png, otomatis terpakai.
//
// Monster dari mhw-db.com yang BELUM punya file gambar (tambahkan bila ada):
//   jyuratodus, behemoth, deviljho, dodogama, kirin, kulve-taroth, lavasioth,
//   odogaron, radobaan, rathian, tzitzi-ya-ku, xeno-jiiva, zorah-magdaros,
//   leshen, safi-jiiva, namielle
(function () {
    // Varian/subspecies yang (sementara) meminjam gambar bentuk dasarnya
    const SHARED_ART = {
        "Azure Rathalos": "Rathalos",
        "Silver Rathalos": "Rathalos",
        "Pink Rathian": "Rathian",
        "Gold Rathian": "Rathian",
        "Black Diablos": "Diablos",
        "Stygian Zinogre": "Zinogre",
        "Ancient Leshen": "Leshen",
        "Fulgur Anjanath": "Anjanath",
        "Frostfang Barioth": "Barioth",
        "Seething Bazelgeuse": "Bazelgeuse",
        "Raging Brachydios": "Brachydios",
        "Acidic Glavenus": "Glavenus",
        "Shrieking Legiana": "Legiana",
        "Ruiner Nergigante": "Nergigante",
        "Nightshade Paolumu": "Paolumu",
        "Coral Pukei-Pukei": "Pukei-Pukei",
        "Furious Rajang": "Rajang",
        "Brute Tigrex": "Tigrex",
        "Blackveil Vaal Hazak": "Vaal Hazak",
        "Scarred Yian Garuga": "Yian Garuga",
        "Savage Deviljho": "Deviljho",
        "Ebony Odogaron": "Odogaron"
    };

    // Nama file yang tidak mengikuti pola slug standar
    const FILE_OVERRIDES = {
        "Kushala Daora": "assets/monsters/kushala-daora.webp"
    };

    function slugify(name) {
        return name
            .toLowerCase()
            .replace(/'/g, "-")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "");
    }

    function escapeXml(str) {
        return String(str).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]));
    }

    /**
     * Mengembalikan info gambar monster.
     * @returns {{src: string, sharedFrom: string|null}}
     */
    window.getMonsterArtwork = function (monsterName) {
        if (!monsterName) return { src: window.getMonsterPlaceholder(""), sharedFrom: null };
        const baseName = SHARED_ART[monsterName] || monsterName;
        const src = FILE_OVERRIDES[baseName] || `assets/monsters/${slugify(baseName)}.png`;
        return { src, sharedFrom: baseName !== monsterName ? baseName : null };
    };

    /** Placeholder emblem dengan inisial monster (dipakai bila file gambar tidak ditemukan) */
    window.getMonsterPlaceholder = function (monsterName) {
        const initials = (monsterName || "?")
            .replace(/[^A-Za-z\s-]/g, "")
            .split(/[\s-]+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((w) => w[0].toUpperCase())
            .join("") || "?";

        const svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 200">
  <defs>
    <radialGradient id="g" cx="50%" cy="55%" r="55%">
      <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#f59e0b" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="240" height="200" fill="url(#g)"/>
  <polygon points="120,28 176,60 176,124 120,156 64,124 64,60" fill="#1c1917" fill-opacity="0.75" stroke="#d97706" stroke-opacity="0.55" stroke-width="2.5"/>
  <polygon points="120,40 165,66 165,118 120,144 75,118 75,66" fill="none" stroke="#fbbf24" stroke-opacity="0.22" stroke-width="1.2"/>
  <text x="120" y="104" text-anchor="middle" fill="#fcd34d" font-family="Trebuchet MS, sans-serif" font-size="34" font-weight="900" letter-spacing="2">${escapeXml(initials)}</text>
  <text x="120" y="180" text-anchor="middle" fill="#a8a29e" font-family="Trebuchet MS, sans-serif" font-size="10" font-weight="700" letter-spacing="2.5">ARTWORK NOT YET IN ARCHIVE</text>
</svg>`;
        return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
    };

    /**
     * Pasang gambar monster ke elemen <img> dengan fallback placeholder yang aman
     * (tidak pernah memakai gambar armor).
     */
    window.applyMonsterImage = function (imgEl, monsterName) {
        const art = window.getMonsterArtwork(monsterName);
        imgEl.dataset.fallback = "0";
        imgEl.classList.remove("is-placeholder");
        imgEl.onerror = () => {
            if (imgEl.dataset.fallback === "1") return;
            imgEl.dataset.fallback = "1";
            imgEl.classList.add("is-placeholder");
            imgEl.src = window.getMonsterPlaceholder(monsterName);
        };
        imgEl.src = art.src;
        imgEl.alt = monsterName;
        return art;
    };
})();
