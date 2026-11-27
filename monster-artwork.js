// Pemetaan aset gambar lokal monster Monster Hunter: World & Iceborne
// Mencakup monster dasar serta seluruh Subspecies dan Variant yang memakai gambar versi dasarnya
window.monsterArtwork = {
    // Anjanath
    "Anjanath": "assets/monsters/anjanath.png",
    "Fulgur Anjanath": "assets/monsters/anjanath.png",

    // Barioth
    "Barioth": "assets/monsters/barioth.png",
    "Frostfang Barioth": "assets/monsters/barioth.png",

    // Barroth
    "Barroth": "assets/monsters/barroth.png",

    // Bazelgeuse
    "Bazelgeuse": "assets/monsters/bazelgeuse.png",
    "Seething Bazelgeuse": "assets/monsters/bazelgeuse.png",

    // Beotodus
    "Beotodus": "assets/monsters/beotodus.png",

    // Brachydios
    "Brachydios": "assets/monsters/brachydios.png",
    "Raging Brachydios": "assets/monsters/brachydios.png",

    // Diablos
    "Diablos": "assets/monsters/diablos.png",
    "Black Diablos": "assets/monsters/diablos.png",

    // Glavenus
    "Glavenus": "assets/monsters/glavenus.png",
    "Acidic Glavenus": "assets/monsters/glavenus.png",

    // Great Girros & Great Jagras
    "Great Girros": "assets/monsters/great-girros.png",
    "Great Jagras": "assets/monsters/great-jagras.png",

    // Kulu-Ya-Ku & Kushala Daora
    "Kulu-Ya-Ku": "assets/monsters/kulu-ya-ku.png",
    "Kushala Daora": "assets/monsters/kushala-daora.webp",

    // Legiana
    "Legiana": "assets/monsters/legiana.png",
    "Shrieking Legiana": "assets/monsters/legiana.png",

    // Lunastra & Nargacuga
    "Lunastra": "assets/monsters/lunastra.png",
    "Nargacuga": "assets/monsters/nargacuga.png",

    // Nergigante
    "Nergigante": "assets/monsters/nergigante.png",
    "Ruiner Nergigante": "assets/monsters/nergigante.png",

    // Paolumu
    "Paolumu": "assets/monsters/paolumu.png",
    "Nightshade Paolumu": "assets/monsters/paolumu.png",

    // Pukei-Pukei
    "Pukei-Pukei": "assets/monsters/pukei-pukei.png",
    "Coral Pukei-Pukei": "assets/monsters/pukei-pukei.png",

    // Rajang
    "Rajang": "assets/monsters/rajang.png",
    "Furious Rajang": "assets/monsters/rajang.png",

    // Rathalos
    "Rathalos": "assets/monsters/rathalos.png",
    "Azure Rathalos": "assets/monsters/rathalos.png",
    "Silver Rathalos": "assets/monsters/rathalos.png",

    // Teostra
    "Teostra": "assets/monsters/teostra.png",

    // Tigrex
    "Tigrex": "assets/monsters/tigrex.png",
    "Brute Tigrex": "assets/monsters/tigrex.png",

    // Tobi-Kadachi (Viper sudah memiliki file gambar terpisah)
    "Tobi-Kadachi": "assets/monsters/tobi-kadachi.png",
    "Viper Tobi-Kadachi": "assets/monsters/viper-tobi-kadachi.png",

    // Uragaan
    "Uragaan": "assets/monsters/uragaan.png",

    // Vaal Hazak
    "Vaal Hazak": "assets/monsters/vaal-hazak.png",
    "Blackveil Vaal Hazak": "assets/monsters/vaal-hazak.png",

    // Velkhana
    "Velkhana": "assets/monsters/velkhana.png",

    // Yian Garuga
    "Yian Garuga": "assets/monsters/yian-garuga.png",
    "Scarred Yian Garuga": "assets/monsters/yian-garuga.png",

    // Zinogre
    "Zinogre": "assets/monsters/zinogre.png",
    "Stygian Zinogre": "assets/monsters/zinogre.png",

        // Monster tambahan
    "Behemoth": "assets/monsters/behemoth.png",
    "Deviljho": "assets/monsters/deviljho.png",
    "Dodogama": "assets/monsters/dodogama.png",
    "Jyuratodus": "assets/monsters/jyuratodus.png",
    "Kirin": "assets/monsters/kirin.png",
    "Kulve Taroth": "assets/monsters/kulve-taroth.png",
    "Lavasioth": "assets/monsters/lavasioth.png",
    "Leshen": "assets/monsters/leshen.png",
    "Ancient Leshen": "assets/monsters/leshen.png",
    "Namielle": "assets/monsters/namielle.png",
    "Odogaron": "assets/monsters/odogaron.png",
    "Rathian": "assets/monsters/rathian.png",
    "Pink Rathian": "assets/monsters/rathian.png",
    "Radobaan": "assets/monsters/radobaan.png",
    "Safi'jiiva": "assets/monsters/safi-jiiva.png",
    "Tzitzi-Ya-Ku": "assets/monsters/tzitzi-ya-ku.png",
    "Xeno'jiiva": "assets/monsters/xeno-jiiva.png",
    "Zorah Magdaros": "assets/monsters/zorah-magdaros.png"
};

// SVG Emblem Fallback jika monster MHW:I belum memiliki file PNG di folder assets/monsters/
window.MONSTER_PLACEHOLDER_SVG = "data:image/svg+xml;utf8," + encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" fill="none">
  <rect width="200" height="200" fill="none"/>
  <polygon points="100,22 168,61 168,139 100,178 32,139 32,61" stroke="#d97706" stroke-width="3" stroke-opacity="0.45" fill="#1c1917" fill-opacity="0.6"/>
  <polygon points="100,36 154,68 154,132 100,164 46,132 46,68" stroke="#f59e0b" stroke-width="1.5" stroke-opacity="0.25" fill="none"/>
  <path d="M72 118 L100 66 L128 118 L100 105 Z" fill="#f59e0b" fill-opacity="0.25" stroke="#fbbf24" stroke-width="2"/>
  <circle cx="100" cy="134" r="6" fill="#fbbf24" fill-opacity="0.6"/>
  <text x="100" y="154" text-anchor="middle" fill="#a8a29e" font-family="sans-serif" font-size="9" font-weight="bold" letter-spacing="2">GUILD ARCHIVE</text>
</svg>
`);

window.getMonsterArtwork = function (monsterName) {
    if (!monsterName) return window.MONSTER_PLACEHOLDER_SVG;

    if (window.monsterArtwork[monsterName]) {
        return window.monsterArtwork[monsterName];
    }

    // Fallback otomatis berdasarkan akhiran nama monster dasar
    const baseMatch = Object.keys(window.monsterArtwork).find((baseName) =>
        monsterName.toLowerCase().endsWith(" " + baseName.toLowerCase())
    );
    if (baseMatch) {
        return window.monsterArtwork[baseMatch];
    }

    const slug = monsterName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    return `assets/monsters/${slug}.png`;
};
