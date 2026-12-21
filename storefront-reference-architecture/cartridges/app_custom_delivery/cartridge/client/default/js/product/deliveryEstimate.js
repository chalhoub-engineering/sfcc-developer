'use strict';

var deliveryCache = {};
var requestSequence = 0;

var activeRequest = null;
var activeRequestKey = null;

/**
 * Render Business Manager Content Asset HTML.
 *
 * @param {string} content - Content Asset HTML
 */
function renderDeliveryMessage(content) {
    var $container = $('.delivery-estimate__content');

    if (!content) {
        $container.empty();
        return;
    }

    $container.html(content);
}

/**
 * Clear delivery content.
 */
function clearDeliveryMessage() {
    $('.delivery-estimate__content').empty();
}

/**
 * Display visually hidden loading state.
 */
function renderDeliveryLoading() {
    var $container = $('.delivery-estimate__content');

    $container.empty().append(
        $('<span>')
            .addClass('visually-hidden')
            .text('Checking delivery options...')
    );
}

/**
 * Display neutral delivery fallback.
 */
function renderDeliveryFallback() {
    var $container = $('.delivery-estimate__content');

    $container.empty().append(
        $('<div>')
            .addClass('delivery-estimate__fallback')
            .attr('role', 'status')
            .text('Delivery options will be confirmed at checkout.')
    );
}

/**
 * Cancel an obsolete AJAX request.
 */
function cancelActiveRequest() {
    if (activeRequest && activeRequest.readyState !== 4) {
        activeRequest.abort();
    }

    activeRequest = null;
    activeRequestKey = null;
}

/**
 * Fetch delivery estimate.
 *
 * @param {string} sku - Selected variant SKU
 */
function fetchDeliveryEstimate(sku) {
    var $container = $('.delivery-estimate');

    if (!$container.length) {
        return;
    }

    var country = $container.data('delivery-country');
    var url = $container.data('delivery-url');

    if (!sku || !country || !url) {
        ++requestSequence;
        cancelActiveRequest();
        clearDeliveryMessage();
        return;
    }

    var cacheKey = sku + ':' + country;

    // Same request is already in progress.
    if (
        activeRequest &&
        activeRequest.readyState !== 4 &&
        activeRequestKey === cacheKey
    ) {
        return;
    }

    // Invalidate callbacks belonging to previous selections.
    var currentRequest = ++requestSequence;

    // Cancel a request for a previously selected variant.
    cancelActiveRequest();

    // Reuse previously retrieved Content Asset HTML.
    if (deliveryCache[cacheKey]) {
        renderDeliveryMessage(deliveryCache[cacheKey]);
        return;
    }

    // Keep loading status accessible without visible text.
    renderDeliveryLoading();

    activeRequestKey = cacheKey;

    activeRequest = $.ajax({
        url: url,
        type: 'GET',
        dataType: 'json',
        data: {
            sku: sku,
            country: country
        },
        timeout: 2500,

        success: function (response) {
            if (currentRequest !== requestSequence) {
                return;
            }

            if (
                response &&
                response.success &&
                response.content &&
                response.sku === sku &&
                response.country === country
            ) {
                deliveryCache[cacheKey] = response.content;

                renderDeliveryMessage(response.content);
            } else {
                renderDeliveryFallback();
            }
        },

        error: function (xhr, status) {
            // An intentional abort is not a service failure.
            if (status === 'abort') {
                return;
            }

            if (currentRequest !== requestSequence) {
                return;
            }

            renderDeliveryFallback();
        },

        complete: function () {
            if (currentRequest === requestSequence) {
                activeRequest = null;
                activeRequestKey = null;
            }
        }
    });
}

/**
 * Handle variant selection.
 *
 * @param {Object} response - SFRA variation response
 */
function handleVariantSelection(response) {
    if (!response || !response.data || !response.data.product) {
        ++requestSequence;
        cancelActiveRequest();
        clearDeliveryMessage();
        return;
    }

    var product = response.data.product;

    if (product.id && product.readyToOrder && product.available) {
        fetchDeliveryEstimate(product.id);
    } else {
        ++requestSequence;
        cancelActiveRequest();
        clearDeliveryMessage();
    }
}

/**
 * Initialize delivery estimation.
 */
function init() {
    $('body').off(
        'product:afterAttributeSelect.deliveryEstimate'
    );

    $('body').on(
        'product:afterAttributeSelect.deliveryEstimate',
        function (event, response) {
            handleVariantSelection(response);
        }
    );
}

module.exports = {
    init: init
};