'use strict';

var server = require('server');
var ProductMgr = require('dw/catalog/ProductMgr');
var Resource = require('dw/web/Resource');
var deliveryEstimateHelper = require('*/cartridge/scripts/helpers/deliveryEstimate');

/**
 * Return the configured delivery tier for an in-stock product in the US.
 * @param {Object} req - Current request.
 * @param {Object} res - Current response.
 * @param {Function} next - Continue the SFRA middleware chain.
 */
server.get('Get', server.middleware.https, function (req, res, next) {
    var sku = req.querystring.sku;
    var product = sku && require('dw/system/Site').getCurrent().getCustomPreferenceValue('deliveryEstimateEnabled') === true ? ProductMgr.getProduct(sku) : null;

    if (!product || !product.online || !product.availabilityModel.isInStock()) {
        res.setStatusCode(404);
        res.json({ success: false });
        return next();
    }

    var estimate = deliveryEstimateHelper.getEstimate(sku);
    if (!estimate) {
        res.setStatusCode(503);
        res.json({
            success: false,
            message: Resource.msg('deliveryestimate.error', 'deliveryEstimate', null)
        });
        return next();
    }

    res.json({
        success: true,
        tier: estimate.tier,
        content: estimate.content
    });
    return next();
});

module.exports = server.exports();
