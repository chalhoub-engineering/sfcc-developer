'use strict';

var logger = require('dw/system/Logger').getLogger('DeliveryEstimate');
var ContentMgr = require('dw/content/ContentMgr');
var fulfillmentService = require('*/cartridge/scripts/services/fulfillmentService');

var contentIds = {
    SAME_DAY: 'delivery-estimate-same-day',
    NEXT_DAY: 'delivery-estimate-next-day',
    STANDARD: 'delivery-estimate-standard'
};

/**
 * Request a delivery tier and map it to site-managed content.
 * @param {string} sku - Product SKU.
 * @returns {Object|null} Estimate and content, or null when the service fails.
 */
function getEstimate(sku) {
    var result;
    try {
        result = fulfillmentService.call({ sku: sku });
    } catch (error) {
        logger.error('Fulfillment service call failed: {0}', error.message);
        return null;
    }

    if (!result.ok || !result.object) {
        logger.warn('Fulfillment service is unavailable: {0}', result.status);
        return null;
    }

    var response = result.object;
    var contentId = contentIds[response.tier];
    var content = ContentMgr.getContent(contentId);
    if (!content || !content.online || !content.custom.body || !content.custom.body.markup) {
        logger.warn('Delivery content asset {0} is missing, offline, or empty.', contentId);
        return null;
    }
    return {
        tier: response.tier,
        content: content.custom.body.markup
    };
}

module.exports = {
    getEstimate: getEstimate
};
