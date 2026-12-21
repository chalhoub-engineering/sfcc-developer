'use strict';

var server = require('server');
var Logger = require('dw/system/Logger');

var logger = Logger.getLogger('DeliveryEstimate', 'DeliveryEstimate');

server.get('Estimate', server.middleware.https, function (req, res, next) {
    var deliveryHelper = require('*/cartridge/scripts/helpers/deliveryHelper');
    var validationHelper = require('*/cartridge/scripts/helpers/deliveryValidationHelper');

    var sku = req.querystring.sku;
    var country = req.querystring.country;

    var validation = validationHelper.validateRequest(sku, country);

    if (!validation.valid) {
        res.setStatusCode(validation.status);
        logger.warn(
            'Delivery estimate request rejected. HTTP Status: {0}, Reason: {1}',
            validation.status,
            validation.message
        );

        res.json({
            success: false,
            message: validation.message
        });

        return next();
    }

    var result = deliveryHelper.getDeliveryEstimate(sku, country);

    res.json(result);

    return next();
});

module.exports = server.exports();
