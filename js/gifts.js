
(function () {
    "use strict";

const CATALOG_URL = new URL(
    "catalog_export/gifts.json",
    document.baseURI
).href;

    const RARITIES = Object.freeze({
        common: {
            name: "Обычная",
            color: "#9299A8",
            min: 0,
            max: 99
        },
        rare: {
            name: "Редкая",
            color: "#429BFF",
            min: 100,
            max: 900
        },
        epic: {
            name: "Эпическая",
            color: "#A855F7",
            min: 901,
            max: 2800
        },
        mythic: {
            name: "Мифическая",
            color: "#FF4FC3",
            min: 2801,
            max: 5000
        },
        legendary: {
            name: "Легендарная",
            color: "#FF4141",
            min: 5001,
            max: 9000
        },
        exotic: {
            name: "Экзотическая",
            color: "#FFCD00",
            min: 9001,
            max: Infinity
        },
        unknown: {
            name: "Не определена",
            color: "#9299A8"
        }
    });

    Object.values(RARITIES).forEach(Object.freeze);

    let gifts = [];
    let giftsById = new Map();
    let loadingPromise = null;
    let loaded = false;

    function getRarity(price) {
        if (
            typeof price !== "number" ||
            !Number.isFinite(price) ||
            price < 0
        ) {
            return "unknown";
        }

        if (price <= 99) return "common";
        if (price <= 900) return "rare";
        if (price <= 2800) return "epic";
        if (price <= 5000) return "mythic";
        if (price <= 9000) return "legendary";

        return "exotic";
    }

    function getRarityInfo(price) {
        const key = getRarity(price);

        return {
            key,
            ...RARITIES[key]
        };
    }

    function normalizeGift(gift) {
        const price =
            typeof gift.price === "number" &&
            Number.isFinite(gift.price) &&
            gift.price >= 0
                ? gift.price
                : null;

        const rarity = getRarity(price);

        return Object.freeze({
            ...gift,

            id: String(gift.id),

            name: gift.name || "Unknown",

            collection:
                gift.collection || "Unknown",

            type: gift.type || "regular",

            price,

            rarity,

            rarity_color:
                RARITIES[rarity].color,

            rarity_name:
                RARITIES[rarity].name,

image: gift.image
    ? new URL(
        gift.image.replace(/^\/+/, ""),
        document.baseURI
    ).href + "?v=2"
    : null,

            image_fallback:
                Boolean(gift.image_fallback)
        });
    }

    async function load() {
        if (loaded) {
            return gifts.slice();
        }

        if (loadingPromise) {
            return loadingPromise;
        }

        loadingPromise = (async () => {
            const response = await fetch(
                CATALOG_URL,
                { cache: "no-cache" }
            );

if (!response.ok) {
    const url = new URL(response.url || CATALOG_URL);

    throw new Error(
        "HTTP " + response.status +
        " | " + url.origin + url.pathname
    );
}

            const data = await response.json();

            if (!Array.isArray(data.gifts)) {
                throw new Error(
                    "Некорректная структура gifts.json"
                );
            }

            gifts = data.gifts.map(normalizeGift);

            giftsById = new Map(
                gifts.map(gift => [gift.id, gift])
            );

            loaded = true;

            console.log(
                `[SHADROP Gifts] Загружено: ${gifts.length}`
            );

            document.dispatchEvent(
                new CustomEvent("gifts:loaded", {
                    detail: {
                        total: gifts.length
                    }
                })
            );

            return gifts.slice();
        })();

        try {
            return await loadingPromise;
        } finally {
            loadingPromise = null;
        }
    }

    function getAll() {
        return gifts.slice();
    }

    function getById(id) {
        return giftsById.get(String(id)) || null;
    }

    function getCollections() {
        const collections = new Map();

        for (const gift of gifts) {
            if (!collections.has(gift.collection)) {
                collections.set(gift.collection, {
                    name: gift.collection,
                    count: 0,
                    image: gift.image
                });
            }

            const collection =
                collections.get(gift.collection);

            collection.count++;

            if (
                gift.type === "base" ||
                gift.type === "regular"
            ) {
                collection.image = gift.image;
            }
        }

        return Array.from(collections.values())
            .sort((a, b) =>
                a.name.localeCompare(b.name)
            );
    }

    function filter(options = {}) {
        const {
            search = "",
            collection = "all",
            type = "all",
            rarity = "all",
            minPrice = null,
            maxPrice = null,
            sort = "default",
            offset = 0,
            limit = 48
        } = options;

        const query = search.trim().toLowerCase();

        let result = gifts.filter(gift => {
            if (
                query &&
                !gift.name.toLowerCase().includes(query) &&
                !gift.collection.toLowerCase().includes(query)
            ) {
                return false;
            }

            if (
                collection !== "all" &&
                gift.collection !== collection
            ) {
                return false;
            }

            if (
                type !== "all" &&
                gift.type !== type
            ) {
                return false;
            }

            if (
                rarity !== "all" &&
                gift.rarity !== rarity
            ) {
                return false;
            }

            if (
                minPrice !== null &&
                (
                    gift.price === null ||
                    gift.price < minPrice
                )
            ) {
                return false;
            }

            if (
                maxPrice !== null &&
                (
                    gift.price === null ||
                    gift.price > maxPrice
                )
            ) {
                return false;
            }

            return true;
        });

        function comparePrice(a, b, descending) {
            if (a.price === null) {
                return b.price === null ? 0 : 1;
            }

            if (b.price === null) {
                return -1;
            }

            return descending
                ? b.price - a.price
                : a.price - b.price;
        }

        switch (sort) {
            case "price_asc":
                result.sort((a, b) =>
                    comparePrice(a, b, false)
                );
                break;

            case "price_desc":
                result.sort((a, b) =>
                    comparePrice(a, b, true)
                );
                break;

            case "name":
                result.sort((a, b) =>
                    a.name.localeCompare(b.name)
                );
                break;

            case "rarity":
                result.sort((a, b) =>
                    comparePrice(a, b, true)
                );
                break;
        }

        const total = result.length;

        return {
            items: result.slice(
                offset,
                offset + limit
            ),

            total,

            offset,

            limit,

            hasMore: offset + limit < total
        };
    }

    function getStats() {
        return {
            total: gifts.length,

            regular: gifts.filter(
                gift => gift.type === "regular"
            ).length,

            base: gifts.filter(
                gift => gift.type === "base"
            ).length,

            nft: gifts.filter(
                gift => gift.type === "nft"
            ).length,

            collections: getCollections().length,

            withPrice: gifts.filter(
                gift => gift.price !== null
            ).length,

            withoutPrice: gifts.filter(
                gift => gift.price === null
            ).length,

            fallbackImages: gifts.filter(
                gift => gift.image_fallback
            ).length
        };
    }

    window.ShadropGifts = Object.freeze({
        load,
        getAll,
        getById,
        getCollections,
        getRarity,
        getRarityInfo,
        getStats,
        filter,

        isLoaded: () => loaded,

        rarities: RARITIES
    });

})();

document.addEventListener("DOMContentLoaded", async () => {

    const status = document.createElement("div");

    status.style.cssText = `
        position: fixed;
        top: 100px;
        left: 10px;
        right: 10px;
        z-index: 99999;
        padding: 15px;
        background: #161922;
        color: #FFCD00;
        border: 1px solid #FFCD00;
        border-radius: 12px;
        font-size: 13px;
        text-align: center;
    `;

    status.textContent = "Загрузка подарков...";

    document.body.append(status);

    try {

        await window.ShadropGifts.load();

        const stats = window.ShadropGifts.getStats();

status.textContent =
    "Загружено: " + stats.total +
    " | Адрес: " + window.location.origin;

    } catch (error) {

        status.textContent =
            "Ошибка: " + error.message;

        status.style.color = "#FF4141";

    }

});