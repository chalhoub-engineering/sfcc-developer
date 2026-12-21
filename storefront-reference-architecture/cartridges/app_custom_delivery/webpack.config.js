
'use strict';

const path = require('path');

module.exports = {
    mode: 'production',

    devtool: false,

    entry: {
        deliveryEstimate: path.resolve(
            __dirname,
            'cartridge/client/default/js/deliveryEstimate.js'
        )
    },

    output: {
        path: path.resolve(
            __dirname,
            'cartridge/static/default/js'
        ),
        filename: '[name].js'
    },

    resolve: {
        extensions: ['.js', '.json']
    }
};