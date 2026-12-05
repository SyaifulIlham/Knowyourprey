/**
 * Know Your Prey - UI Controller (Monster Hunter: World & Iceborne)
 */
(function () {
    const RANKS = ["low", "high", "master"];
    const RANK_TITLES = { low: "Low Rank", high: "High Rank", master: "Master Rank" };
    const RANK_SHORT = { low: "LR", high: "HR", master: "MR" };

    const state = {
        monsters: [],
        visible: [],          // hasil filter (dipakai untuk tombol prev/next di modal)
        rankFilter: "all",
        current: null,
        rank: "low",
        view: "armor",
        dropMethod: "all",
        gender: "male",
        openSetId: null
    };

    const $ = (id) => document.getElementById(id);
    const grid = $("monsterGrid");
    const searchInput = $("searchInput");
    const classFilter = $("classFilter");
    const elementFilter = $("elementFilter");
    const sortSelect = $("sortSelect");
    const modal = $("monsterModal");

    /* ------------------------------------------------------------------ */
    /* Utilities                                                          */
    /* ------------------------------------------------------------------ */
    function esc(value) {
        return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    }

    function highlight(text, term) {
        const safe = esc(text);
        if (!term) return safe;
        const idx = text.toLowerCase().indexOf(term);
        if (idx < 0) return safe;
        return esc(text.slice(0, idx)) + "<mark>" + esc(text.slice(idx, idx + term.length)) + "</mark>" + esc(text.slice(idx + term.length));
    }

    function plural(n, word) {
        return `${n} ${word}${n === 1 ? "" : "s"}`;
    }

    function stars(count) {
        const filled = "★".repeat(Math.min(3, Math.max(0, count)));
        const empty = "☆".repeat(Math.max(0, 3 - count));
        return `<span class="font-bold tracking-wider text-amber-300">${filled}<span class="text-zinc-600">${empty}</span></span>`;
    }

    const PIECE_ICONS = {
        Head: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 14a7 7 0 1 1 14 0v4H5z"/><path d="M8 14h8"/></svg>',
        Chest: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M7 4l5 3 5-3 3 4-3 3v9H7v-9L4 8z"/></svg>',
        Gloves: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M8 21v-6L6 10V5h2v5h1V3h2v7h1V4h2v6h1V6h2v8l-3 3v4z"/></svg>',
        Waist: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="9" width="18" height="6" rx="1"/><rect x="10" y="8" width="4" height="8"/></svg>',
        Legs: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M7 3h10l-1 9 1 9h-4l-1-8-1 8H7l1-9z"/></svg>'
    };

    function pieceImage(piece) {
        return state.gender === "female"
            ? piece.imageFemale || piece.imageMale
            : piece.imageMale || piece.imageFemale;
    }

    function pieceThumb(piece) {
        const src = pieceImage(piece);
        if (src) {
            return `<div class="piece-thumb" title="${esc(piece.name)}"><img src="${esc(src)}" alt="${esc(piece.name)}" loading="lazy" decoding="async" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'no-img',textContent:'${esc(piece.type)}'}))"></div>`;
        }
        return `<div class="piece-thumb" title="${esc(piece.name)} (no image in API)"><span class="no-img">${PIECE_ICONS[piece.type] || ""}${esc(piece.type)}</span></div>`;
    }

    /* ------------------------------------------------------------------ */
    /* Grid / filters                                                     */
    /* ------------------------------------------------------------------ */
    function renderSkeleton() {
        $("loadingState").innerHTML = Array.from({ length: 8 }, () => '<div class="skeleton"></div>').join("");
    }

    function populateSpeciesFilter() {
        const current = classFilter.value;
        const counts = {};
        state.monsters.forEach((m) => (counts[m.species] = (counts[m.species] || 0) + 1));
        const species = Object.keys(counts).sort();
        classFilter.innerHTML =
            `<option value="all">All species (${species.length})</option>` +
            species.map((sp) => `<option value="${esc(sp)}">${esc(sp)} (${counts[sp]})</option>`).join("");
        if ([...classFilter.options].some((o) => o.value === current)) classFilter.value = current;
    }

    /** Cari alasan monster cocok dengan kata kunci (untuk ditampilkan di kartu) */
    function findMatch(monster, term) {
        if (!term) return { ok: true };
        if (monster.name.toLowerCase().includes(term)) return { ok: true };
        if (monster.species.toLowerCase().includes(term)) return { ok: true };

        const loc = monster.locations.find((l) => l.toLowerCase().includes(term));
        if (loc) return { ok: true, label: "Habitat", text: loc };

        for (const rank of RANKS) {
            const drop = monster.drops[rank].find((d) => d.itemName.toLowerCase().includes(term));
            if (drop) return { ok: true, label: `Drop ${RANK_SHORT[rank]}`, text: drop.itemName, extra: `${drop.chance}%` };
        }
        for (const rank of RANKS) {
            const set = monster.armorSets[rank].find((s) => s.name.toLowerCase().includes(term));
            if (set) return { ok: true, label: `Armor ${RANK_SHORT[rank]}`, text: set.name };
        }
        for (const rank of RANKS) {
            const mat = monster.forgeMaterials[rank].find((m) => m.name.toLowerCase().includes(term));
            if (mat) return { ok: true, label: `Material ${RANK_SHORT[rank]}`, text: mat.name };
        }
        return { ok: false };
    }

    function filtersActive() {
        return searchInput.value.trim() !== "" || panelFilterCount() > 0;
    }

    /** Jumlah filter aktif di panel (dipakai untuk badge tombol "Filters" di HP) */
    function panelFilterCount() {
        return [classFilter.value !== "all", elementFilter.value !== "all", state.rankFilter !== "all", sortSelect.value !== "name"].filter(Boolean).length;
    }

    function resetFilters() {
        searchInput.value = "";
        classFilter.value = "all";
        elementFilter.value = "all";
        sortSelect.value = "name";
        setRankFilter("all");
    }

    function setRankFilter(rank) {
        state.rankFilter = rank;
        document.querySelectorAll("[data-rank-filter]").forEach((b) => b.classList.toggle("is-active", b.dataset.rankFilter === rank));
        renderGrid();
    }

    function totalArmor(m) {
        return RANKS.reduce((n, r) => n + m.armorSets[r].length, 0);
    }

    function renderGrid() {
        const term = searchInput.value.trim().toLowerCase();
        const species = classFilter.value;
        const element = elementFilter.value;

        const rows = [];
        state.monsters.forEach((m) => {
            const match = findMatch(m, term);
            if (!match.ok) return;
            if (species !== "all" && m.species !== species) return;
            if (element !== "all" && !m.weaknesses.elemental.some((w) => w.element === element && w.stars >= 2)) return;
            if (state.rankFilter !== "all" && !m.rankInfo[state.rankFilter].available) return;
            rows.push({ m, match });
        });

        const sort = sortSelect.value;
        rows.sort((a, b) => {
            if (sort === "species") return a.m.species.localeCompare(b.m.species) || a.m.name.localeCompare(b.m.name);
            if (sort === "armor") return totalArmor(b.m) - totalArmor(a.m) || a.m.name.localeCompare(b.m.name);
            return a.m.name.localeCompare(b.m.name);
        });

        state.visible = rows.map((r) => r.m);
        $("resultCount").textContent = rows.length;
        $("totalCount").textContent = state.monsters.length;
        $("emptyState").classList.toggle("hidden", rows.length > 0 || state.monsters.length === 0);
        $("resetFiltersBtn").classList.toggle("hidden", !filtersActive());
        const n = panelFilterCount();
        $("filterCount").textContent = n;
        $("filterCount").classList.toggle("hidden", n === 0);
        searchInput.parentElement.classList.toggle("has-value", searchInput.value !== "");

        grid.innerHTML = "";
        const frag = document.createDocumentFragment();
        const animate = !state.cardsShown; // animasi masuk hanya saat pertama tampil, bukan tiap ketik
        rows.forEach(({ m, match }, i) => {
            const card = buildCard(m, match, term);
            if (animate && i < 16) {
                card.classList.add("is-entering");
                card.style.animationDelay = `${i * 35}ms`;
                // lepas kelas setelah selesai supaya efek hover (translateY) tetap jalan
                card.addEventListener("animationend", () => { card.classList.remove("is-entering"); card.style.animationDelay = ""; }, { once: true });
            }
            frag.appendChild(card);
        });
        grid.appendChild(frag);
        if (rows.length) state.cardsShown = true;
    }

    function buildCard(m, match, term) {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "monster-card rounded-sm";
        card.setAttribute("aria-label", `Open ${m.name} details`);

        const rankPills = RANKS.map((r) => {
            const info = m.rankInfo[r];
            const title = info.available
                ? `${RANK_TITLES[r]}: ${plural(info.armor, "armor set")}${info.drops ? `, ${info.drops} drops` : ""}`
                : `${RANK_TITLES[r]}: no data`;
            return `<span class="rank-pill ${info.available ? "rank-" + r : "rank-off"}" title="${esc(title)}">${RANK_SHORT[r]}</span>`;
        }).join("");

        const weak = m.weaknesses.primary.slice(0, 2);
        const weakHtml = weak.length
            ? weak.map((w) => `<span class="element-tag el-${w.element}">${esc(w.label)} ${"★".repeat(w.stars)}</span>`).join("")
            : `<span class="element-tag el-none">None</span>`;

        const hint = match.label
            ? `<div class="mt-2 truncate rounded-sm border border-amber-500/30 bg-amber-950/30 px-2 py-1 text-[11px] text-amber-100"><span class="font-bold text-amber-300">${esc(match.label)}:</span> ${highlight(match.text, term)}${match.extra ? ` <span class="text-zinc-400">(${esc(match.extra)})</span>` : ""}</div>`
            : "";

        card.innerHTML = `
            <div class="monster-art">
                <img alt="" loading="lazy" decoding="async">
                <span class="species-badge">${esc(m.species)}</span>
                <div class="absolute right-3 top-3 z-10 flex gap-1">${rankPills}</div>
            </div>
            <div class="monster-card-body">
                <div class="monster-number mb-1">GUILD RECORD #${String(m.recordNo).padStart(2, "0")}</div>
                <div class="monster-name text-xl font-black uppercase leading-tight">${highlight(m.name, term)}</div>
                ${hint}
                <div class="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                    <span class="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">Weak to</span>
                    <div class="flex flex-wrap justify-end gap-1">${weakHtml}</div>
                </div>
                <div class="mt-auto flex items-center justify-between pt-3 text-[11px] font-bold text-zinc-400">
                    <span>${plural(totalArmor(m), "armor set")}${m.hasDropData ? " &middot; drop rates" : ""}</span>
                    <span class="card-cta text-amber-400">View details <i aria-hidden="true">&rarr;</i></span>
                </div>
            </div>
        `;

        window.applyMonsterImage(card.querySelector("img"), m.name);
        card.addEventListener("click", () => openModal(m));
        return card;
    }

    /* ------------------------------------------------------------------ */
    /* Modal: overview                                                    */
    /* ------------------------------------------------------------------ */
    function renderWeaknessList(list, el, compact) {
        if (!list || !list.length) {
            el.innerHTML = `<p class="text-zinc-500">No data recorded.</p>`;
            return;
        }
        el.innerHTML = list
            .map(
                (w) => `
                <div class="flex items-center justify-between gap-2 rounded-sm border border-zinc-800/80 bg-zinc-950/60 px-2.5 py-1.5">
                    <div class="flex min-w-0 items-center gap-2">
                        <span class="element-tag el-${w.element}">${esc(w.label)}</span>
                        ${!compact && w.condition ? `<span class="truncate text-[11px] italic text-zinc-400">${esc(w.condition)}</span>` : ""}
                    </div>
                    ${stars(w.stars)}
                </div>`
            )
            .join("");
    }

    function renderOverview(m) {
        $("modalName").textContent = m.name;
        $("modalSpeciesBadge").textContent = m.species;
        $("modalEcology").textContent = m.description;

        const art = window.applyMonsterImage($("modalImage"), m.name);
        const note = $("modalArtNote");
        note.textContent = art.sharedFrom ? `Artwork: ${art.sharedFrom} (base form)` : "";
        note.classList.toggle("hidden", !art.sharedFrom);

        renderWeaknessList(m.weaknesses.elemental, $("modalElementWeaknesses"), false);
        renderWeaknessList(m.weaknesses.status, $("modalStatusWeaknesses"), true);

        $("modalLocations").innerHTML = m.locations.length
            ? m.locations.map((l) => `<span class="rounded-sm border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-zinc-300">${esc(l)}</span>`).join("")
            : `<span class="text-zinc-500">Unknown</span>`;

        $("modalAilments").innerHTML = m.ailments.length
            ? m.ailments
                  .map(
                      (a) => `<div class="rounded-sm border border-rose-900/50 bg-rose-950/25 px-2.5 py-1.5">
                        <div class="font-bold text-rose-300">${esc(a.name)}</div>
                        ${a.description ? `<div class="mt-0.5 text-[11px] leading-snug text-zinc-400">${esc(a.description)}</div>` : ""}
                    </div>`
                  )
                  .join("")
            : `<span class="text-zinc-500">None recorded</span>`;

        const idx = state.visible.indexOf(m);
        $("prevMonsterBtn").disabled = idx <= 0;
        $("nextMonsterBtn").disabled = idx < 0 || idx >= state.visible.length - 1;
    }

    /* ------------------------------------------------------------------ */
    /* Modal: rank + view                                                 */
    /* ------------------------------------------------------------------ */
    function renderRankTabs(m) {
        $("rankTabs").innerHTML = RANKS.map((r) => {
            const info = m.rankInfo[r];
            const parts = [];
            if (info.armor) parts.push(plural(info.armor, "set"));
            if (info.drops) parts.push(`${info.drops} drops`);
            const meta = parts.length ? parts.join(" · ") : "No data";
            return `<button type="button" role="tab" class="rank-btn ${r === state.rank ? "is-active" : ""}" data-rank="${r}" aria-selected="${r === state.rank}" ${info.available ? "" : "disabled"}>
                <span class="rank-title">${RANK_TITLES[r]}</span>
                <span class="rank-meta">${meta}</span>
            </button>`;
        }).join("");
    }

    function renderViewTabs(m) {
        const counts = {
            armor: m.armorSets[state.rank].length,
            drops: m.drops[state.rank].length,
            forge: m.forgeMaterials[state.rank].length
        };
        document.querySelectorAll("#viewTabs .view-tab").forEach((tab) => {
            const v = tab.dataset.view;
            tab.classList.toggle("is-active", v === state.view);
            tab.setAttribute("aria-selected", v === state.view);
            tab.querySelector(".count").textContent = counts[v];
        });
    }

    function renderPanel() {
        const m = state.current;
        if (!m) return;
        renderRankTabs(m);
        renderViewTabs(m);
        const panel = $("viewPanel");
        if (state.view === "armor") panel.innerHTML = armorView(m);
        else if (state.view === "drops") panel.innerHTML = dropsView(m);
        else panel.innerHTML = forgeView(m);
    }

    /* ---------- Armor view ---------- */
    function armorView(m) {
        const sets = m.armorSets[state.rank];
        const rankTitle = RANK_TITLES[state.rank];
        if (!sets.length) {
            return `<div class="notice">No forgeable <strong>${rankTitle}</strong> armor set from ${esc(m.name)} is listed in mhw-db.com. Try another rank above.</div>`;
        }

        const anyImages = sets.some((s) => s.hasImages);
        const toolbar = `
            <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p class="text-xs text-zinc-400">Click a set to see each piece's skills, slots, and crafting materials.</p>
                ${
                    anyImages
                        ? `<div class="gender-toggle" role="group" aria-label="Armor preview">
                            <button type="button" data-gender="male" class="${state.gender === "male" ? "is-active" : ""}">Male</button>
                            <button type="button" data-gender="female" class="${state.gender === "female" ? "is-active" : ""}">Female</button>
                           </div>`
                        : ""
                }
            </div>
            ${
                anyImages
                    ? ""
                    : `<div class="notice mb-3">mhw-db.com does not provide preview images for ${rankTitle} armor yet, so each piece is shown by its slot type.</div>`
            }`;

        const cards = sets
            .map((set) => {
                const open = state.openSetId === set.id;
                const bonus = set.bonus ? `<span class="text-amber-300">${esc(set.bonus.name)}</span>` : `<span class="text-zinc-500">No set bonus</span>`;
                return `
                <article class="armor-card ${open ? "is-open" : ""}" style="${open ? "grid-column: 1 / -1" : ""}">
                    <button type="button" class="armor-card-head" data-set-id="${set.id}" aria-expanded="${open}">
                        <div class="min-w-0">
                            <div class="truncate text-sm font-black uppercase tracking-wide text-white">${esc(set.name)}</div>
                            <div class="mt-0.5 text-[11px] text-zinc-400">Rarity ${set.rarity} &middot; Defense <strong class="text-zinc-200">${set.totalDefense}</strong> <span title="Fully upgraded (max level)">&rarr; ${set.maxDefense ?? set.totalDefense} max</span> &middot; ${bonus}</div>
                        </div>
                        <div class="flex shrink-0 items-center gap-2">
                            <span class="variant-badge">${esc(set.variant)}</span>
                            <span class="text-xs text-zinc-400" aria-hidden="true">${open ? "▴" : "▾"}</span>
                        </div>
                    </button>
                    <div class="piece-strip">${set.pieces.map(pieceThumb).join("")}</div>
                    ${open ? armorDetail(set) : ""}
                </article>`;
            })
            .join("");

        return `${toolbar}<div class="armor-grid">${cards}</div>`;
    }

    function armorDetail(set) {
        const bonus = set.bonus
            ? `<div class="mb-3 rounded-sm border border-amber-500/30 bg-amber-950/25 px-3 py-2 text-xs">
                    <div class="font-black uppercase text-amber-300">Set bonus &mdash; ${esc(set.bonus.name)}</div>
                    <ul class="mt-1 space-y-0.5 text-zinc-300">
                        ${set.bonus.ranks.map((r) => `<li><strong class="text-amber-200">${r.pieces} pieces:</strong> ${esc(r.skillName)}${r.description ? ` &mdash; <span class="text-zinc-400">${esc(r.description)}</span>` : ""}</li>`).join("")}
                    </ul>
               </div>`
            : "";

        const res = set.totalResistances;
        const resHtml = ["fire", "water", "thunder", "ice", "dragon"]
            .map((k) => `<span class="element-tag el-${k}">${k} ${res[k] > 0 ? "+" : ""}${res[k]}</span>`)
            .join(" ");

        const rows = set.pieces
            .map((p) => {
                const skills = p.skills.length
                    ? p.skills.map((s) => `<span class="mini-tag">${esc(s.name)} Lv${s.level}</span>`).join(" ")
                    : `<span class="text-[11px] text-zinc-500">No skills</span>`;
                const slots = p.slots.length ? p.slots.map((lv) => `<span class="slot-tag">◆${lv}</span>`).join(" ") : `<span class="text-zinc-600">&ndash;</span>`;
                const mats = p.materials.length ? p.materials.map((mt) => `${esc(mt.name)} <span class="text-zinc-500">×${mt.quantity}</span>`).join(", ") : "&ndash;";
                return `
                <div class="piece-row">
                    ${pieceThumb(p)}
                    <div class="min-w-0 text-xs">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <div><span class="mr-1.5 rounded-sm bg-zinc-800 px-1.5 py-0.5 text-[10px] font-black uppercase text-zinc-400">${esc(p.type)}</span><strong class="text-sm text-zinc-100">${esc(p.name)}</strong></div>
                            <div class="flex items-center gap-3 text-[11px] text-zinc-400">
                                <span title="Base → fully upgraded → augmented">Def <strong class="text-zinc-200">${p.defense}</strong> <span class="text-zinc-500">&rarr; ${p.maxDefense ?? p.defense} max${p.augDefense ? ` &middot; ${p.augDefense} aug` : ""}</span></span>
                                <span>Slots ${slots}</span>
                            </div>
                        </div>
                        <div class="mt-1.5 flex flex-wrap gap-1">${skills}</div>
                        <div class="mt-1.5 text-[11px] text-zinc-400">Materials: <span class="text-zinc-300">${mats}</span></div>
                    </div>
                </div>`;
            })
            .join("");

        return `<div class="armor-detail">
            ${bonus}
            <div class="mb-3 flex flex-wrap items-center gap-1.5 text-[11px]"><span class="mr-1 font-bold uppercase tracking-wider text-zinc-500">Total resistances</span>${resHtml}</div>
            ${rows}
        </div>`;
    }

    /* ---------- Drops view ---------- */
    function dropsView(m) {
        const rankTitle = RANK_TITLES[state.rank];
        if (!m.hasDropData) {
            return `<div class="notice"><strong>mhw-db.com hasn't recorded drop rates for ${esc(m.name)}.</strong><br>
                Open the <strong>Forge materials</strong> tab to see which materials you need from this monster for its armor.</div>`;
        }
        const drops = m.drops[state.rank];
        if (!drops.length) {
            const other = RANKS.filter((r) => m.drops[r].length).map((r) => RANK_TITLES[r]).join(" and ");
            return `<div class="notice">No drop data for <strong>${rankTitle}</strong>. Drop rates for this monster are only available in <strong>${other}</strong>${state.rank === "master" ? " (mhw-db.com does not have Master Rank drop rates yet)" : ""}.</div>`;
        }

        const methods = [...new Set(drops.map((d) => d.methodLabel))];
        if (state.dropMethod !== "all" && !methods.includes(state.dropMethod)) state.dropMethod = "all";

        const chips = [`<button type="button" class="chip ${state.dropMethod === "all" ? "is-active" : ""}" data-method="all">All (${drops.length})</button>`]
            .concat(
                methods.map((mt) => {
                    const n = drops.filter((d) => d.methodLabel === mt).length;
                    return `<button type="button" class="chip ${state.dropMethod === mt ? "is-active" : ""}" data-method="${esc(mt)}">${esc(mt)} (${n})</button>`;
                })
            )
            .join("");

        const shown = methods.filter((mt) => state.dropMethod === "all" || state.dropMethod === mt);
        const groups = shown
            .map((mt) => {
                const list = drops.filter((d) => d.methodLabel === mt);
                const rows = list
                    .map((d) => {
                        const color = d.chance >= 40 ? "#34d399" : d.chance >= 15 ? "#fbbf24" : "#fb7185";
                        return `<div class="drop-row">
                            <div class="min-w-0">
                                <span class="font-bold text-zinc-100">${esc(d.itemName)}</span>
                                <span class="ml-1 rounded-sm border border-zinc-700 px-1 text-[10px] text-zinc-400">R${d.rarity}</span>
                                ${d.subtype ? `<span class="ml-1 text-[11px] text-zinc-500">${esc(d.subtype)}</span>` : ""}
                            </div>
                            <span class="text-xs font-semibold text-zinc-400">×${d.quantity}</span>
                            <div class="flex items-center gap-2">
                                <div class="drop-bar hidden flex-1 sm:block"><span style="width:${Math.min(100, d.chance)}%;background:${color}"></span></div>
                                <span class="w-10 text-right text-xs font-black" style="color:${color}">${d.chance}%</span>
                            </div>
                        </div>`;
                    })
                    .join("");
                return `<div class="method-group"><h5>${esc(mt)} <span class="text-zinc-500">${plural(list.length, "item")}</span></h5>${rows}</div>`;
            })
            .join("");

        return `<div class="mb-3 flex flex-wrap gap-2">${chips}</div>${groups}
            <p class="mt-3 text-[11px] text-zinc-500">Colour guide: <span class="text-emerald-300">common ≥40%</span> · <span class="text-amber-300">uncommon 15–39%</span> · <span class="text-rose-300">rare &lt;15%</span></p>`;
    }

    /* ---------- Forge materials view ---------- */
    function forgeView(m) {
        const mats = m.forgeMaterials[state.rank];
        if (!mats.length) {
            return `<div class="notice">No ${RANK_TITLES[state.rank]} armor recipes, so there are no forge materials to list.</div>`;
        }
        const rows = mats
            .map(
                (mt) => `<div class="drop-row" style="grid-template-columns: 1fr auto">
                    <div class="min-w-0"><span class="font-bold text-zinc-100">${esc(mt.name)}</span>
                        <div class="truncate text-[11px] text-zinc-500">Used in: ${mt.usedIn.map(esc).join(", ")}</div></div>
                    <span class="text-sm font-black text-amber-300">×${mt.quantity}</span>
                </div>`
            )
            .join("");
        return `<p class="mb-3 text-xs text-zinc-400">Total materials to forge <strong class="text-zinc-200">every</strong> ${RANK_TITLES[state.rank]} armor piece from this monster.</p>
            <div class="method-group"><h5>Shopping list <span class="text-zinc-500">${plural(mats.length, "material")}</span></h5>${rows}</div>`;
    }

    /* ------------------------------------------------------------------ */
    /* Modal open / close / navigation                                    */
    /* ------------------------------------------------------------------ */
    function openModal(m, opts = {}) {
        state.current = m;
        state.openSetId = null;
        state.dropMethod = "all";
        // Rank default: rank yang diminta (mis. dari Roadmap/Planner) bila tersedia,
        // selain itu rank pertama yang punya data (LR -> HR -> MR), urut progres game
        state.rank = opts.rank && m.rankInfo[opts.rank].available ? opts.rank : RANKS.find((r) => m.rankInfo[r].available) || "low";
        state.view = m.armorSets[state.rank].length ? "armor" : m.drops[state.rank].length ? "drops" : "armor";

        renderOverview(m);
        renderPanel();
        $("viewPanel").parentElement.scrollTop = 0;
        document.querySelector(".modal-aside").scrollTop = 0;

        const wasOpen = modal.open;
        if (!wasOpen) modal.showModal();
        if (!opts.skipHash) {
            const url = `#monster=${encodeURIComponent(m.name)}`;
            // Entri history baru saat modal pertama dibuka, supaya tombol Back (HP/browser)
            // menutup detail monster, bukan keluar dari website.
            if (!wasOpen && !historyPushed) {
                history.pushState({ kypModal: true }, "", url);
                historyPushed = true;
            } else {
                history.replaceState(history.state, "", url);
            }
        }
    }

    function step(dir) {
        const idx = state.visible.indexOf(state.current);
        const next = state.visible[idx + dir];
        if (next) openModal(next);
    }

    function closeModal() {
        if (modal.open) modal.close();
    }

    let historyPushed = false;
    const pageHash = () => `${location.pathname}${location.search}#${(window.KYP && window.KYP.currentPage) || "guide"}`;

    modal.addEventListener("close", () => {
        state.current = null;
        if (historyPushed) {
            // ditutup lewat tombol X / Esc: buang entri history yang dibuat saat modal dibuka
            historyPushed = false;
            history.back();
        } else {
            history.replaceState(null, "", pageHash());
        }
    });

    window.addEventListener("popstate", () => {
        if (modal.open) {
            historyPushed = false; // entri sudah dibuang oleh browser
            modal.close();
        } else {
            // pastikan URL sesuai halaman yang sedang tampil
            history.replaceState(null, "", pageHash());
        }
    });

    /* ------------------------------------------------------------------ */
    /* Load                                                               */
    /* ------------------------------------------------------------------ */
    let loading = false;
    async function loadKompendium(forceRefresh = false) {
        if (loading) return; // cegah klik Refresh berkali-kali saat masih mengambil data
        loading = true;
        const refreshBtn = $("refreshApiBtn");
        refreshBtn.disabled = true;
        refreshBtn.classList.add("is-loading");
        const badge = $("apiStatusBadge");
        badge.classList.remove("badge-stale");
        state.cardsShown = false;
        renderSkeleton();
        $("loadingState").classList.remove("hidden");
        $("errorState").classList.add("hidden");
        grid.classList.add("hidden");
        $("emptyState").classList.add("hidden");
        badge.innerHTML = `<span class="h-2 w-2 animate-pulse rounded-full bg-amber-400"></span> Syncing...`;

        try {
            const payload = await window.MHWService.fetchAllData(forceRefresh);
            state.monsters = payload.monsters;
            // Bagikan data ke fitur Hunt Planner & Progress Roadmap (planner.js)
            document.dispatchEvent(
                new CustomEvent("kyp:data", { detail: { monsters: payload.monsters, armorSets: payload.allArmorSets || [] } })
            );
            $("heroMonsterCount").textContent = state.monsters.length;
            populateSpeciesFilter();

            $("loadingState").classList.add("hidden");
            grid.classList.remove("hidden");
            renderGrid();

            const when = new Date(payload.fetchedAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
            if (payload.stale) {
                badge.classList.add("badge-stale");
                badge.innerHTML = `<span class="h-2 w-2 rounded-full bg-rose-400"></span> Offline copy · ${esc(when)}`;
                badge.title = `mhw-db.com could not be reached, so a saved copy from ${payload.fetchedAt} is shown. Press Refresh to try again.`;
            } else {
                badge.innerHTML = `<span class="h-2 w-2 rounded-full bg-emerald-400"></span> Synced ${esc(when)}`;
                badge.title = `Data from ${payload.source}, cached ${payload.fetchedAt}`;
            }

            const hashName = decodeURIComponent((location.hash.match(/^#monster=(.+)$/) || [])[1] || "");
            const fromHash = state.monsters.find((m) => m.name === hashName);
            if (fromHash) openModal(fromHash, { skipHash: true });
        } catch (err) {
            console.error(err);
            $("loadingState").classList.add("hidden");
            $("errorState").classList.remove("hidden");
            $("errorMessage").textContent = err.message;
            badge.innerHTML = `<span class="h-2 w-2 rounded-full bg-rose-500"></span> Offline`;
        } finally {
            loading = false;
            refreshBtn.disabled = false;
            refreshBtn.classList.remove("is-loading");
        }
    }

    /* ------------------------------------------------------------------ */
    /* Events                                                             */
    /* ------------------------------------------------------------------ */
    let searchTimer;
    searchInput.addEventListener("input", () => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(renderGrid, 120);
    });
    classFilter.addEventListener("change", renderGrid);
    elementFilter.addEventListener("change", renderGrid);
    sortSelect.addEventListener("change", renderGrid);
    document.querySelectorAll("[data-rank-filter]").forEach((b) => b.addEventListener("click", () => setRankFilter(b.dataset.rankFilter)));
    $("resetFiltersBtn").addEventListener("click", resetFilters);
    $("emptyResetBtn").addEventListener("click", resetFilters);

    $("closeBtn").addEventListener("click", closeModal);
    $("planHuntBtn").addEventListener("click", () => {
        if (!state.current || !window.KYP.openPlannerFor) return;
        const name = state.current.name;
        const rank = state.rank;
        closeModal();
        window.KYP.openPlannerFor(name, rank);
    });
    $("prevMonsterBtn").addEventListener("click", () => step(-1));
    $("nextMonsterBtn").addEventListener("click", () => step(1));
    modal.addEventListener("click", (e) => {
        if (e.target === modal) closeModal(); // klik di luar kotak
    });
    document.addEventListener("keydown", (e) => {
        const typing = e.target.matches("input, select, textarea");
        // "/" = langsung ke kolom pencarian (seperti GitHub/YouTube)
        if (e.key === "/" && !typing && !modal.open && !e.ctrlKey && !e.metaKey) {
            e.preventDefault();
            if (window.KYP.currentPage !== "guide" && window.KYP.showPage) window.KYP.showPage("guide");
            searchInput.focus();
            searchInput.select();
            return;
        }
        if (!modal.open || typing) return;
        if (e.key === "ArrowLeft") step(-1);
        if (e.key === "ArrowRight") step(1);
    });
    searchInput.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && searchInput.value) {
            e.preventDefault();
            searchInput.value = "";
            renderGrid();
        } else if (e.key === "Enter") {
            searchInput.blur(); // tutup keyboard di HP
        }
    });

    // Tombol "Filters" (HP): lipat / buka panel filter
    const filterBar = document.querySelector(".filter-bar");
    filterBar.classList.add("is-collapsed");
    $("filterToggle").addEventListener("click", () => {
        const collapsed = filterBar.classList.toggle("is-collapsed");
        $("filterToggle").setAttribute("aria-expanded", String(!collapsed));
    });

    // Tombol kembali ke atas
    const toTop = $("backToTop");
    let ticking = false;
    window.addEventListener("scroll", () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
            toTop.classList.toggle("is-visible", window.scrollY > 700);
            ticking = false;
        });
    }, { passive: true });
    toTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

    $("rankTabs").addEventListener("click", (e) => {
        const btn = e.target.closest(".rank-btn");
        if (!btn || btn.disabled || !state.current) return;
        state.rank = btn.dataset.rank;
        state.openSetId = null;
        state.dropMethod = "all";
        renderPanel();
    });

    $("viewTabs").addEventListener("click", (e) => {
        const tab = e.target.closest(".view-tab");
        if (!tab || !state.current) return;
        state.view = tab.dataset.view;
        renderPanel();
    });

    $("viewPanel").addEventListener("click", (e) => {
        const head = e.target.closest("[data-set-id]");
        if (head) {
            const id = Number(head.dataset.setId);
            state.openSetId = state.openSetId === id ? null : id;
            renderPanel();
            if (state.openSetId) {
                const el = $("viewPanel").querySelector(`[data-set-id="${id}"]`);
                el && el.scrollIntoView({ block: "nearest", behavior: "smooth" });
            }
            return;
        }
        const g = e.target.closest("[data-gender]");
        if (g) {
            state.gender = g.dataset.gender;
            renderPanel();
            return;
        }
        const method = e.target.closest("[data-method]");
        if (method) {
            state.dropMethod = method.dataset.method;
            renderPanel();
        }
    });

    $("refreshApiBtn").addEventListener("click", () => loadKompendium(true));
    $("retryBtn").addEventListener("click", () => loadKompendium(true));

    window.KYP = window.KYP || {};
    window.KYP.openMonster = (m, opts) => openModal(m, opts || {});

    loadKompendium(false);
})();
