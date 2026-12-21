'use strict';

var CacheMgr = require('dw/system/CacheMgr');
var Site = require('dw/system/Site');

var CACHE_ID = 'DeliveryEstimateCache';

var VALID_TIERS = [
    'SAME_DAY',
    'NEXT_DAY',
    'STANDARD'
];

/**
 * Build cache key.
 *
 * @param {string} sku - Product SKU
 * @param {string} country - Country code
 * @returns {string} Cache key
 */
function getCacheKey(sku, country) {
    var siteID = Site.getCurrent().getID();

    return [
        siteID,
        sku,
        country
    ].join(':');
}

/**
 * Retrieve cached delivery tier.
 *
 * @param {string} sku - Product SKU
 * @param {string} country - Country code
 * @returns {string|null} Cached tier
 */
function getTier(sku, country) {
    var cache = CacheMgr.getCache(CACHE_ID);

    var tier = cache.get(getCacheKey(sku, country));

    if (VALID_TIERS.indexOf(tier) === -1) {
        return null;
    }

    return tier;
}

/**
 * Cache a validated delivery tier.
 *
 * @param {string} sku - Product SKU
 * @param {string} country - Country code
 * @param {string} tier - Delivery tier
 */
function putTier(sku, country, tier) {
    if (VALID_TIERS.indexOf(tier) === -1) {
        return;
    }

    var cache = CacheMgr.getCache(CACHE_ID);

    cache.put(
        getCacheKey(sku, country),
        tier
    );
}

module.exports = {
    getTier: getTier,
    putTier: putTier
};