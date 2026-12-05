/**
 * Hunt Planner + Progress Roadmap
 * - Hunt Planner: user mengisi HR/MR, rank, target monster, dan equipment -> rekomendasi personal.
 * - Progress Roadmap: rekomendasi langsung early -> endgame tanpa input.
 * Bergantung pada: progression.js (window.PROGRESSION) dan logic.js (window.KYP).
 */
(function () {
    const P = window.PROGRESSION;
    const RANKS = ["low", "high", "master"];
    const RANK_TITLES = { low: "Low Rank", high: "High Rank", master: "Master Rank" };
    const RANK_SHORT = { low: "LR", high: "HR", master: "MR" };
    const LEVEL_LABEL = { low: "Hunter Rank (HR)", high: "Hunter Rank (HR)", master: "Master Rank (MR)" };
    const ELEMENTS = ["fire", "water", "thunder", "ice", "dragon"];
    const STORAGE_KEY = "kyp_planner_v1";

    const $ = (id) => document.getElementById(id);
    let data = null; // { monsters, armorSets }
    let plannerRank = "high";
    let roadmapRank = "low";

    /* ------------------------------------------------------------------ */
    /* Helpers                                                            */
    /* ------------------------------------------------------------------ */
    function esc(value) {
        return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    }
    const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");
    const monsterByName = (name) => data.monsters.find((m) => m.name === name);
    const setById = (id) => data.armorSets.find((s) => s.id === id);

    function median(nums) {
        if (!nums.length) return 0;
        const s = [...nums].sort((a, b) => a - b);
        const mid = Math.floor(s.length / 2);
        return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
    }

    function loadSaved() {
        try {
            return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
        } catch (e) {
            return {};
        }
    }
    function save(values) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(values));
        } catch (e) {
            /* storage tidak tersedia: abaikan */
        }
    }

    /** Monster yang ada di urutan progres sebuah rank DAN ada di data API */
    function orderedMonsters(rank) {
        return P.ORDER[rank]
            .map(([name]) => ({ entry: P.entry(rank, name), monster: monsterByName(name) }))
            .filter((x) => x.monster);
    }

    /** Tier tertinggi yang sudah terbuka untuk level HR/MR tertentu */
    function unlockedTier(rank, level) {
        let tier = 1;
        for (let t = 1; t <= 6; t++) if (level >= P.TIER_REQ[rank][t]) tier = t;
        return tier;
    }

    function tierOfSet(set) {
        return P.setRequirement(set).tier;
    }

    const UPGRADE_LABEL = { base: "not upgraded", max: "fully upgraded", aug: "augmented" };
    /** Defense set pada level upgrade tertentu: base (baru ditempa), max (upgrade penuh), aug (augment) */
    function defAt(set, level) {
        if (level === "aug") return set.augDefense || set.maxDefense || set.totalDefense;
        if (level === "max") return set.maxDefense || set.totalDefense;
        return set.totalDefense;
    }
    /** Set lengkap 5 bagian dari story/monster (bukan event, bukan set 1 bagian seperti "Kulu-Ya-Ku Head") */
    function isRegularFullSet(s) {
        return s.pieceCount >= 5 && !P.setRequirement(s).isEvent;
    }

    /** Panduan rarity & defense maksimum per rank, dihitung dari data mhw-db.com */
    function renderRarityGuide() {
        const rows = RANKS.map((rank) => {
            const [lo, hi] = P.RARITY_RANGE[rank];
            const cells = [];
            for (let r = lo; r <= hi; r++) {
                const sets = data.armorSets.filter((s) => s.rank === rank && s.rarity === r && isRegularFullSet(s));
                if (!sets.length) continue;
                const rng = (k) => {
                    const v = sets.map((s) => defAt(s, k));
                    const a = Math.min(...v), b = Math.max(...v);
                    return a === b ? `${a}` : `${a}–${b}`;
                };
                cells.push(`<tr><td><span class="rank-pill rank-${rank}">${RANK_SHORT[rank]}</span> Rarity ${r}${r === hi ? ' <span class="text-amber-300">(highest)</span>' : ""}</td><td>${rng("base")}</td><td class="font-bold text-white">${rng("max")}</td><td>${rng("aug")}</td></tr>`);
            }
            return cells.join("");
        }).join("");
        $("rarityGuide").innerHTML = `
            <table class="guide-table">
                <thead><tr><th>Rank &amp; rarity</th><th>Base (new)</th><th>Max level</th><th>Augmented</th></tr></thead>
                <tbody>${rows}</tbody>
            </table>
            <p class="mt-2 text-[11px] text-zinc-500">Total defense of a full 5-piece set (event/collab sets excluded). "Max level" = every piece upgraded to its limit at the Smithy. "Augmented" = after endgame armor augments. Lower-rarity armor has more upgrade levels, so at max level it can sometimes match or beat higher-rarity armor.</p>`;
    }

    function setThumbs(set) {
        return set.thumbs
            .map((t) =>
                t.image
                    ? `<div class="piece-thumb"><img src="${esc(t.image)}" alt="${esc(t.type)}" loading="lazy"></div>`
                    : `<div class="piece-thumb"><span class="no-img">${esc(t.type)}</span></div>`
            )
            .join("");
    }

    function monsterChip(m, extra = "") {
        const art = window.getMonsterArtwork(m.name);
        return `<button type="button" class="mon-chip" data-open-monster="${esc(m.name)}" title="Open ${esc(m.name)} details">
            <img src="${esc(art.src)}" alt="" loading="lazy" onerror="this.onerror=null;this.src=window.getMonsterPlaceholder(${esc(JSON.stringify(m.name))})">
            <span class="min-w-0"><span class="block truncate">${esc(m.name)}</span>${extra ? `<span class="block text-[10px] font-semibold text-zinc-500">${extra}</span>` : ""}</span>
        </button>`;
    }

    /* ------------------------------------------------------------------ */
    /* Hunt Planner: form                                                 */
    /* ------------------------------------------------------------------ */
    function populatePlannerForm(saved = {}) {
        plannerRank = saved.rank || plannerRank;
        renderRankButtons();

        $("plWeapon").innerHTML =
            `<option value="">Select weapon type</option>` +
            P.WEAPON_TYPES.map((w) => `<option value="${esc(w.name)}">${esc(w.name)}</option>`).join("");

        const groups = RANKS.map((r) => {
            const opts = data.armorSets
                .filter((s) => s.rank === r)
                .map((s) => `<option value="${s.id}">${esc(s.name)} · R${s.rarity} · Def ${s.totalDefense}–${s.maxDefense}</option>`)
                .join("");
            return `<optgroup label="${RANK_TITLES[r]} armor">${opts}</optgroup>`;
        }).join("");
        $("plArmor").innerHTML = `<option value="">Mixed set / not sure (enter defense below)</option>${groups}`;

        if (saved.level) $("plLevel").value = saved.level;
        if (saved.weapon) $("plWeapon").value = saved.weapon;
        if (saved.element) $("plElement").value = saved.element;
        if (saved.armor) $("plArmor").value = saved.armor;
        if (saved.defense) $("plDefense").value = saved.defense;
        if (saved.upgrade) $("plUpgrade").value = saved.upgrade;
        $("plEvents").checked = !!saved.events;
        renderRarityGuide();
        populateTargets(saved.target);
    }

    function renderRankButtons() {
        document.querySelectorAll("#plRank [data-pl-rank]").forEach((b) => {
            const active = b.dataset.plRank === plannerRank;
            b.classList.toggle("is-active", active);
            b.setAttribute("aria-checked", active);
        });
        $("plLevelLabel").textContent = LEVEL_LABEL[plannerRank];
        $("plLevel").placeholder = plannerRank === "master" ? "e.g. 12" : "e.g. 20";
    }

    function populateTargets(selected) {
        const sel = $("plTarget");
        const listed = orderedMonsters(plannerRank);
        const listedNames = new Set(listed.map((x) => x.monster.name));
        // monster lain yang punya data di rank ini tapi tidak ada di daftar progres
        const extras = data.monsters.filter((m) => !listedNames.has(m.name) && m.rankInfo[plannerRank].available);

        const byStage = P.STAGES.map((stage) => {
            const opts = listed
                .filter((x) => stage.tiers.includes(x.entry.tier))
                .map((x) => `<option value="${esc(x.monster.name)}">${esc(x.monster.name)} (≈ ${RANK_SHORT[plannerRank] === "MR" ? "MR" : "HR"} ${x.entry.req}+)</option>`)
                .join("");
            return opts ? `<optgroup label="${stage.label}">${opts}</optgroup>` : "";
        }).join("");
        const extraOpts = extras.length
            ? `<optgroup label="Other">${extras.map((m) => `<option value="${esc(m.name)}">${esc(m.name)}</option>`).join("")}</optgroup>`
            : "";

        sel.innerHTML = `<option value="">Choose a monster</option>${byStage}${extraOpts}`;
        if (selected && [...sel.options].some((o) => o.value === selected)) sel.value = selected;
    }

    function readForm() {
        return {
            rank: plannerRank,
            level: parseInt($("plLevel").value, 10) || 0,
            target: $("plTarget").value,
            armor: $("plArmor").value ? Number($("plArmor").value) : null,
            defense: parseInt($("plDefense").value, 10) || 0,
            upgrade: $("plUpgrade").value || "max",
            events: $("plEvents").checked,
            weapon: $("plWeapon").value,
            element: $("plElement").value
        };
    }

    function validate(input) {
        const errors = [];
        if (!input.level || input.level < 1) errors.push(`Enter your ${LEVEL_LABEL[input.rank]}.`);
        if (!input.target) errors.push("Choose the monster you want to hunt.");
        if (!input.armor && !input.defense) errors.push("Choose your current armor set, or type your total defense.");
        return errors;
    }

    /* ------------------------------------------------------------------ */
    /* Hunt Planner: recommendation engine                                */
    /* ------------------------------------------------------------------ */
    function analyze(input) {
        const m = monsterByName(input.target);
        const rank = input.rank;
        const prog = P.entry(rank, m.name);
        const level = input.level;
        const myTier = unlockedTier(rank, level);
        const levelShort = rank === "master" ? "MR" : "HR";

        // 1) Akses / progres
        const locked = prog ? level < prog.req : false;

        // 2) Defense
        const set = input.armor ? setById(input.armor) : null;
        const upgrade = input.upgrade || "max";
        const typed = !!input.defense;
        const myDefense = typed ? input.defense : set ? defAt(set, upgrade) : 0;
        const targetTier = prog ? prog.tier : 3;
        // hanya armor di rank yang dipilih (LR: rarity 1-4, HR: 5-8, MR: 9-12)
        const rankSets = data.armorSets.filter((s) => s.rank === rank && s.pieceCount >= 3);
        const regular = rankSets.filter(isRegularFullSet);
        const benchSets = regular.filter((s) => {
            const t = tierOfSet(s);
            return t >= targetTier - 1 && t <= targetTier;
        });
        const benchmark = median((benchSets.length ? benchSets : regular).map((s) => defAt(s, upgrade)));
        const rankMax = Math.max(0, ...regular.map((s) => s.maxDefense));
        const rankAug = Math.max(0, ...regular.map((s) => s.augDefense));
        const ratio = benchmark ? myDefense / benchmark : 1;
        const rankMismatch = set && RANKS.indexOf(set.rank) < RANKS.indexOf(rank);

        let defStatus;
        if (ratio < 0.8) defStatus = { tone: "bad", label: "Under-geared" };
        else if (ratio < 0.95) defStatus = { tone: "warn", label: "Slightly low" };
        else if (ratio <= 1.25) defStatus = { tone: "good", label: "On target" };
        else defStatus = { tone: "good", label: "Over-geared" };

        // 3) Ancaman elemen dari ailment monster
        const ailmentInfo = m.ailments
            .map((a) => ({ name: a.name, info: P.AILMENT_INFO[a.name.toLowerCase()] }))
            .filter((a) => a.info);
        const threatElements = [...new Set(ailmentInfo.map((a) => a.info.element).filter(Boolean))];
        const resChecks = threatElements.map((el) => {
            const value = set ? set.totalResistances[el] || 0 : null;
            return { element: el, value, tone: value === null ? "info" : value < 0 ? "bad" : value < 3 ? "warn" : "good" };
        });

        // 4) Elemen senjata vs kelemahan
        const elemental = m.weaknesses.elemental.filter((w) => !w.condition);
        const status = m.weaknesses.status;
        const starsFor = (el) => Math.max(0, ...elemental.concat(status).filter((w) => w.element === el).map((w) => w.stars));
        const bestStars = Math.max(0, ...elemental.map((w) => w.stars));
        const bestElements = elemental.filter((w) => w.stars === bestStars).map((w) => w.element);
        const bestStatus = status.filter((w) => w.stars === 3).map((w) => w.element);
        let weaponCheck = null;
        if (input.element && input.element !== "none") {
            const s = starsFor(input.element);
            weaponCheck = {
                element: input.element,
                stars: s,
                tone: s >= 3 ? "good" : s === 2 ? "good" : s === 1 ? "warn" : "bad",
                label: s >= 3 ? "Excellent match" : s === 2 ? "Good match" : s === 1 ? "Weak choice" : "Not effective"
            };
        }

        // 5) Armor yang disarankan untuk ditempa (yang sudah bisa dibuat di progres user)
        const currentRes = set ? threatElements.reduce((n, el) => n + (set.totalResistances[el] || 0), 0) : 0;
        const scored = rankSets
            .filter((s) => s.id !== (set && set.id))
            .filter((s) => s.owner !== m.name) // armor dari target sendiri baru bisa dibuat setelah mengalahkannya
            .filter((s) => (input.events ? true : !P.setRequirement(s).isEvent))
            .filter((s) => P.setRequirement(s).req <= level)
            .map((s) => {
                const resBonus = threatElements.reduce((n, el) => n + (s.totalResistances[el] || 0), 0);
                const defDiff = myDefense ? defAt(s, upgrade) - myDefense : 0;
                // alasan set ini layak direkomendasikan (harus benar-benar upgrade dari equipment sekarang)
                const reasons = [];
                if (!myDefense || defDiff > 0) reasons.push("Higher defense");
                if (threatElements.length && resBonus > currentRes && defDiff >= -20) reasons.push(`Better ${threatElements.map(cap).join("/")} resistance`);
                return { set: s, req: P.setRequirement(s), score: s.maxDefense + resBonus * 6 + (s.bonusName ? 6 : 0), resBonus, defDiff, reasons };
            })
            .filter((x) => x.reasons.length)
            .sort((a, b) => b.score - a.score);
        const seenFamily = new Set();
        const armorPicks = [];
        for (const x of scored) {
            if (seenFamily.has(x.set.family)) continue;
            seenFamily.add(x.set.family);
            armorPicks.push(x);
            if (armorPicks.length === 3) break;
        }

        // 6) Target berikutnya
        const ordered = orderedMonsters(rank);
        let nextTargets;
        if (locked) {
            nextTargets = ordered.filter((x) => x.entry.req <= level).slice(-4).map((x) => x.monster);
        } else {
            const idx = ordered.findIndex((x) => x.monster.name === m.name);
            nextTargets = ordered.slice(idx + 1, idx + 5).map((x) => x.monster);
        }
        const nextRank = rank === "low" ? "high" : rank === "high" ? "master" : null;
        const finishedRank = prog && prog.tier >= 5 && !nextTargets.length;

        // 7) Checklist persiapan
        const prep = ailmentInfo.map((a) => a.info.tip);
        if (m.species === "Elder Dragon") prep.push("Elder Dragons cannot be captured. Weapons with Elderseal weaken their aura.");
        if (m.species === "Flying Wyvern") prep.push("Flash Pods knock flying wyverns out of the sky. Great for opening a damage window.");
        if (m.species !== "Elder Dragon") prep.push("Shock/Pitfall Traps + Tranq Bombs let you capture it once it limps away (rewards are often better).");
        prep.push("Eat at the Canteen before the hunt, and carry Mega Potions, Max Potions, and a Lifepowder if you're playing multiplayer.");

        const weaponTips = [];
        const wt = P.WEAPON_TYPES.find((w) => w.name === input.weapon);
        if (wt) {
            const stun = starsFor("stun");
            if (wt.style === "blunt") weaponTips.push(`${input.weapon}: aim at the head to knock it out. ${m.name}'s stun weakness is ${"★".repeat(stun) || "low"}.`);
            if (wt.style === "cut") weaponTips.push(`${input.weapon}: cut the tail for extra carves, and break weak parts for more materials.`);
            if (wt.style === "ranged") weaponTips.push(`${input.weapon}: use ${bestElements.map(cap).join("/") || "element"} ammo/coatings, and keep your distance from charges.`);
        }

        // Kesimpulan
        const weakRes = resChecks.some((r) => r.tone === "bad");
        let verdict;
        if (locked) {
            verdict = { tone: "bad", title: "Not unlocked yet", text: `${m.name} in ${RANK_TITLES[rank]} usually appears around ${levelShort} ${prog.req}. You're ${levelShort} ${level}. Progress through the monsters below first.` };
        } else if (rankMismatch || defStatus.tone === "bad") {
            verdict = { tone: "bad", title: "Risky. Gear up first", text: rankMismatch ? `You're wearing ${RANK_TITLES[set.rank]} armor against a ${RANK_TITLES[rank]} monster. Forge one of the recommended sets first.` : `Your defense (${myDefense}) is well below the ≈${benchmark} that is typical at this point.` };
        } else if (defStatus.tone === "warn" || weakRes || (weaponCheck && weaponCheck.tone !== "good")) {
            verdict = { tone: "warn", title: "Doable with preparation", text: "You can take this hunt, but fix the points marked in yellow or red below to make it much smoother." };
        } else if (prog && ratio > 1.25 && prog.tier < myTier - 1) {
            verdict = { tone: "good", title: "Easy for you", text: `You're well-geared for ${m.name}. Farm it quickly if you need its parts, then move on to tougher targets.` };
        } else {
            verdict = { tone: "good", title: "Ready to hunt", text: `Your gear and progress fit ${m.name} in ${RANK_TITLES[rank]}. Good luck, hunter!` };
        }

        return {
            m, rank, prog, level, levelShort, locked, set, myDefense, benchmark, upgrade, typed, rankMax, rankAug, input, ratio, rankMismatch, defStatus,
            resChecks, weaponCheck, bestElements, bestStatus, bestStars, armorPicks, nextTargets, nextRank, finishedRank,
            prep, weaponTips, verdict
        };
    }

    /* ------------------------------------------------------------------ */
    /* Hunt Planner: output                                               */
    /* ------------------------------------------------------------------ */
    const TONE_CLASS = { good: "tone-good", warn: "tone-warn", bad: "tone-bad", info: "tone-info" };

    function renderResult(r) {
        const art = window.getMonsterArtwork(r.m.name);
        const stage = r.prog ? `${r.prog.stage.label} · ≈ ${r.levelShort} ${r.prog.req}+` : "Optional / event monster";

        const defBar = Math.min(100, Math.round((r.ratio / 1.4) * 100));
        const defensePanel = `
            <div class="plan-card ${TONE_CLASS[r.defStatus.tone]}">
                <div class="plan-card-head"><span>Defense check</span><span class="tone-pill">${r.defStatus.label}</span></div>
                <div class="flex items-end justify-between gap-3">
                    <div><div class="text-3xl font-black text-white">${r.myDefense}</div><div class="text-[11px] text-zinc-400">your defense ${r.typed ? "(typed)" : r.set ? `(${esc(r.set.name)}, ${UPGRADE_LABEL[r.upgrade]})` : ""}</div></div>
                    <div class="text-right"><div class="text-lg font-black text-zinc-300">≈ ${r.benchmark}</div><div class="text-[11px] text-zinc-400">typical at this stage (${UPGRADE_LABEL[r.upgrade]})</div></div>
                </div>
                <div class="meter mt-3"><span style="width:${defBar}%"></span><i style="left:${Math.round((1 / 1.4) * 100)}%"></i></div>
                <p class="mt-2 text-[11px] text-zinc-400">Highest in ${RANK_TITLES[r.rank]}: <strong class="text-zinc-200">${r.rankMax}</strong> at max level, ${r.rankAug} augmented.</p>
                ${r.typed && r.set ? `<p class="mt-1 text-[11px] text-zinc-500">Using your typed defense. ${esc(r.set.name)} is only used for resistances.</p>` : ""}
                ${r.rankMismatch ? `<p class="mt-2 text-xs text-rose-300">⚠ ${RANK_TITLES[r.set.rank]} armor in a ${RANK_TITLES[r.rank]} quest takes much more damage.</p>` : ""}
            </div>`;

        const resPanel = r.resChecks.length
            ? `<div class="plan-card">
                <div class="plan-card-head"><span>Elemental threat</span></div>
                <p class="mb-2 text-xs text-zinc-400">${esc(r.m.name)} inflicts: ${r.resChecks.map((x) => cap(x.element) + "blight").join(", ")}</p>
                ${r.resChecks
                    .map(
                        (x) => `<div class="flex items-center justify-between rounded-sm border border-zinc-800 bg-zinc-950/50 px-2.5 py-1.5 text-xs">
                        <span class="element-tag el-${x.element}">${cap(x.element)} res</span>
                        ${x.value === null ? `<span class="text-zinc-400">aim for 0 or higher</span>` : `<span class="tone-text ${TONE_CLASS[x.tone]}">${x.value > 0 ? "+" : ""}${x.value} ${x.tone === "bad" ? "(weak!)" : x.tone === "warn" ? "(ok)" : "(strong)"}</span>`}
                    </div>`
                    )
                    .join("")}
              </div>`
            : `<div class="plan-card"><div class="plan-card-head"><span>Elemental threat</span></div><p class="text-xs text-zinc-400">No elemental blight recorded for ${esc(r.m.name)}. Focus on raw defense.</p></div>`;

        const weaponPanel = `
            <div class="plan-card ${r.weaponCheck ? TONE_CLASS[r.weaponCheck.tone] : ""}">
                <div class="plan-card-head"><span>Weapon element</span>${r.weaponCheck ? `<span class="tone-pill">${r.weaponCheck.label}</span>` : ""}</div>
                ${r.weaponCheck ? `<p class="mb-2 text-xs text-zinc-300">Your <span class="element-tag el-${r.weaponCheck.element}">${cap(r.weaponCheck.element)}</span> weapon: ${"★".repeat(r.weaponCheck.stars) || "no weakness"}.</p>` : `<p class="mb-2 text-xs text-zinc-400">No element selected. Raw weapons are fine, but an element helps.</p>`}
                <p class="text-xs text-zinc-300">Best element: ${r.bestElements.length ? r.bestElements.map((e) => `<span class="element-tag el-${e}">${cap(e)} ${"★".repeat(r.bestStars)}</span>`).join(" ") : "none recorded"}</p>
                ${r.bestStatus.length ? `<p class="mt-1.5 text-xs text-zinc-300">Very weak to: ${r.bestStatus.map((e) => `<span class="element-tag el-${e}">${cap(e)}</span>`).join(" ")}</p>` : ""}
                ${r.weaponTips.map((t) => `<p class="mt-2 text-xs text-zinc-400">${esc(t)}</p>`).join("")}
            </div>`;

        const picks = r.armorPicks.length
            ? r.armorPicks
                  .map(({ set, resBonus, req, reasons }) => {
                      const mine = defAt(set, r.upgrade);
                      const diff = r.myDefense ? mine - r.myDefense : 0;
                      const mats = (set.keyMaterials || []).map((m) => `${esc(m.name)} ×${m.quantity}`).join(", ");
                      const source = set.owner
                          ? `Hunt <button type="button" class="font-bold text-amber-300 hover:underline" data-open-monster="${esc(set.owner)}">${esc(set.owner)}</button> for the materials.`
                          : req.isEvent
                          ? `Event / collab armor. Needs: ${mats || "event materials"}.`
                          : `General set. Needs: ${mats || "common materials"}.`;
                      return `
                <div class="armor-card">
                    <div class="armor-card-head">
                        <div class="min-w-0">
                            <div class="truncate text-sm font-black uppercase text-white">${esc(set.name)}</div>
                            <div class="mt-1 flex flex-wrap items-center gap-1">
                                <span class="rank-pill rank-${set.rank}">${RANK_TITLES[set.rank]}</span>
                                <span class="rarity-pill">Rarity ${set.rarity}</span>
                                ${req.isEvent ? '<span class="rarity-pill is-event">Event</span>' : ""}
                                ${reasons.map((x) => `<span class="reason-pill">${esc(x)}</span>`).join("")}
                            </div>
                        </div>
                        <span class="variant-badge">${esc(set.variant)}</span>
                    </div>
                    <div class="px-3.5 pb-2 text-[11px] text-zinc-400">
                        Def <strong class="text-zinc-200">${set.totalDefense}</strong> new &rarr; <strong class="text-white">${set.maxDefense}</strong> max &middot; ${set.augDefense} aug
                        ${r.myDefense ? `<span class="${diff >= 0 ? "text-emerald-300" : "text-rose-300"}">(${diff >= 0 ? "+" : ""}${diff} vs you, ${UPGRADE_LABEL[r.upgrade]})</span>` : ""}
                        ${resBonus ? `<br>Resistance vs ${esc(r.m.name)}: ${resBonus > 0 ? "+" : ""}${resBonus}` : ""}${set.bonusName ? `<br>Set bonus: <span class="text-amber-300">${esc(set.bonusName)}</span>` : ""}
                    </div>
                    <div class="piece-strip">${setThumbs(set)}</div>
                    <div class="px-3.5 pb-3 text-[11px] text-zinc-400">${source}</div>
                </div>`;
                  })
                  .join("")
            : `<div class="notice">No ${RANK_TITLES[r.rank]} armor you can forge at ${r.levelShort} ${r.level} beats your current gear in defense or resistance. Your equipment is already one of the best options; upgrade it to max level at the Smithy if you haven't yet.</div>`;

        const next = r.nextTargets.length
            ? `<div class="flex flex-wrap gap-2">${r.nextTargets
                  .map((m) => {
                      const e = P.entry(r.rank, m.name);
                      return monsterChip(m, e ? `≈ ${r.levelShort} ${e.req}+` : "");
                  })
                  .join("")}</div>`
            : r.nextRank
            ? `<div class="notice">You're at the end of ${RANK_TITLES[r.rank]}. Next step: <strong>${RANK_TITLES[r.nextRank]}</strong>. Check the Progress Roadmap tab.</div>`
            : `<div class="notice">You've reached the endgame. Focus on tempered monsters, better builds, and augmenting your armor.</div>`;

        $("plResult").innerHTML = `
            <div class="verdict ${TONE_CLASS[r.verdict.tone]}">
                <img src="${esc(art.src)}" alt="" onerror="this.onerror=null;this.src=window.getMonsterPlaceholder(${esc(JSON.stringify(r.m.name))})">
                <div class="min-w-0">
                    <p class="section-label">${esc(RANK_TITLES[r.rank])} · ${esc(stage)}</p>
                    <h3 class="text-2xl font-black uppercase text-white">${esc(r.verdict.title)}</h3>
                    <p class="mt-1 text-sm text-zinc-300">${esc(r.verdict.text)}</p>
                    <button type="button" class="btn-ghost mt-3" data-open-monster="${esc(r.m.name)}">Open ${esc(r.m.name)} details</button>
                </div>
            </div>

            <div class="mt-4 grid gap-3 md:grid-cols-3">${defensePanel}${resPanel}${weaponPanel}</div>

            <h4 class="planner-h">${r.locked ? "Hunt these first" : "Hunt next"}</h4>
            ${next}

            <h4 class="planner-h">Recommended armor to forge</h4>
            <p class="-mt-1 mb-2 text-xs text-zinc-400">Only <strong class="text-zinc-200">${RANK_TITLES[r.rank]}</strong> armor (Rarity ${P.RARITY_RANGE[r.rank][0]}–${P.RARITY_RANGE[r.rank][1]}) that you can realistically forge at ${r.levelShort} ${r.level}, ranked by max-level defense and resistance against ${esc(r.m.name)}'s attacks. Gamma sets unlock around ${r.levelShort} ${P.TIER_REQ[r.rank][6]}+.${r.input.events ? "" : " Event/collab armor is hidden (enable it in the form)."}</p>
            <div class="armor-grid">${picks}</div>

            <h4 class="planner-h">Preparation checklist</h4>
            <ul class="checklist">${r.prep.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>

            <p class="mt-5 text-[11px] text-zinc-500">HR/MR numbers are approximate progression guides, not exact game requirements. Defense "typical" values are the median of armor sets from monsters at the same stage (mhw-db.com data).</p>
        `;
        $("plResult").classList.remove("hidden");
        $("plResult").scrollIntoView({ behavior: "smooth", block: "start" });
    }

    function onSubmit(e) {
        e.preventDefault();
        const input = readForm();
        const errors = validate(input);
        $("plErrors").innerHTML = errors.map((x) => `<li>${esc(x)}</li>`).join("");
        $("plErrors").classList.toggle("hidden", !errors.length);
        if (errors.length) {
            $("plErrors").scrollIntoView({ behavior: "smooth", block: "center" });
            return;
        }
        save(input);
        renderResult(analyze(input));
    }

    /* ------------------------------------------------------------------ */
    /* Progress Roadmap (tanpa input)                                     */
    /* ------------------------------------------------------------------ */
    function bestSetsForTiers(rank, tiers, limit = 2) {
        const sets = data.armorSets
            .filter((s) => s.rank === rank && s.owner && isRegularFullSet(s))
            .filter((s) => tiers.includes(tierOfSet(s)))
            .sort((a, b) => b.maxDefense + (b.bonusName ? 6 : 0) - (a.maxDefense + (a.bonusName ? 6 : 0)));
        const out = [];
        const fam = new Set();
        for (const s of sets) {
            if (fam.has(s.family)) continue;
            fam.add(s.family);
            out.push(s);
            if (out.length === limit) break;
        }
        return out;
    }

    function renderRoadmap() {
        if (!data) return;
        document.querySelectorAll("#rmRank [data-rm-rank]").forEach((b) => {
            const active = b.dataset.rmRank === roadmapRank;
            b.classList.toggle("is-active", active);
            b.setAttribute("aria-checked", String(active));
        });
        const rank = roadmapRank;
        const levelShort = rank === "master" ? "MR" : "HR";
        const ordered = orderedMonsters(rank);
        const youAre = parseInt($("rmLevel").value, 10) || 0;
        const myTier = youAre ? unlockedTier(rank, youAre) : 0;

        const stages = P.STAGES.map((stage, i) => {
            const mons = ordered.filter((x) => stage.tiers.includes(x.entry.tier));
            if (!mons.length) return "";
            const reqs = mons.map((x) => x.entry.req);
            const range = Math.min(...reqs) === Math.max(...reqs) ? `${levelShort} ${Math.min(...reqs)}+` : `${levelShort} ${Math.min(...reqs)}–${Math.max(...reqs)}`;
            const sets = bestSetsForTiers(rank, stage.tiers);
            const isCurrent = myTier && stage.tiers.includes(myTier);
            const isDone = myTier && Math.max(...stage.tiers) < myTier;

            return `
            <article class="stage-card ${isCurrent ? "is-current" : ""} ${isDone ? "is-done" : ""}">
                <div class="stage-rail"><span>${i + 1}</span></div>
                <div class="min-w-0 flex-1">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <h3 class="text-lg font-black uppercase text-white">${stage.label}</h3>
                        <span class="text-xs font-bold text-zinc-400">≈ ${range}${isCurrent ? ' · <span class="text-amber-300">YOU ARE HERE</span>' : isDone ? ' · <span class="text-emerald-300">done</span>' : ""}</span>
                    </div>
                    <p class="mt-1 text-sm text-zinc-300">${esc(P.STAGE_TIPS[rank][stage.key])}</p>

                    <p class="section-label mt-4 mb-2">Hunt in this order</p>
                    <div class="flex flex-wrap gap-2">${mons.map((x, n) => monsterChip(x.monster, `#${n + 1} · ≈ ${levelShort} ${x.entry.req}+`)).join("")}</div>

                    ${
                        sets.length
                            ? `<p class="section-label mt-4 mb-2">Armor goal</p>
                               <div class="grid gap-2 sm:grid-cols-2">${sets
                                   .map(
                                       (s) => `<div class="armor-card">
                                        <div class="armor-card-head"><div class="min-w-0">
                                            <div class="truncate text-sm font-black uppercase text-white">${esc(s.name)}</div>
                                            <div class="text-[11px] text-zinc-400">R${s.rarity} · Def <strong class="text-zinc-200">${s.totalDefense}</strong> &rarr; ${s.maxDefense} max${s.bonusName ? ` · <span class="text-amber-300">${esc(s.bonusName)}</span>` : ""} · from <button type="button" class="font-bold text-amber-300 hover:underline" data-open-monster="${esc(s.owner)}">${esc(s.owner)}</button></div>
                                        </div><span class="variant-badge">${esc(s.variant)}</span></div>
                                        <div class="piece-strip">${setThumbs(s)}</div>
                                    </div>`
                                   )
                                   .join("")}</div>`
                            : ""
                    }
                </div>
            </article>`;
        }).join("");

        const nextRank = rank === "low" ? "high" : rank === "high" ? "master" : null;
        $("rmStages").innerHTML =
            stages +
            (nextRank
                ? `<div class="notice mt-4">Finished ${RANK_TITLES[rank]}? Continue with <button type="button" class="font-bold text-amber-300 hover:underline" data-rm-goto="${nextRank}">${RANK_TITLES[nextRank]} &rarr;</button></div>`
                : `<div class="notice mt-4">After Master Rank: tempered monsters, Guiding Lands, and perfecting your build with decorations and augments.</div>`);
    }

    /* ------------------------------------------------------------------ */
    /* Navigasi halaman & event                                           */
    /* ------------------------------------------------------------------ */
    function showPage(page, { updateHash = true } = {}) {
        const pages = { guide: "field-guide", planner: "planner-page", roadmap: "roadmap-page" };
        if (!pages[page]) page = "guide";
        Object.entries(pages).forEach(([key, id]) => $(id).classList.toggle("hidden", key !== page));
        document.querySelectorAll("[data-page]").forEach((b) => {
            const active = b.dataset.page === page;
            b.classList.toggle("is-active", active);
            b.setAttribute("aria-current", active ? "page" : "false");
        });
        window.KYP.currentPage = page;
        if (updateHash) history.replaceState(null, "", `#${page}`);
        if (page === "roadmap") renderRoadmap();
    }

    function openPlannerFor(monsterName, rank) {
        showPage("planner");
        if (rank && rank !== plannerRank) {
            plannerRank = rank;
            renderRankButtons();
            populateTargets();
        }
        populateTargets(monsterName);
        $("plTarget").value = monsterName;
        $("plannerForm").scrollIntoView({ behavior: "smooth", block: "start" });
        $("plLevel").focus({ preventScroll: true });
    }

    function init() {
        document.querySelectorAll("[data-page]").forEach((b) =>
            b.addEventListener("click", () => {
                showPage(b.dataset.page);
                if (b.closest(".hero, .site-footer")) document.querySelector(".app-nav").scrollIntoView({ behavior: "smooth" });
            })
        );

        document.querySelectorAll("#plRank [data-pl-rank]").forEach((b) =>
            b.addEventListener("click", () => {
                plannerRank = b.dataset.plRank;
                const current = $("plTarget").value;
                renderRankButtons();
                if (data) populateTargets(current);
            })
        );
        $("plannerForm").addEventListener("submit", onSubmit);
        $("plArmor").addEventListener("change", () => {
            if ($("plArmor").value) $("plDefense").value = "";
        });
        $("plReset").addEventListener("click", () => {
            $("plannerForm").reset();
            // kembalikan pilihan rank & daftar monster ke kondisi awal juga
            plannerRank = "high";
            renderRankButtons();
            if (data) populateTargets();
            $("plResult").classList.add("hidden");
            $("plErrors").classList.add("hidden");
            save({});
        });

        document.querySelectorAll("#rmRank [data-rm-rank]").forEach((b) =>
            b.addEventListener("click", () => {
                roadmapRank = b.dataset.rmRank;
                $("rmLevelLabel").textContent = roadmapRank === "master" ? "Your MR (optional)" : "Your HR (optional)";
                renderRoadmap();
            })
        );
        $("rmLevel").addEventListener("input", renderRoadmap);

        // Klik chip monster / tombol "goto" di mana pun -> buka detail / pindah rank roadmap
        document.addEventListener("click", (e) => {
            const open = e.target.closest("[data-open-monster]");
            if (open && data) {
                const m = monsterByName(open.dataset.openMonster);
                const page = window.KYP.currentPage;
                const rank = page === "roadmap" ? roadmapRank : page === "planner" ? plannerRank : undefined;
                if (m) window.KYP.openMonster(m, { rank });
                return;
            }
            const goto = e.target.closest("[data-rm-goto]");
            if (goto) {
                roadmapRank = goto.dataset.rmGoto;
                $("rmLevelLabel").textContent = roadmapRank === "master" ? "Your MR (optional)" : "Your HR (optional)";
                renderRoadmap();
                $("roadmap-page").scrollIntoView({ behavior: "smooth" });
            }
        });

        const initial = (location.hash.match(/^#(guide|planner|roadmap)$/) || [])[1];
        if (initial) showPage(initial, { updateHash: false });
    }

    window.KYP = window.KYP || {};
    window.KYP.openPlannerFor = openPlannerFor;
    window.KYP.showPage = showPage;

    document.addEventListener("kyp:data", (e) => {
        data = e.detail;
        populatePlannerForm(loadSaved());
        renderRoadmap();
    });

    init();
})();
