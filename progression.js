/**
 * Data progres game MHW: Iceborne (statis, disusun dari urutan story/assignment).
 *
 * tier 1-6 = tahap progres di rank tersebut:
 *   1-2 Early, 3-4 Mid, 5 Late, 6 Endgame
 * req = perkiraan HR (Low/High Rank) atau MR (Master Rank) saat monster mulai bisa dilawan.
 * Angka ini PERKIRAAN untuk panduan, bukan syarat pasti dari game.
 */
window.PROGRESSION = (function () {
    const TIER_REQ = {
        low: { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 5 },
        high: { 1: 6, 2: 8, 3: 11, 4: 13, 5: 16, 6: 50 },
        master: { 1: 1, 2: 3, 3: 7, 4: 12, 5: 17, 6: 24 }
    };

    const STAGES = [
        { key: "early", label: "Early game", tiers: [1, 2] },
        { key: "mid", label: "Mid game", tiers: [3, 4] },
        { key: "late", label: "Late game", tiers: [5] },
        { key: "end", label: "Endgame", tiers: [6] }
    ];

    // Urutan di dalam array = urutan yang disarankan untuk diburu
    const ORDER = {
        low: [
            ["Great Jagras", 1], ["Kulu-Ya-Ku", 1],
            ["Pukei-Pukei", 2], ["Barroth", 2], ["Jyuratodus", 2], ["Tobi-Kadachi", 2],
            ["Anjanath", 3], ["Rathian", 3], ["Tzitzi-Ya-Ku", 3], ["Paolumu", 3], ["Great Girros", 3],
            ["Radobaan", 4], ["Legiana", 4], ["Odogaron", 4],
            ["Rathalos", 5], ["Diablos", 5], ["Kirin", 5], ["Zorah Magdaros", 5]
        ],
        high: [
            ["Great Jagras", 1], ["Kulu-Ya-Ku", 1], ["Pukei-Pukei", 1], ["Barroth", 1], ["Jyuratodus", 1],
            ["Tobi-Kadachi", 1], ["Anjanath", 1], ["Tzitzi-Ya-Ku", 1], ["Paolumu", 1], ["Great Girros", 1],
            ["Rathian", 2], ["Legiana", 2], ["Radobaan", 2], ["Odogaron", 2], ["Dodogama", 2], ["Lavasioth", 2], ["Bazelgeuse", 2],
            ["Uragaan", 3], ["Rathalos", 3], ["Diablos", 3], ["Pink Rathian", 3], ["Kirin", 3],
            ["Zorah Magdaros", 4], ["Black Diablos", 4], ["Azure Rathalos", 4], ["Deviljho", 4],
            ["Kushala Daora", 4], ["Teostra", 4], ["Vaal Hazak", 4],
            ["Nergigante", 5], ["Xeno'jiiva", 5], ["Lunastra", 5], ["Leshen", 5], ["Kulve Taroth", 5], ["Behemoth", 5],
            ["Ancient Leshen", 6]
        ],
        master: [
            ["Great Jagras", 1], ["Kulu-Ya-Ku", 1], ["Pukei-Pukei", 1], ["Jyuratodus", 1], ["Tobi-Kadachi", 1],
            ["Great Girros", 1], ["Paolumu", 1], ["Barroth", 1], ["Anjanath", 1],
            ["Viper Tobi-Kadachi", 2], ["Tzitzi-Ya-Ku", 2], ["Rathian", 2], ["Legiana", 2], ["Odogaron", 2],
            ["Radobaan", 2], ["Dodogama", 2],
            ["Lavasioth", 3], ["Rathalos", 3], ["Diablos", 3], ["Uragaan", 3], ["Pink Rathian", 3],
            ["Black Diablos", 3], ["Azure Rathalos", 3],
            ["Kirin", 4], ["Zinogre", 4], ["Kushala Daora", 4], ["Teostra", 4],
            ["Namielle", 5], ["Lunastra", 5],
            ["Rajang", 6], ["Stygian Zinogre", 6], ["Safi'jiiva", 6], ["Kulve Taroth", 6]
        ]
    };

    const STAGE_TIPS = {
        low: {
            early: "Learn your weapon. Forge Bone or Alloy armor plus the first monster sets (Jagras, Kulu, Pukei). Don't over-farm here.",
            mid: "Anjanath, Rathian and Legiana start hitting hard. Upgrade armor every few hunts and bring Nulberries and Antidotes.",
            late: "Rathalos and Diablos check your defense. A full Rathalos or Diablos set is a strong Low Rank finish.",
            end: "Low Rank ends after Zorah Magdaros. Move on to High Rank quickly, because HR gear outclasses LR gear immediately."
        },
        high: {
            early: "Re-forge the early monsters' Alpha/Beta sets right away. Even early HR armor beats any LR armor.",
            mid: "Bazelgeuse and Rathalos punish low defense. Aim for the Rathalos or Uragaan sets and keep your defense close to the recommendation.",
            late: "Elder Dragons have blights and auras. Bring matching resistance (e.g. Fire for Teostra) and Elderseal weapons if you can.",
            end: "Post-story: tempered monsters, Kulve Taroth and Behemoth. This is where builds with set bonuses and decorations matter."
        },
        master: {
            early: "Your HR gear is outdated in MR. Forge the Alpha+/Beta+ sets from the early MR monsters as fast as possible.",
            mid: "Velkhana and mid-MR monsters require Ice and Fire resistance. Upgrade your weapon to MR as a priority.",
            late: "Namielle and Lunastra deal heavy elemental damage. Keep your resistance at 0 or higher against their element.",
            end: "Endgame (MR 24+): Rajang, Stygian Zinogre and Safi'jiiva. Use builds with set bonuses and fully augmented armor."
        }
    };

    // Ailment -> elemen resistance yang relevan + tips persiapan
    const AILMENT_INFO = {
        fireblight: { element: "fire", tip: "Fireblight: dodge-roll 3 times or step into water. Fire resistance lowers the damage." },
        waterblight: { element: "water", tip: "Waterblight slows stamina recovery. Bring a Nulberry; Water resistance helps." },
        thunderblight: { element: "thunder", tip: "Thunderblight makes you easier to stun. Bring Nulberries and Thunder resistance." },
        iceblight: { element: "ice", tip: "Iceblight drains stamina faster. Bring Hot Drinks/Nulberries and Ice resistance." },
        dragonblight: { element: "dragon", tip: "Dragonblight nullifies your weapon's element. Bring Nulberries and Dragon resistance." },
        blastblight: { element: null, tip: "Blastblight explodes after a while. Roll or use a Deodorant/Nulberry to clear it." },
        poison: { element: null, tip: "Poison drains HP. Bring Antidotes or Herbal Medicine." },
        paralysis: { element: null, tip: "Paralysis immobilizes you. The Paralysis Resistance skill helps; wiggle the stick to recover." },
        sleep: { element: null, tip: "Sleep leaves you open. Bring an Energy Drink or the Sleep Resistance skill." },
        stun: { element: null, tip: "Getting stunned is deadly. Stun Resistance skill or Earplugs help against heavy hitters." },
        bleeding: { element: null, tip: "Bleeding hurts while you move. Crouch, eat Astera Jerky or use a Nulberry." },
        "defense down": { element: null, tip: "Defense Down: bring Armorskin or an Adamant Seed / Armor Charm." },
        effluvia: { element: null, tip: "Vaal Hazak's effluvia lowers max HP. Bring Nulberries and the Effluvia Resistance skill." },
        muddy: { element: null, tip: "Mud slows you down. Roll or step into water to clean it." },
        snowman: { element: null, tip: "Snowman: wiggle the stick to break out." },
        tremor: { element: null, tip: "Tremors stagger you. The Tremor Resistance skill keeps you moving." },
        roar: { element: null, tip: "Loud roars lock you in place. Earplugs (or good timing) let you keep attacking." },
        "wind pressure": { element: null, tip: "Wind pressure staggers you. The Windproof skill helps against flying wyverns and Elder Dragons." }
    };

    const WEAPON_TYPES = [
        { name: "Great Sword", style: "cut" }, { name: "Long Sword", style: "cut" }, { name: "Sword & Shield", style: "cut" },
        { name: "Dual Blades", style: "cut" }, { name: "Hammer", style: "blunt" }, { name: "Hunting Horn", style: "blunt" },
        { name: "Lance", style: "cut" }, { name: "Gunlance", style: "cut" }, { name: "Switch Axe", style: "cut" },
        { name: "Charge Blade", style: "cut" }, { name: "Insect Glaive", style: "cut" },
        { name: "Light Bowgun", style: "ranged" }, { name: "Heavy Bowgun", style: "ranged" }, { name: "Bow", style: "ranged" }
    ];

    // Set event/collab (didapat dari event quest atau kolaborasi, bukan dari story biasa)
    const EVENT_FAMILIES = new Set([
        "Dante", "Aloy", "Ryu", "Sakura", "Geralt", "Ciri", "Astral", "Orion", "Diver", "Harvest", "Blossom",
        "Butterfly M", "Origin", "Pulverizing Feather", "Guild Cross", "Dragonking Eyepatch", "Sealed Eyepatch",
        "Shadow Shades", "Commission", "Faux Felyne", "Strategist", "Wiggler Head", "Kulu-Ya-Ku Head",
        "Defender", "Guardian", "Banuk", "Claire", "Leon", "Shield-Weaver", "Black Belt", "Oolong", "Passion",
        "Rose", "Sealed Dragon Cloth", "Duffel Penguin Mask", "Buff Body", "Wyverian Ears", "Acrobat Earrings",
        "Showman Earrings", "Dragonseal Earrings", "Demonlord", "Azure Age", "Azure Starlord", "Drachen"
    ]);

    // Rentang rarity armor per rank (data mhw-db.com)
    const RARITY_RANGE = { low: [1, 4], high: [5, 8], master: [9, 12] };

    function entry(rank, name) {
        const list = ORDER[rank] || [];
        const idx = list.findIndex(([n]) => n === name);
        if (idx < 0) return null;
        const tier = list[idx][1];
        return { name, tier, order: idx, req: TIER_REQ[rank][tier], stage: STAGES.find((s) => s.tiers.includes(tier)) };
    }

    /**
     * Kapan sebuah armor set realistis bisa ditempa.
     * - set monster: mengikuti tahap monster pemiliknya
     * - Gamma (High Rank) & Gamma+ (Master Rank): dari quest Tempered/Arch-Tempered/spesial di akhir rank
     * - set event/collab: ditandai agar tidak direkomendasikan secara default
     */
    function setRequirement(set) {
        const rank = set.rank;
        const isEvent = EVENT_FAMILIES.has(set.family);
        const isGamma = /Gamma/.test(set.variant);
        let tier = 1;
        if (set.owner) {
            const e = entry(rank, set.owner);
            tier = e ? e.tier : 3;
        } else if (!isEvent) {
            // set umum (Leather, Bone, Alloy, ...): pakai rarity sebagai patokan tahap
            const [lo, hi] = RARITY_RANGE[rank] || [1, 12];
            const pos = (set.rarity - lo) / Math.max(1, hi - lo); // 0..1
            tier = Math.min(5, 1 + Math.round(pos * 4));
        } else {
            tier = 5;
        }
        if (isGamma) tier = 6;
        return {
            tier,
            req: TIER_REQ[rank][tier],
            isEvent,
            isGamma,
            note: isGamma
                ? "Gamma set: from Tempered/Arch-Tempered or special quests at the end of this rank"
                : isEvent
                ? "Event / collaboration armor: needs a limited event quest"
                : null
        };
    }

    return { TIER_REQ, STAGES, ORDER, STAGE_TIPS, AILMENT_INFO, WEAPON_TYPES, RARITY_RANGE, EVENT_FAMILIES, entry, setRequirement };
})();
