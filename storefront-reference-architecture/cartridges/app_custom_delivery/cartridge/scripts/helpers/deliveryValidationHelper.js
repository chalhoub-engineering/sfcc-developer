'use strict';

var ProductMgr = require('dw/catalog/ProductMgr');
var Site = require('dw/system/Site');

/**
 * Validate delivery estimation request.
 *
 * @param {string} sku - Product SKU
 * @param {string} country - Country code
 * @returns {Object} Validation result
 */
function validateRequest(sku, country) {
    var currentSite = Site.getCurrent();

    // Feature flag
    var enabled = currentSite.getCustomPreferenceValue(
        'enableDeliveryEstimate'
    );

    if (!enabled) {
        return {
            valid: false,
            status: 403,
            message: 'Delivery estimation is disabled'
        };
    }

    // Required parameters
    if (!sku || !country) {
        return {
            valid: false,
            status: 400,
            message: 'SKU and country are required'
        };
    }

    // Validate SKU format
    if (
        typeof sku !== 'string' ||
        sku.length > 100 ||
        !/^[a-zA-Z0-9_-]+$/.test(sku)
    ) {
        return {
            valid: false,
            status: 400,
            message: 'Invalid SKU format'
        };
    }

    // Validate country format
    if (!/^[A-Z]{2}$/.test(country)) {
        return {
            valid: false,
            status: 400,
            message: 'Invalid country code'
        };
    }

    // Find product
    var product = ProductMgr.getProduct(sku);

    if (!product) {
        return {
            valid: false,
            status: 404,
            message: 'Product not found'
        };
    }

    // Reject offline products
    if (!product.online) {
        return {
            valid: false,
            status: 404,
            message: 'Product unavailable'
        };
    }

    // Reject master products
    if (product.master) {
        return {
            valid: false,
            status: 400,
            message: 'Select a product variant'
        };
    }

    // Validate availability
    if (!product.availabilityModel.isInStock()) {
        return {
            valid: false,
            status: 400,
            message: 'Product is out of stock'
        };
    }

    return {
        valid: true,
        product: product
    };
}

module.exports = {
    validateRequest: validateRequest
};