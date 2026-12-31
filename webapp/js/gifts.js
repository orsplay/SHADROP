(function () {
    "use strict";

    const CATALOG_URL = new URL(
        "catalog_export/gifts.json",
        document.baseURI
    ).href;

    const ALLOWED_REGULAR_GIFTS = new Set([
        "5170145012310081615", // Heart
        "5170233102089322756", // Teddy Bear
        "5170250947678437525", // Gift Box
        "5168103777563050263", // Rose
        "5170144170496491616", // Birthday Cake
        "5170314324215857265", // Bouquet
        "5170564780938756245", // Rocket
        "5168043875654172773", // Trophy
        "5170690322832818290", // Diamond Ring
        "5170521118301225164", // Diamond
        "6028601630662853006"  // Champagne
    ]);

    const RARITIES = Object.freeze({
        none: {
            name: "",
            color: "transparent"
        },
        common: {
            name: "Обычная",
            color: "#9299A8",
            min: 0,
            max: 99
        },
        uncommon: {
            name: "Коммон",
            color: "#54BFFF",
            min: 100,
            max: 649
        },
        rare: {
            name: "Редкая",
            color: "#42DA8A",
            min: 650,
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
            color: "#FF4141",
            min: 2801,
            max: 5000
        },
        legendary: {
            name: "Легендарная",
            color: "#FFCD00",
            min: 5001,
            max: 9000
        },
        exotic: {
            name: "Экзотическая",
            color: "#2BEBD4",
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
    let visibleGifts = [];
    let collections = [];
    let giftsById = new Map();

    let loadingPromise = null;
    let loaded = false;


    /* ===== РЕДКОСТЬ ===== */

    function getRarity(price, type = "nft") {

        if (type === "balance") return "common";
        if (type === "base") return "none";

        if (
            typeof price !== "number" ||
            !Number.isFinite(price) ||
            price < 0
        ) {
            return "unknown";
        }

        if (price <= 99) return "common";
        if (price < 650) return "uncommon";
        if (price <= 900) return "rare";
        if (price <= 2800) return "epic";
        if (price <= 5000) return "mythic";
        if (price <= 9000) return "legendary";

        return "exotic";
    }


    function getRarityInfo(price, type = "nft") {

        const key = getRarity(price, type);

        return {
            key,
            ...RARITIES[key]
        };
    }


    /* ===== ОБРАБОТКА ПОДАРКОВ ===== */

    function normalizeGift(gift) {

        const type = gift.type || "regular";

        const price =
            typeof gift.price === "number" &&
            Number.isFinite(gift.price) &&
            gift.price >= 0
                ? gift.price
                : null;

        const rarity = getRarity(price, type);

        const name = gift.name || "Gift";

        const collection =
            type === "regular"
                ? ""
                : gift.collection || name;

        return Object.freeze({
            ...gift,

            id: String(gift.id),

            name,

            collection,

            type,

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


    /* ===== КОЛЛЕКЦИИ ===== */

    function buildCollections() {

        const result = new Map();

        for (const gift of gifts) {

            if (gift.type !== "nft") continue;

            if (!gift.collection) continue;

            if (!result.has(gift.collection)) {

                result.set(gift.collection, {
                    name: gift.collection,
                    count: 0,
                    image: gift.image
                });
            }

            const collection =
                result.get(gift.collection);

            collection.count++;

            if (!collection.image && gift.image) {
                collection.image = gift.image;
            }
        }

        // Базовые подарки используются как иконки.

        for (const gift of gifts) {

            if (gift.type !== "base") continue;

            const collection = result.get(
                gift.collection
            );

            if (collection && gift.image) {
                collection.image = gift.image;
            }
        }

        return Array.from(result.values())
            .sort((a, b) =>
                a.name.localeCompare(b.name)
            )
            .map(item => Object.freeze(item));
    }


    /* ===== ЗАГРУЗКА ===== */

    async function load() {

        if (loaded) {
            return visibleGifts.slice();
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

                throw new Error(
                    "HTTP " + response.status
                );
            }

            const data = await response.json();

            if (!Array.isArray(data.gifts)) {

                throw new Error(
                    "Некорректная структура gifts.json"
                );
            }

            gifts = data.gifts.map(normalizeGift);

            visibleGifts = gifts.filter(gift => {

                if (gift.type === "nft") {
                    return true;
                }

                return (
                    gift.type === "regular" &&
                    ALLOWED_REGULAR_GIFTS.has(
                        String(gift.gift_id)
                    )
                );
            });

            giftsById = new Map(
                gifts.map(gift => [
                    gift.id,
                    gift
                ])
            );

            collections = buildCollections();

            loaded = true;

            document.dispatchEvent(
                new CustomEvent("gifts:loaded", {
                    detail: {
                        total: visibleGifts.length
                    }
                })
            );

            return visibleGifts.slice();

        })();

        try {

            return await loadingPromise;

        } finally {

            loadingPromise = null;
        }
    }


    /* ===== ПОЛУЧЕНИЕ ПОДАРКОВ ===== */

    function getAll() {

        return visibleGifts.slice();
    }


    function getById(id) {

        return giftsById.get(String(id)) || null;
    }


    function getCollections() {

        return collections.slice();
    }


    /* ===== ПОИСК И ФИЛЬТРАЦИЯ ===== */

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

        let result = visibleGifts.filter(gift => {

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


        /* ===== СОРТИРОВКА ===== */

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

        const rarityOrder = {
            none: 0,
            unknown: 0,
            common: 1,
            uncommon: 2,
            rare: 3,
            epic: 4,
            mythic: 5,
            legendary: 6,
            exotic: 7
        };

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
                    rarityOrder[b.rarity] -
                    rarityOrder[a.rarity]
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


    /* ===== СТАТИСТИКА ===== */

    function getStats() {

        return {
            total: gifts.length,

            visible: visibleGifts.length,

            regular: gifts.filter(
                gift => gift.type === "regular"
            ).length,

            base: gifts.filter(
                gift => gift.type === "base"
            ).length,

            nft: gifts.filter(
                gift => gift.type === "nft"
            ).length,

            collections: collections.length,

            withPrice: visibleGifts.filter(
                gift => gift.price !== null
            ).length,

            withoutPrice: visibleGifts.filter(
                gift => gift.price === null
            ).length,

            fallbackImages: gifts.filter(
                gift => gift.image_fallback
            ).length
        };
    }


    /* ===== ПУБЛИЧНЫЕ ФУНКЦИИ ===== */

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

        regularIds: Object.freeze([...ALLOWED_REGULAR_GIFTS]),
        rarities: RARITIES
    });

})();