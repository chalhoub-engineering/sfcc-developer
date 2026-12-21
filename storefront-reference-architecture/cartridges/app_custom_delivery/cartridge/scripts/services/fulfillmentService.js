'use strict';

var LocalServiceRegistry = require('dw/svc/LocalServiceRegistry');
var Encoding = require('dw/crypto/Encoding');
var Bytes = require('dw/util/Bytes');
var mockData = require('*/cartridge/scripts/mock/fulfillment-mock-responses.json');
var Logger = require('dw/system/Logger');
var logger = Logger.getLogger('DeliveryEstimate', 'DeliveryEstimate');
// TEMPORARY: Enable mock failure testing in sandbox only
function getMockResponse(sku, country) {
    var response = mockData.responses[sku];

    if (!response || response.country !== country) {
        return null;
    }

    return response;
}
/**
 * Creates the fulfilment HTTP service.
 *
 * @returns {dw.svc.Service} Fulfilment service
 */
function createFulfillmentService() {
    return LocalServiceRegistry.createService('fulfillment.delivery.http', {
        createRequest: function (svc, params) {
            var credential = svc.getConfiguration().getCredential();

            var username = credential.getUser();
            var password = credential.getPassword();

            var credentials = username + ':' + password;

            var encodedCredentials = Encoding.toBase64(
                new Bytes(credentials, 'UTF-8')
            );

            var endpoint = credential.getURL();

            svc.setRequestMethod('GET');

            svc.setURL(
                endpoint +
                    '/fulfillment?sku=' +
                    encodeURIComponent(params.sku) +
                    '&country=' +
                    encodeURIComponent(params.country)
            );

            svc.addHeader('Authorization', 'Basic ' + encodedCredentials);

            svc.addHeader('Accept', 'application/json');

            return params;
        },

        parseResponse: function (svc, response) {
            return JSON.parse(response.text);
        },
        mockCall: function (svc, params) {

            var mockResponse = getMockResponse(params.sku, params.country);

            if (!mockResponse) {
                return {
                    statusCode: 404,
                    statusMessage: 'Not Found',
                    text: JSON.stringify({
                        error: 'mock_not_found',
                        message: 'No mock response configured'
                    }),
                    getErrorText: function () {
                        return this.text;
                    }
                };
            }
            var statusCode = mockResponse.statusCode || 200;
            var responseText = JSON.stringify(mockResponse);
            return {
                statusCode: statusCode,
                statusMessage:
                    statusCode === 200 ? 'OK' : 'Internal Server Error',
                text: responseText,
                getErrorText: function () {
                    return responseText;
                }
            };
        },

        filterLogMessage: function (message) {
            return message.replace(
                /Basic\s+[A-Za-z0-9+/=]+/g,
                'Basic [REDACTED]'
            );
        }
    });
}

/**
 * Retrieve a delivery estimate.
 *
 * @param {string} sku - Product SKU
 * @param {string} country - Country code
 * @returns {Object} Delivery result
 */
function getDeliveryEstimate(sku, country) {
    try {
        var service = createFulfillmentService();

        var result = service.call({
            sku: sku,
            country: country
        });

        if (!result.ok || !result.object) {
            logger.error(
                'Fulfilment service failed. Status: {0}, Error: {1}',
                result.status,
                result.errorMessage || 'Unknown error'
            );
            return {
                success: false,
                message: 'Fulfilment service unavailable'
            };
        }

        var response = result.object;

        var validTiers = ['SAME_DAY', 'NEXT_DAY', 'STANDARD'];

        if (validTiers.indexOf(response.tier) === -1) {
            logger.warn('Invalid delivery tier received: {0}', response.tier);
            return {
                success: false,
                message: 'Invalid delivery tier'
            };
        }

        if (response.sku !== sku || response.country !== country) {
            return {
                success: false,
                message: 'Fulfilment response mismatch'
            };
        }
        logger.debug('Fulfilment estimate resolved successfully. Tier: {0}', response.tier);
        return {
            success: true,
            sku: sku,
            country: country,
            tier: response.tier
        };
    } catch (e) {
        logger.error(
            'Exception while retrieving delivery estimate: {0}',
            e.message
        );
        return {
            success: false,
            message: 'Delivery estimate temporarily unavailable'
        };
    }
}

module.exports = {
    getDeliveryEstimate: getDeliveryEstimate
};
