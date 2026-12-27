'use strict';

var LocalServiceRegistry = require('dw/svc/LocalServiceRegistry');

module.exports = LocalServiceRegistry.createService('deliveryestimate.fulfillment', {
    createRequest: function (svc, params) {
        svc.setRequestMethod('GET');
        svc.setAuthentication('BASIC');
        svc.setURL(svc.URL.replace(/\/+$/, '') + '/fulfillment');
        svc.addHeader('Accept', 'application/json');
        svc.addParam('sku', params.sku);
        svc.addParam('country', 'US');
        svc.setCachingTTL(300);
        return null;
    },

    parseResponse: function (svc, client) {
        return client.statusCode === 200 ? JSON.parse(client.text) : null;
    },

    mockFull: function (svc, params) {
        return {
            sku: params.sku,
            country: 'US',
            tier: 'STANDARD' // for standard delivery 'STANDARD', for same day 'SAME_DAY' and next day 'NEXT_DAY'
        };
    },
    getRequestLogMessage: function (request) {
        LOGGER.info(JSON.stringify(request));
    },
    getResponseLogMessage: function (response) {
        LOGGER.info(JSON.stringify(response.getText()));
    }
});
