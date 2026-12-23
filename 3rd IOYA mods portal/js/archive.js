
(() => {
    "use strict";

    /* =========================================
       IOYA SECRET ARCHIVES
    ========================================= */

    const LOCAL_BASE = "../";

    const GITHUB_BASE =
        "https://raw.githubusercontent.com/ishaanbshinde/IOYA-SMP-Mods/main/3rd%20IOYA%20mods%20portal/";

    const BASE_URL =
        window.location.protocol === "file:" ||
        window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1"
            ? LOCAL_BASE
            : GITHUB_BASE;

    const DATA_URL = BASE_URL + "memories/memories.json";


    /* =========================================
       AUTOMATIC VIDEO COLLECTIONS
    ========================================= */

    const AUTOMATIC_MEMORIES = [
        {
            id: "dragon-fight",
            type: "video",
            title: "THE ENDER DRAGON FIGHT",
            description:
                "The final battle against the Ender Dragon. One legendary fight, preserved across three continuous recordings.",
            filename: "dragon-fight-collection",
            date: "2026-12-23",
            time: "00:00:00",
            parts: [
                {
                    title: "Part 000",
                    url: "https://www.youtube.com/watch?v=h-joaQB5DQk"
                },
                {
                    title: "Part 001",
                    url: "https://www.youtube.com/watch?v=4BoXQ7EelTQ"
                },
                {
                    title: "Part 002",
                    url: "https://www.youtube.com/watch?v=yNmgOdCz7gs"
                }
            ]
        }
    ];


    /* =========================================
       DOM ELEMENTS
    ========================================= */

    const $ = id => document.getElementById(id);

    const memoryGrid = $("memoryGrid");
    const memorySearch = $("memorySearch");
    const memoryCount = $("memoryCount");
    const memorySort = $("memorySort");
    const memoryEmpty = $("memoryEmpty");
    const surpriseMe = $("surpriseMe");

    const totalMemories = $("totalMemories");
    const totalPhotos = $("totalPhotos");
    const totalVideos = $("totalVideos");

    const memoryViewer = $("memoryViewer");
    const viewerContent = $("viewerContent");
    const viewerTitle = $("viewerTitle");
    const viewerDescription = $("viewerDescription");
    const viewerClose = $("viewerClose");

    const viewerFilename = $("viewerFilename");
    const viewerDate = $("viewerDate");
    const viewerTime = $("viewerTime");
    const viewerSize = $("viewerSize");
    const viewerFormat = $("viewerFormat");
    const viewerType = $("viewerType");
    const viewerNavigation = $("viewerNavigation");


    /* =========================================
       STATE
    ========================================= */

    let memories = [];
    let activeFilter = "all";
    let previousSurprise = null;
    let currentVideoPart = 0;


    /* =========================================
       HELPERS
    ========================================= */

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }


    function getMediaURL(path) {
        if (!path) return "";

        const cleanPath = String(path)
            .replace(/^\/+/, "")
            .replace(/^memories\//, "");

        return BASE_URL + cleanPath
            .split("/")
            .map(segment => encodeURIComponent(segment))
            .join("/");
    }


    function getFilename(memory) {
        if (memory.filename) return memory.filename;

        if (memory.file) {
            return memory.file.split("/").pop();
        }

        return "—";
    }


    function getDateParts(memory) {
        const filename = getFilename(memory);

        const match = filename.match(
            /^(\d{4})-(\d{2})-(\d{2})_(\d{2})\.(\d{2})\.(\d{2})/
        );

        if (match) {
            return {
                date: `${match[1]}-${match[2]}-${match[3]}`,
                time: `${match[4]}:${match[5]}:${match[6]}`,
                timestamp: new Date(
                    Number(match[1]),
                    Number(match[2]) - 1,
                    Number(match[3]),
                    Number(match[4]),
                    Number(match[5]),
                    Number(match[6])
                ).getTime()
            };
        }

        const parsed = memory.date
            ? new Date(memory.date)
            : null;

        return {
            date: memory.date || "Unknown date",
            time: memory.time || "Unknown time",
            timestamp: parsed && !Number.isNaN(parsed.getTime())
                ? parsed.getTime()
                : 0
        };
    }


    function formatDate(date) {
        if (!date || date === "Unknown date") return date;

        const parsed = new Date(date);

        if (Number.isNaN(parsed.getTime())) return date;

        return parsed.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    }


    function formatSize(bytes) {
        if (bytes === undefined || bytes === null) {
            return "Hosted on YouTube";
        }

        const size = Number(bytes);

        if (!Number.isFinite(size) || size < 0) {
            return "Unknown";
        }

        if (size < 1024) return `${size} B`;
        if (size < 1024 ** 2) {
            return `${(size / 1024).toFixed(2)} KB`;
        }

        if (size < 1024 ** 3) {
            return `${(size / 1024 ** 2).toFixed(2)} MB`;
        }

        return `${(size / 1024 ** 3).toFixed(2)} GB`;
    }


    function getVideoParts(memory) {
        if (!Array.isArray(memory.parts)) return [];

        return memory.parts.map((part, index) => {
            if (typeof part === "string") {
                return {
                    title: `Part ${String(index).padStart(3, "0")}`,
                    url: part
                };
            }

            return part;
        }).filter(part =>
            part && (part.url || part.youtubeId || part.id)
        );
    }


    function getYouTubeID(part) {
        if (part.youtubeId) return part.youtubeId;
        if (part.id) return part.id;

        const url = part.url || "";

        const match = url.match(
            /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/
        );

        return match ? match[1] : null;
    }


    function getSearchText(memory) {
        return [
            memory.title,
            memory.description,
            memory.date,
            memory.time,
            memory.type,
            getFilename(memory),
            ...getVideoParts(memory).map(part => part.title)
        ].join(" ").toLowerCase();
    }


    /* =========================================
       DATABASE
    ========================================= */

    async function loadMemories() {
        try {
            const response = await fetch(DATA_URL, {
                cache: "no-cache"
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const data = await response.json();

            if (!data || !Array.isArray(data.memories)) {
                throw new Error("Invalid memories.json format.");
            }

            const uploadedMemories = data.memories.filter(memory =>
                memory &&
                ["photo", "video"].includes(memory.type) &&
                (
                    typeof memory.file === "string" ||
                    getVideoParts(memory).length > 0
                )
            );

            // Automatically add built-in video collections.
            // Existing entries with the same ID are not duplicated.
            memories = [...uploadedMemories];

            AUTOMATIC_MEMORIES.forEach(automaticMemory => {
                const alreadyExists = memories.some(memory =>
                    memory.id === automaticMemory.id
                );

                if (!alreadyExists) {
                    memories.push(automaticMemory);
                }
            });

            updateStats();
            renderMemories();

        } catch (error) {
            console.error("IOYA Archives Error:", error);

            memoryGrid.innerHTML = `
                <div class="memory-error">
                    <h3>DATABASE CONNECTION FAILED</h3>
                    <p>Could not load the memory database.</p>
                    <small>${escapeHTML(error.message)}</small>
                </div>
            `;

            memoryCount.textContent = "DATABASE UNAVAILABLE";
        }
    }


    /* =========================================
       STATISTICS
    ========================================= */

    function updateStats() {
        totalMemories.textContent = memories.length;

        totalPhotos.textContent = memories.filter(
            memory => memory.type === "photo"
        ).length;

        totalVideos.textContent = memories.filter(
            memory => memory.type === "video"
        ).length;
    }


    /* =========================================
       SORTING AND FILTERING
    ========================================= */

    function getVisibleMemories() {
        const searchTerm = memorySearch.value.toLowerCase().trim();

        const filtered = memories.filter(memory => {
            const matchesFilter =
                activeFilter === "all" ||
                memory.type === activeFilter;

            return matchesFilter &&
                getSearchText(memory).includes(searchTerm);
        });

        const direction = memorySort.value === "newest" ? -1 : 1;

        return filtered.sort((a, b) =>
            (getDateParts(a).timestamp -
             getDateParts(b).timestamp) * direction
        );
    }


    /* =========================================
       MEMORY CARD RENDERING
    ========================================= */

    function renderMemories() {
        const filtered = getVisibleMemories();

        memoryCount.textContent =
            `${filtered.length} RECORDS FOUND`;

        memoryEmpty.hidden = filtered.length !== 0;

        if (filtered.length === 0) {
            memoryGrid.innerHTML = "";
            return;
        }

        memoryGrid.innerHTML = filtered.map(memory => {
            const type = memory.type;
            const date = getDateParts(memory);
            const filename = getFilename(memory);

            const title = memory.title ||
                (type === "photo" ? filename : "Video Memory");

            const isVideo = type === "video";
            const parts = getVideoParts(memory);

            let preview;

            if (!isVideo) {
                preview = `
                    <img
                        src="${escapeHTML(getMediaURL(memory.file))}"
                        alt="${escapeHTML(title)}"
                        loading="lazy"
                    >
                `;
            } else {
                preview = `
                    <div class="video-thumbnail">
                        <span class="memory-play-icon">▶</span>
                        <span>
                            ${parts.length ? `${parts.length} PART COLLECTION` : "VIDEO RECORDING"}
                        </span>
                    </div>
                `;
            }

            return `
                <article
                    class="memory-card"
                    data-type="${type}"
                    tabindex="0"
                    role="button"
                    aria-label="Open ${escapeHTML(title)}"
                >

                    <div class="memory-card-image">
                        ${preview}

                        <span class="memory-type">
                            ${type.toUpperCase()}
                        </span>
                    </div>

                    <div class="memory-card-info">

                        <span class="memory-card-date">
                            ${escapeHTML(formatDate(date.date))}
                        </span>

                        <h3 class="memory-card-title">
                            ${escapeHTML(title)}
                        </h3>

                        <div class="memory-card-meta">
                            <span>
                                ${
                                    isVideo && parts.length
                                        ? `${parts.length} VIDEO PARTS`
                                        : isVideo
                                            ? "VIDEO MEMORY"
                                            : "PHOTOGRAPH"
                                }
                            </span>

                            <span class="memory-card-action">
                                VIEW RECORD ↗
                            </span>
                        </div>

                    </div>

                </article>
            `;
        }).join("");

        memoryGrid.querySelectorAll(".memory-card").forEach(
            (card, index) => {
                const open = () => openViewer(filtered[index]);

                card.addEventListener("click", open);

                card.addEventListener("keydown", event => {
                    if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        open();
                    }
                });
            }
        );
    }


    /* =========================================
       VIEWER METADATA
    ========================================= */

    function updateViewerMetadata(memory) {
        const date = getDateParts(memory);
        const filename = getFilename(memory);

        const extension = filename.includes(".")
            ? filename.split(".").pop().toUpperCase()
            : memory.type === "video" ? "YOUTUBE" : "UNKNOWN";

        viewerFilename.textContent = filename;
        viewerDate.textContent = formatDate(date.date);
        viewerTime.textContent = date.time;

        viewerSize.textContent = memory.parts
            ? "Hosted on YouTube"
            : formatSize(memory.sizeBytes ?? memory.size);

        viewerFormat.textContent = extension;
        viewerType.textContent = memory.type.toUpperCase();
    }


    /* =========================================
       VIDEO PART NAVIGATION
    ========================================= */

    function renderVideoPart(memory, index) {
        const parts = getVideoParts(memory);

        if (!parts.length) return;

        currentVideoPart = Math.max(
            0,
            Math.min(index, parts.length - 1)
        );

        const part = parts[currentVideoPart];
        const youtubeID = getYouTubeID(part);

        if (youtubeID) {
            viewerContent.innerHTML = `
                <iframe
                    src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeID)}?autoplay=1&rel=0"
                    title="${escapeHTML(part.title || "Video part")}"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowfullscreen
                ></iframe>
            `;
        } else if (part.url) {
            viewerContent.innerHTML = `
                <video controls autoplay playsinline>
                    <source src="${escapeHTML(part.url)}">
                    Your browser does not support this video.
                </video>
            `;
        }

        viewerNavigation.innerHTML = `
            <span class="viewer-label">
                VIDEO COLLECTION / ${escapeHTML(part.title || `PART ${currentVideoPart + 1}`)}
            </span>

            <div class="video-part-controls">

                <button
                    type="button"
                    class="video-part-btn"
                    id="previousPart"
                    ${currentVideoPart === 0 ? "disabled" : ""}
                >
                    ← PREVIOUS
                </button>

                <button
                    type="button"
                    class="video-part-btn"
                    id="nextPart"
                    ${currentVideoPart === parts.length - 1 ? "disabled" : ""}
                >
                    NEXT →
                </button>

            </div>

            <div class="video-part-list">
                ${parts.map((item, partIndex) => `
                    <button
                        type="button"
                        class="video-part-item ${partIndex === currentVideoPart ? "active" : ""}"
                        data-part="${partIndex}"
                    >
                        ${escapeHTML(item.title || `PART ${partIndex + 1}`)}
                    </button>
                `).join("")}
            </div>
        `;

        $("previousPart").addEventListener("click", () => {
            renderVideoPart(memory, currentVideoPart - 1);
        });

        $("nextPart").addEventListener("click", () => {
            renderVideoPart(memory, currentVideoPart + 1);
        });

        viewerNavigation.querySelectorAll("[data-part]").forEach(button => {
            button.addEventListener("click", () => {
                renderVideoPart(memory, Number(button.dataset.part));
            });
        });
    }


    /* =========================================
       OPEN MEMORY VIEWER
    ========================================= */

    function openViewer(memory) {
        if (!memory) return;

        viewerTitle.textContent =
            memory.title || getFilename(memory);

        viewerDescription.textContent =
            memory.description || "A preserved moment from IOYA SMP.";

        updateViewerMetadata(memory);

        viewerNavigation.innerHTML = "";

        if (memory.type === "video") {
            const parts = getVideoParts(memory);

            if (parts.length) {
                renderVideoPart(memory, 0);
            } else if (memory.file) {
                viewerContent.innerHTML = `
                    <video controls autoplay playsinline>
                        <source src="${escapeHTML(getMediaURL(memory.file))}">
                        Your browser does not support this video.
                    </video>
                `;
            } else {
                viewerContent.innerHTML = `
                    <p class="memory-error">VIDEO SOURCE UNAVAILABLE</p>
                `;
            }
        } else {
            viewerContent.innerHTML = `
                <img
                    src="${escapeHTML(getMediaURL(memory.file))}"
                    alt="${escapeHTML(memory.title || "IOYA memory")}"
                >
            `;
        }

        memoryViewer.classList.add("active");
        memoryViewer.setAttribute("aria-hidden", "false");

        document.body.style.overflow = "hidden";
        viewerClose.focus();
    }


    /* =========================================
       CLOSE VIEWER
    ========================================= */

    function closeViewer() {
        memoryViewer.classList.remove("active");
        memoryViewer.setAttribute("aria-hidden", "true");

        viewerContent.innerHTML = "";
        viewerNavigation.innerHTML = "";

        document.body.style.overflow = "";
    }


    /* =========================================
       SURPRISE ME
    ========================================= */

    function surpriseMemory() {
        if (!memories.length) return;

        let candidates = memories;

        if (memories.length > 1 && previousSurprise) {
            candidates = memories.filter(
                memory => memory !== previousSurprise
            );
        }

        const selected = candidates[
            Math.floor(Math.random() * candidates.length)
        ];

        previousSurprise = selected;

        openViewer(selected);
    }


    /* =========================================
       EVENT LISTENERS
    ========================================= */

    memorySearch.addEventListener("input", renderMemories);

    memorySort.addEventListener("change", renderMemories);

    document.querySelectorAll(".filter-btn").forEach(button => {
        button.addEventListener("click", () => {
            document.querySelectorAll(".filter-btn").forEach(btn => {
                btn.classList.remove("active");
                btn.setAttribute("aria-pressed", "false");
            });

            button.classList.add("active");
            button.setAttribute("aria-pressed", "true");

            activeFilter = button.dataset.filter;

            renderMemories();
        });
    });

    surpriseMe.addEventListener("click", surpriseMemory);

    viewerClose.addEventListener("click", closeViewer);

    memoryViewer.addEventListener("click", event => {
        if (event.target === memoryViewer) {
            closeViewer();
        }
    });

    document.addEventListener("keydown", event => {
        if (
            event.key === "Escape" &&
            memoryViewer.classList.contains("active")
        ) {
            closeViewer();
        }
    });


    /* =========================================
       INITIALIZE
    ========================================= */

    loadMemories();

})();
