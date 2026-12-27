'use strict';

var server = require('server');
var product = module.superModule;
server.extend(product);

/**
 * Add delivery-estimate configuration to the product detail view.
 * @param {Object} req - Current request.
 * @param {Object} res - Current response.
 * @param {Function} next - Continue the SFRA middleware chain.
 */
server.append('Show', function (req, res, next) {
    var viewData = res.getViewData();
    var enabled = require('dw/system/Site').getCurrent().getPreferences().getCustom().deliveryEstimateEnabled === true;
    viewData.deliveryEstimate = {
        enabled: enabled,
        url: enabled ? require('dw/web/URLUtils').url('DeliveryEstimate-Get').toString() : ''
    };
    res.setViewData(viewData);
    next();
});

module.exports = server.exports();
