/**
 * MHWService - Mengambil dan menormalisasi data Monster Hunter: World & Iceborne
 * dari REST API https://mhw-db.com dengan cache localStorage.
 *
 * Catatan data mhw-db.com:
 * - Drop rate hanya tersedia untuk sebagian kecil monster, dan hanya Low & High Rank.
 * - Armor Master Rank tidak punya gambar di API.
 * Karena itu UI menampilkan status "data belum tersedia" secara jelas, bukan tabel kosong.
 */
(function () {
    const BASE_URL = "https://mhw-db.com";
    const CACHE_KEY = "mhwi_kompendium_data_v5"; // naikkan versi bila struktur data berubah
    const CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 hari
    const FETCH_TIMEOUT_MS = 60 * 1000; // armor/sets berukuran besar, beri waktu 60 detik untuk koneksi lambat
    const RANKS = ["low", "high", "master"];

    const ELEMENT_TYPES = new Set(["fire", "water", "thunder", "ice", "dragon"]);
    const STATUS_TYPES = new Set(["poison", "sleep", "paralysis", "blast", "stun"]);

    /**
     * Nama "keluarga" armor untuk tiap monster.
     * Nama set di API = keluarga + varian (Alpha/Beta/Gamma, dengan "+" untuk Master Rank),
     * mis. "Rathalos Alpha +" -> keluarga "Rathalos".
     * Pencocokan dilakukan secara PERSIS terhadap nama keluarga supaya
     * "Diablos" tidak ikut mengambil "Diablos Nero", dan "Kadachi" tidak mengambil "Viper Kadachi".
     * Monster yang tidak ada di daftar ini memakai namanya sendiri sebagai nama keluarga.
     */
    const ARMOR_FAMILIES = {
        "Great Jagras": ["Jagras"],
        "Kulu-Ya-Ku": ["Kulu", "Kulu-Ya-Ku Head"],
        "Pukei-Pukei": ["Pukei"],
        "Coral Pukei-Pukei": ["Coral Pukei"],
        "Jyuratodus": ["Jyura"],
        "Tobi-Kadachi": ["Kadachi"],
        "Viper Tobi-Kadachi": ["Viper Kadachi"],
        "Anjanath": ["Anja"],
        "Fulgur Anjanath": ["Fulgur Anja"],
        "Azure Rathalos": ["Rath Soul", "Azure Starlord"],
        "Silver Rathalos": ["Silver Sol"],
        "Pink Rathian": ["Rath Heart"],
        "Gold Rathian": ["Golden Lune"],
        "Bazelgeuse": ["Bazel"],
        "Seething Bazelgeuse": ["Seething Bazel"],
        "Behemoth": ["Drachen"],
        "Savage Deviljho": ["Savage Jho"],
        "Black Diablos": ["Diablos Nero"],
        "Great Girros": ["Girros"],
        "Kushala Daora": ["Kushala"],
        "Paolumu": ["Lumu"],
        "Nightshade Paolumu": ["Lumu Phantasm"],
        "Radobaan": ["Baan"],
        "Tzitzi-Ya-Ku": ["Tzitzi"],
        "Zorah Magdaros": ["Zorah"],
        "Leshen": ["Geralt"],
        "Ancient Leshen": ["Ciri"],
        "Stygian Zinogre": ["Stygian Zin"],
        "Ruiner Nergigante": ["Ruiner Nergi"],
        "Blackveil Vaal Hazak": ["Blackveil Hazak"],
        "Shrieking Legiana": ["Shrieking Legia"],
        "Raging Brachydios": ["Raging Brachy"],
        "Beotodus": ["Beo"],
        "Banbaro": ["Banbaro"],
        "Ebony Odogaron": ["Death Garon"]
    };

    const METHOD_LABELS = {
        carve: "Carve",
        reward: "Quest Reward",
        capture: "Capture Reward",
        wound: "Wound / Part Break",
        "broken part": "Part Break",
        track: "Tracks",
        investigation: "Investigation",
        palico: "Palico Bonus",
        plunderblade: "Plunderblade",
        shiny: "Shiny Drop"
    };

    const PIECE_ORDER = { Head: 0, Chest: 1, Gloves: 2, Waist: 3, Legs: 4 };

    function capitalize(str) {
        if (!str) return "";
        return str.charAt(0).toUpperCase() + str.slice(1);
    }

    function titleCase(str) {
        return (str || "")
            .toLowerCase()
            .split(/\s+/)
            .map(capitalize)
            .join(" ");
    }

    /** "Rathalos Alpha +" -> { family: "Rathalos", variant: "Alpha +" } */
    function splitSetName(name) {
        const match = (name || "").match(/^(.*?)\s*(Alpha|Beta|Gamma)?\s*(\+)?$/);
        const family = (match && match[1] ? match[1] : name).trim();
        const variant = [match && match[2], match && match[3]].filter(Boolean).join(" ");
        return { family, variant: variant || "Base" };
    }

    /**
     * Mengelompokkan material drop ke Low / High / Master Rank.
     * Nilai type & subtype di API tidak konsisten huruf besarnya ("carve|Body" vs "carve|body"),
     * jadi dinormalisasi dulu sebelum dedupe & pengelompokan.
     */
    function groupDropsByRank(rewards = []) {
        const grouped = { low: [], high: [], master: [] };
        const seen = new Set();

        rewards.forEach((reward) => {
            const item = reward.item;
            if (!item) return;

            (reward.conditions || []).forEach((cond) => {
                const rank = (cond.rank || "").toLowerCase();
                if (!grouped[rank]) return;

                const typeKey = (cond.type || "reward").toLowerCase();
                const subtype = cond.subtype ? titleCase(cond.subtype) : null;
                const chance = typeof cond.chance === "number" ? cond.chance : 0;
                const quantity = cond.quantity || 1;

                const dedupeKey = `${rank}|${item.id}|${typeKey}|${subtype}|${quantity}|${chance}`;
                if (seen.has(dedupeKey)) return;
                seen.add(dedupeKey);

                grouped[rank].push({
                    itemId: item.id,
                    itemName: item.name,
                    rarity: item.rarity || 1,
                    type: typeKey,
                    methodLabel: METHOD_LABELS[typeKey] || titleCase(typeKey),
                    subtype,
                    quantity,
                    chance
                });
            });
        });

        RANKS.forEach((rank) => {
            grouped[rank].sort((a, b) => b.chance - a.chance || b.rarity - a.rarity);
        });

        return grouped;
    }

    function formatWeaknesses(rawWeaknesses = []) {
        const elemental = [];
        const status = [];

        rawWeaknesses.forEach((w) => {
            const key = (w.element || "").toLowerCase();
            const entry = {
                element: key,
                label: capitalize(key),
                stars: w.stars || 1,
                condition: w.condition || null
            };
            if (ELEMENT_TYPES.has(key)) elemental.push(entry);
            else if (STATUS_TYPES.has(key)) status.push(entry);
        });

        elemental.sort((a, b) => b.stars - a.stars);
        status.sort((a, b) => b.stars - a.stars);

        // Untuk kartu: kelemahan utama tanpa kondisi khusus, tanpa duplikat elemen
        const seen = new Set();
        const primary = elemental
            .filter((e) => !e.condition)
            .filter((e) => (seen.has(e.element) ? false : seen.add(e.element)));

        return {
            elemental,
            status,
            primary,
            primaryWeakness: primary.length ? primary[0].label : "None"
        };
    }

    function normalizeArmorSet(set) {
        const { family, variant } = splitSetName(set.name);
        const pieces = (set.pieces || [])
            .map((piece) => ({
                id: piece.id,
                name: piece.name,
                type: capitalize(piece.type || "piece"),
                rarity: piece.rarity || null,
                imageMale: piece.assets?.imageMale || null,
                imageFemale: piece.assets?.imageFemale || null,
                // base = baru ditempa, max = di-upgrade penuh, augmented = setelah augment (endgame)
                defense: piece.defense?.base || 0,
                maxDefense: piece.defense?.max || piece.defense?.base || 0,
                augDefense: piece.defense?.augmented || piece.defense?.max || piece.defense?.base || 0,
                resistances: piece.resistances || { fire: 0, water: 0, thunder: 0, ice: 0, dragon: 0 },
                slots: (piece.slots || []).map((s) => s.rank),
                skills: (piece.skills || []).map((s) => ({ name: s.skillName, level: s.level })),
                materials: (piece.crafting?.materials || []).map((mat) => ({
                    itemId: mat.item?.id,
                    name: mat.item?.name || "Unknown Material",
                    quantity: mat.quantity || 1
                }))
            }))
            .sort((a, b) => (PIECE_ORDER[a.type] ?? 9) - (PIECE_ORDER[b.type] ?? 9));

        const totals = pieces.reduce(
            (acc, p) => {
                acc.defense += p.defense;
                acc.max += p.maxDefense;
                acc.aug += p.augDefense;
                Object.keys(acc.res).forEach((k) => (acc.res[k] += p.resistances?.[k] || 0));
                return acc;
            },
            { defense: 0, max: 0, aug: 0, res: { fire: 0, water: 0, thunder: 0, ice: 0, dragon: 0 } }
        );

        return {
            id: set.id,
            name: set.name,
            family,
            variant,
            rank: (set.rank || "").toLowerCase(),
            hasImages: pieces.some((p) => p.imageMale || p.imageFemale),
            totalDefense: totals.defense,
            maxDefense: totals.max,
            augDefense: totals.aug,
            rarity: Math.max(0, ...pieces.map((p) => p.rarity || 0)),
            totalResistances: totals.res,
            bonus: set.bonus
                ? {
                      name: set.bonus.name,
                      ranks: (set.bonus.ranks || []).map((r) => ({
                          pieces: r.pieces,
                          skillName: r.skill?.skillName || set.bonus.name,
                          description: r.description || r.skill?.description || ""
                      }))
                  }
                : null,
            pieces
        };
    }

    /** 3 material terbanyak untuk satu set (dipakai untuk menjelaskan dari mana set berasal) */
    function topMaterials(set) {
        const map = new Map();
        set.pieces.forEach((p) => p.materials.forEach((m) => map.set(m.name, (map.get(m.name) || 0) + m.quantity)));
        return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name, quantity]) => ({ name, quantity }));
    }

    /** Ringkas total material yang dibutuhkan untuk menempa semua armor pada satu rank */
    function summarizeForgeMaterials(sets) {
        const map = new Map();
        sets.forEach((set) =>
            set.pieces.forEach((p) =>
                p.materials.forEach((m) => {
                    const key = m.itemId || m.name;
                    const prev = map.get(key) || { name: m.name, quantity: 0, usedIn: new Set() };
                    prev.quantity += m.quantity;
                    prev.usedIn.add(set.name);
                    map.set(key, prev);
                })
            )
        );
        return [...map.values()]
            .map((m) => ({ name: m.name, quantity: m.quantity, usedIn: [...m.usedIn] }))
            .sort((a, b) => b.quantity - a.quantity);
    }

    /** @param {boolean} allowExpired true = boleh pakai cache lama (dipakai saat API tidak bisa dihubungi) */
    function readCache(allowExpired = false) {
        try {
            const raw = localStorage.getItem(CACHE_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            const age = Date.now() - new Date(parsed.fetchedAt).getTime();
            if (parsed && Array.isArray(parsed.monsters) && parsed.monsters.length && (allowExpired || age < CACHE_MAX_AGE_MS)) {
                return parsed;
            }
        } catch (e) {
            console.warn("Cache localStorage tidak terbaca, mengambil ulang dari API:", e);
        }
        return null;
    }

    function writeCache(payload) {
        try {
            // bersihkan cache versi lama agar tidak memenuhi storage
            Object.keys(localStorage)
                .filter((k) => k.startsWith("mhwi_kompendium_data_") && k !== CACHE_KEY)
                .forEach((k) => localStorage.removeItem(k));
            localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
        } catch (e) {
            console.warn("Gagal menyimpan cache ke localStorage:", e);
        }
    }

    function buildPayload(rawMonsters, rawArmorSets) {
        const largeMonsters = rawMonsters.filter((m) => m.type === "large");
        const armorSets = rawArmorSets.map(normalizeArmorSet);

        // indeks keluarga armor -> daftar set
        const setsByFamily = new Map();
        armorSets.forEach((s) => {
            const key = s.family.toLowerCase();
            if (!setsByFamily.has(key)) setsByFamily.set(key, []);
            setsByFamily.get(key).push(s);
        });

        const monsters = largeMonsters
            .map((m) => {
                const drops = groupDropsByRank(m.rewards);
                const weaknesses = formatWeaknesses(m.weaknesses);
                const families = ARMOR_FAMILIES[m.name] || [m.name];
                const matched = families.flatMap((f) => setsByFamily.get(f.toLowerCase()) || []);

                const variantOrder = (v) => ["Base", "Alpha", "Beta", "Gamma"].indexOf(v.replace(" +", ""));
                const armorByRank = {};
                RANKS.forEach((rank) => {
                    armorByRank[rank] = matched
                        .filter((s) => s.rank === rank)
                        .sort((a, b) => a.family.localeCompare(b.family) || variantOrder(a.variant) - variantOrder(b.variant));
                });

                const forgeMaterials = {};
                RANKS.forEach((rank) => (forgeMaterials[rank] = summarizeForgeMaterials(armorByRank[rank])));

                const rankInfo = {};
                RANKS.forEach((rank) => {
                    rankInfo[rank] = {
                        drops: drops[rank].length,
                        armor: armorByRank[rank].length,
                        available: drops[rank].length > 0 || armorByRank[rank].length > 0
                    };
                });

                return {
                    id: m.id,
                    name: m.name,
                    species: titleCase(m.species || "Unknown"),
                    description: m.description || "No ecological data recorded in the Guild archive.",
                    locations: (m.locations || []).map((l) => l.name),
                    weaknesses,
                    primaryWeakness: weaknesses.primaryWeakness,
                    ailments: (m.ailments || []).map((a) => ({
                        id: a.id,
                        name: a.name,
                        description: a.description || ""
                    })),
                    drops,
                    hasDropData: RANKS.some((r) => drops[r].length > 0),
                    armorSets: armorByRank,
                    forgeMaterials,
                    rankInfo
                };
            })
            .sort((a, b) => a.name.localeCompare(b.name));

        monsters.forEach((m, i) => (m.recordNo = i + 1));

        // Daftar ringkas SEMUA armor set (termasuk set umum seperti Leather, Bone, Alloy)
        // untuk dropdown "equipment saat ini" di Hunt Planner.
        const ownerBySetId = new Map();
        monsters.forEach((m) => RANKS.forEach((r) => m.armorSets[r].forEach((s) => ownerBySetId.set(s.id, m.name))));
        const allArmorSets = armorSets
            .filter((s) => RANKS.includes(s.rank) && s.pieces.length)
            .map((s) => ({
                id: s.id,
                name: s.name,
                rank: s.rank,
                family: s.family,
                variant: s.variant,
                totalDefense: s.totalDefense,
                maxDefense: s.maxDefense,
                augDefense: s.augDefense,
                rarity: s.rarity,
                pieceCount: s.pieces.length,
                keyMaterials: topMaterials(s),
                totalResistances: s.totalResistances,
                bonusName: s.bonus ? s.bonus.name : null,
                owner: ownerBySetId.get(s.id) || null,
                thumbs: s.pieces.map((p) => ({ type: p.type, image: p.imageMale || p.imageFemale || null }))
            }))
            .sort((a, b) => RANKS.indexOf(a.rank) - RANKS.indexOf(b.rank) || a.name.localeCompare(b.name));

        return {
            source: "mhw-db.com",
            fetchedAt: new Date().toISOString(),
            totalMonsters: monsters.length,
            monsters,
            allArmorSets
        };
    }

    async function fetchAllData(forceRefresh = false) {
        if (!forceRefresh) {
            const cached = readCache();
            if (cached) return cached;
        }

        try {
            const payload = await fetchFromApi();
            writeCache(payload);
            return payload;
        } catch (err) {
            // API mati / internet putus: tetap tampilkan data lama kalau pernah tersimpan
            const stale = readCache(true);
            if (stale) {
                console.warn("mhw-db.com tidak bisa dihubungi, memakai cache lama:", err);
                return { ...stale, stale: true };
            }
            throw err;
        }
    }

    async function fetchFromApi() {
        // batas waktu supaya halaman tidak "loading" selamanya kalau server lambat
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
        try {
            const [monstersRes, armorSetsRes] = await Promise.all([
                fetch(`${BASE_URL}/monsters`, { signal: controller.signal }),
                fetch(`${BASE_URL}/armor/sets`, { signal: controller.signal })
            ]);
            if (!monstersRes.ok || !armorSetsRes.ok) {
                throw new Error(`mhw-db.com answered with an error (HTTP ${monstersRes.status} / ${armorSetsRes.status}).`);
            }
            return buildPayload(await monstersRes.json(), await armorSetsRes.json());
        } catch (err) {
            if (err.name === "AbortError") throw new Error("mhw-db.com took too long to respond.");
            if (err instanceof TypeError) throw new Error("Could not connect to mhw-db.com.");
            throw err;
        } finally {
            clearTimeout(timer);
        }
    }

    window.MHWService = {
        fetchAllData,
        buildPayload,
        CACHE_KEY
    };
})();
