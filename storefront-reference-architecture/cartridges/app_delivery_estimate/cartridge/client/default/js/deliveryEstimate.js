'use strict';

var memoryCache = {};
var cachePrefix = 'sfcc-delivery-estimate-v3:';
var successCacheDuration = 300000;
var failureCacheDuration = 30000;

/**
 * Add a connection hint for a remote font resource.
 * @param {string} href - Resource URL.
 * @param {boolean} crossOrigin - Whether to set anonymous CORS.
 */
function addFontResource(href, crossOrigin) {
    if (!document.querySelector('link[rel="preconnect"][href="' + href + '"]')) {
        var resource = document.createElement('link');
        resource.rel = 'preconnect';
        resource.href = href;
        if (crossOrigin) {
            resource.crossOrigin = 'anonymous';
        }
        document.head.appendChild(resource);
    }
}

/**
 * Load Montserrat asynchronously without blocking page rendering.
 */
function loadMontserrat() {
    var fontUrl = 'https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600&display=swap';

    addFontResource('https://fonts.googleapis.com', false);
    addFontResource('https://fonts.gstatic.com', true);

    if (!document.querySelector('link[href="' + fontUrl + '"]')) {
        var fontStylesheet = document.createElement('link');
        fontStylesheet.rel = 'stylesheet';
        fontStylesheet.href = fontUrl;
        fontStylesheet.media = 'print';
        fontStylesheet.onload = function () {
            this.media = 'all';
        };
        fontStylesheet.onerror = function () {
            this.media = 'all';
        };
        document.head.appendChild(fontStylesheet);
    }
}

/**
 * Build a cache key for a product and storefront endpoint.
 * @param {string} sku - Product SKU.
 * @param {string} url - Locale- and site-specific endpoint URL.
 * @returns {string} Cache key.
 */
function getCacheKey(sku, url) {
    return cachePrefix + encodeURIComponent(url) + ':' + encodeURIComponent(sku);
}

/**
 * Read an unexpired estimate from the page or tab cache.
 * @param {string} key - Cache key.
 * @returns {Object|null} Cache entry, if present and current.
 */
function readCache(key) {
    var entry = memoryCache[key];

    if (!entry) {
        try {
            entry = JSON.parse(window.sessionStorage.getItem(key));
        } catch (error) {
            entry = null;
        }
    }

    return entry && entry.expiresAt > Date.now() ? entry : null;
}

/**
 * Save an estimate while retaining a usable in-memory fallback.
 * @param {string} key - Cache key.
 * @param {Object} entry - Estimate and expiration time.
 */
function writeCache(key, entry) {
    memoryCache[key] = entry;
    try {
        window.sessionStorage.setItem(key, JSON.stringify(entry));
    } catch (error) {
        // The in-memory cache still prevents duplicate requests during this page view.
    }
}

/**
 * Find the delivery estimate region for a product container.
 * @param {Object} container - Product DOM element.
 * @returns {jQuery} Matching region, if present.
 */
function getProductRegion(container) {
    return $(container).closest('.product-detail').find('.delivery-estimate').first();
}

/**
 * Show a status message and hide any prior tier card.
 * @param {jQuery} $region - Delivery estimate region.
 * @param {string} message - Message to announce.
 */
function setStatus($region, message) {
    $region.find('.delivery-estimate__status').text(message);
    $region.find('.delivery-estimate__card').prop('hidden', true);
}

/**
 * Render trusted, merchant-authored content from the site content library.
 * @param {jQuery} $region - Delivery estimate region.
 * @param {Object} response - Normalized tier and content response.
 */
function showEstimate($region, response) {
    $region.find('.delivery-estimate__status').text('');
    $region.find('.delivery-estimate__card').html(response.content).prop('hidden', false);
}

/**
 * Abort an outstanding request and invalidate its response callback.
 * @param {jQuery} $region - Delivery estimate region.
 */
function abortRequest($region) {
    var request = $region.data('deliveryEstimateRequest');
    if (request && request.readyState !== 4) {
        request.abort();
    }
    $region.removeData('deliveryEstimateRequest');
    $region.data('deliveryEstimateRequestId', ($region.data('deliveryEstimateRequestId') || 0) + 1);
}

/**
 * Read a cached estimate or request one from the storefront endpoint.
 * @param {jQuery} $region - Delivery estimate region.
 * @param {string} sku - Selected product SKU.
 */
function requestEstimate($region, sku) {
    var url = $region.data('url');
    var cacheKey = getCacheKey(sku, url);
    var cacheEntry = readCache(cacheKey);
    var requestId;
    var request;

    abortRequest($region);
    requestId = $region.data('deliveryEstimateRequestId');

    if (cacheEntry) {
        if (cacheEntry.response) {
            showEstimate($region, cacheEntry.response);
        } else {
            setStatus($region, $region.data('error-message'));
        }
        return;
    }

    if (!url) {
        setStatus($region, $region.data('error-message'));
        return;
    }

    setStatus($region, $region.data('loading-message'));
    request = $.ajax({
        url: url,
        method: 'GET',
        dataType: 'json',
        data: { sku: sku },
        timeout: 8000
    });

    $region.data('deliveryEstimateRequest', request);
    request.done(function (response) {
        if (requestId !== $region.data('deliveryEstimateRequestId')) {
            return;
        }

        if (response && response.success && response.content) {
            writeCache(cacheKey, {
                expiresAt: Date.now() + successCacheDuration,
                response: response
            });
            showEstimate($region, response);
        } else {
            writeCache(cacheKey, {
                expiresAt: Date.now() + failureCacheDuration
            });
            setStatus($region, $region.data('error-message'));
        }
    });

    request.fail(function (xhr) {
        if (xhr.statusText === 'abort' || requestId !== $region.data('deliveryEstimateRequestId')) {
            return;
        }

        writeCache(cacheKey, {
            expiresAt: Date.now() + failureCacheDuration
        });
        setStatus($region, $region.data('error-message'));
    });
}

/**
 * Update the region for an available or unavailable product selection.
 * @param {jQuery} $region - Delivery estimate region.
 * @param {Object} product - Selected product view model.
 */
function updateForProduct($region, product) {
    var selected = product && product.id
        && (product.readyToOrder === true || product.readyToOrder === 'true');

    if (selected && (product.available === true || product.available === 'true')) {
        requestEstimate($region, String(product.id));
    } else {
        abortRequest($region);
        setStatus($region, $region.data(selected ? 'unavailable-message' : 'select-message'));
    }
}

/**
 * Bind variation events and initialize any initially available product.
 */
function init() {
    var $regions = $('.product-detail .delivery-estimate');

    if (!$regions.length) {
        return;
    }

    loadMontserrat();

    $('body').on('product:beforeAttributeSelect.deliveryEstimate', function (event, data) {
        var $region = getProductRegion(data.container);
        if ($region.length) {
            abortRequest($region);
            setStatus($region, $region.data('select-message'));
        }
    });

    $('body').on('product:afterAttributeSelect.deliveryEstimate', function (event, data) {
        var $region = getProductRegion(data.container);
        if ($region.length) {
            updateForProduct($region, data.data && data.data.product);
        }
    });

    $regions.each(function () {
        var $region = $(this);
        var $container = $region.closest('.product-detail');
        var $availability = $container.find('.product-availability').first();

        updateForProduct($region, {
            id: $container.data('pid'),
            available: $availability.data('available'),
            readyToOrder: $availability.data('ready-to-order')
        });
    });
}

$(document).ready(init);
