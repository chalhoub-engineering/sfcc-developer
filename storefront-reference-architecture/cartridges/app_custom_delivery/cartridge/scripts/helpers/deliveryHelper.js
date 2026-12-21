'use strict';

var fulfillmentService = require('*/cartridge/scripts/services/fulfillmentService');
var ContentMgr = require('dw/content/ContentMgr');
var Logger = require('dw/system/Logger');
var deliveryCacheHelper = require('*/cartridge/scripts/helpers/deliveryCacheHelper');

var logger = Logger.getLogger('DeliveryEstimate', 'DeliveryEstimate');
/**
 * Map delivery tiers to Business Manager Content Assets.
 */
var deliveryContentMap = {
    SAME_DAY: 'delivery-same-day',
    NEXT_DAY: 'delivery-next-day',
    STANDARD: 'delivery-standard'
};

/**
 * Retrieve Content Asset HTML based on delivery tier.
 *
 * @param {string} tier - Delivery tier
 * @returns {string|null} Content Asset HTML
 */
function getDeliveryContent(tier) {
    var contentAssetID = deliveryContentMap[tier];

    if (!contentAssetID) {
        return null;
    }

    var contentAsset = ContentMgr.getContent(contentAssetID);

    if (!contentAsset || !contentAsset.online) {
        logger.warn(
        'Delivery Content Asset missing or offline. Asset ID: {0}',
        contentAssetID
    );
        return null;
    }

    if (!contentAsset.custom.body) {
        logger.warn(
        'Delivery Content Asset body missing. Asset ID: {0}',
        contentAssetID
    );
        return null;
    }

    return contentAsset.custom.body.markup;
}

/**
 * Get delivery estimate with server-side caching.
 *
 * @param {string} sku - Product SKU
 * @param {string} country - Shipping country
 * @returns {Object} Delivery estimate response
 */
function getDeliveryEstimate(sku, country) {
    if (!sku || !country) {
        return {
            success: false,
            message: 'SKU and country are required'
        };
    }

    var tier = deliveryCacheHelper.getTier(sku, country);

    if (tier) {
        logger.debug(
            'Delivery estimate cache HIT. Tier: {0}',
            tier
        );
    } else {
        logger.debug('Delivery estimate cache MISS');

        var result = fulfillmentService.getDeliveryEstimate(
            sku,
            country
        );

        if (!result.success) {
            logger.warn(
                'Delivery estimate could not be retrieved from fulfilment service'
            );

            return result;
        }

        var validTiers = [
            'SAME_DAY',
            'NEXT_DAY',
            'STANDARD'
        ];

        if (
            validTiers.indexOf(result.tier) === -1 ||
            result.sku !== sku ||
            result.country !== country
        ) {
            logger.warn(
                'Invalid fulfilment response received'
            );

            return {
                success: false,
                message: 'Invalid fulfilment response'
            };
        }

        tier = result.tier;

        deliveryCacheHelper.putTier(
            sku,
            country,
            tier
        );

        logger.debug(
            'Delivery estimate tier cached successfully. Tier: {0}',
            tier
        );
    }

    var content = getDeliveryContent(tier);

    if (!content) {
        logger.warn(
            'Delivery content unavailable for tier: {0}',
            tier
        );

        return {
            success: false,
            message: 'Delivery content unavailable'
        };
    }

    return {
        success: true,
        sku: sku,
        country: country,
        tier: tier,
        content: content
    };
}

module.exports = {
    getDeliveryEstimate: getDeliveryEstimate
};

// Why use a helper?

// The helper sits between the controller and service.

// Later, it will handle:

// Input validation.
// Cache lookup.
// Service response validation.
// Error handling.
// Tier-to-Content-Asset mapping.

// This keeps the controller lightweight.