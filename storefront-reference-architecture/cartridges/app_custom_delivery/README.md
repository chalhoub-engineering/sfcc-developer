# PDP Delivery Estimation (SFRA 8.0.0)

## Overview

The `app_custom_delivery` cartridge displays a delivery estimate **below PDP availability** when a shopper selects an in-stock, sellable variant. The selected SKU and country are passed to a fulfilment service, which returns one of three tiers: `SAME_DAY`, `NEXT_DAY`, or `STANDARD`. The matching Business Manager Content Asset is displayed without hardcoding the marketing copy in the storefront.

The implementation uses an SFCC Service Framework mock for the exercise. There is **no live fulfilment backend** in this setup.

## Requirements covered

- Request an estimate for an eligible in-stock variant using `{sku, country}`.
- Map the returned tier to its Business Manager-managed Content Asset.
- Render responsive delivery content in Montserrat below availability.
- Support a feature flag, caching, and safe loading/fallback behavior.
- Handle invalid and failed responses without blocking the PDP.
- Demonstrate resilience using a simulated HTTP 500 in Service Framework mock mode.

## Architecture

1. The PDP renders the delivery component and registers `deliveryEstimate.js` and `deliveryEstimate.css`.
2. On eligible variant selection, client JavaScript calls the `Delivery-Estimate` controller asynchronously.
3. The controller validates the request and uses delivery helpers/cache before invoking the service.
4. `fulfillmentService.js` uses `LocalServiceRegistry` with service ID `fulfillment.delivery.http`.
5. In mock mode, `fulfillment-mock-responses.json` supplies the response; in real mode the configured endpoint would be called.
6. A valid tier selects the corresponding Content Asset; failures show a neutral message rather than a delivery promise.

> Exact helper/controller file names and the complete cartridge path should be confirmed against the final Git diff before merging.

## Service contract

```http
GET {ENDPOINT}/fulfillment?sku={sku}&country={country}
Authorization: Basic <base64(username:password)>
Accept: application/json
```

Successful response (HTTP 200):

```json
{
  "sku": "061492215617M",
  "country": "US",
  "tier": "SAME_DAY"
}
```

Error response (HTTP 400, 401, or 500):

```json
{
  "error": "internal_server_error",
  "message": "Simulated fulfilment service failure"
}
```

Credentials are retrieved from the Business Manager service credential, not hardcoded. The service builds the Basic Authorization header and URL-encodes SKU and country. Sensitive Authorization values are redacted from service log messages. **Never commit passwords or actual Authorization headers.** In Service Framework mock mode, header construction can be code-reviewed but an actual outbound header transmission is not demonstrated.

## Mock service

Source: `cartridge/scripts/mock/fulfillment-mock-responses.json`

| SKU | Country | Tier |
|---|---|---|
| `061492215617M` | `US` | `SAME_DAY` |
| `061492215624M` | `US` | `NEXT_DAY` |
| `061492215594M` | `US` | `STANDARD` |

The mock is routed through `LocalServiceRegistry.createService(..., { mockCall: ... })`. Business Manager service mock mode must be enabled for these responses to be used.

### Failure simulation (sandbox only)

For the resilience test, the **existing selectable** SKU `061492215617M` was temporarily configured to return a simulated `500` response with `error: internal_server_error`. The storefront displayed the neutral fallback:

> Delivery options will be confirmed at checkout.

The test logs showed a cache MISS and service failure twice for the failing SKU (21 Dec 2026, 14:53:21 and 14:53:42 GMT). The restored `SAME_DAY` mapping subsequently resolved and was cached (14:55:54 GMT). This validates **mock-mode failure handling and exclusion of failed results from successful caching**, not an actual remote HTTP 500. The 3–5-second delay test was **not performed**; the story permits a delay **or** intermittent 500.

**Before PR submission:** Keep the normal tier mappings in the committed mock JSON. Do not leave a test-only failure enabled for a standard SKU. Document how to temporarily reproduce the failure instead.

### Switching to a real endpoint

1. Configure the real HTTPS base URL in the Business Manager service credential.
2. Configure the correct username/password securely in that credential.
3. Disable Service Framework mock mode.
4. Verify the remote service supports `GET /fulfillment?sku=...&country=...`, HTTP Basic Authentication, and the response contract above.
5. Re-test HTTP 200, 400/401/500, timeout, fallback, and cache behavior before release.

## Business Manager configuration

| Component | ID / Name | Purpose |
|---|---|---|
| Site | `RefArch` | Storefront site |
| Custom Site Preference | `enableDeliveryEstimate` | Feature ON/OFF (Boolean) |
| Service | `fulfillment.delivery.http` | Fulfilment Service Framework entry |
| Service Profile | `fulfillment.delivery.profile` | Service timeout/circuit-breaker configuration |
| Service Credential | `fulfillment.delivery.credentials` | URL and Basic Auth credentials |
| Content Library | `RefArchSharedLibrary` | Business-managed delivery content |
| Content Asset | `delivery-same-day` | `SAME_DAY` |
| Content Asset | `delivery-next-day` | `NEXT_DAY` |
| Content Asset | `delivery-standard` | `STANDARD` |
| Organizing Content Asset | `delivery-estimation` | Delivery-content grouping |
| Custom Cache | `DeliveryEstimateCache` | Cache valid tier results; TTL 300 seconds |
| Logger | `DeliveryEstimate` | Diagnostic logs |

The exported metadata is stored under `metadata/` in the cartridge project for source control. This directory is **not automatically a directly importable Site Import & Export ZIP**; construct an import archive using the required SFCC archive structure and validate it in Business Manager. Keep the image referenced by Content Assets (`images/delivery/delivery-truck.png`) available in the appropriate content library static resources.

### Business-user instructions

1. In Business Manager, open **Merchant Tools → Content → Libraries**.
2. Select `RefArchSharedLibrary`.
3. Edit `delivery-same-day`, `delivery-next-day`, or `delivery-standard` as needed.
4. Save/apply the Content Asset and verify the matching PDP variant. No cartridge deployment is needed for supported content edits.
5. To disable the feature, set `enableDeliveryEstimate` to `false` for `RefArch` and reload the PDP.

Copy and images are managed in the Content Asset body. Styling embedded in asset markup may be edited by business users, but styling defined in cartridge SCSS still requires deployment. Confirm the expected business-editable styling scope with the reviewer.

## Font and responsive styling

The delivery component uses Montserrat with normal weights 400, 600, and 700. The delivery stylesheet loads it through the Google Fonts CSS API with `display=swap`; the font was verified in Chrome DevTools **Rendered Fonts** as Montserrat from a network resource. The component uses CSS container queries for PDP-column responsiveness. Verify the Google Fonts domains are permitted by the storefront Content Security Policy in each target environment.

## Caching and resilience

- `DeliveryEstimateCache` is configured with a **300-second TTL**; the frontend also avoids redundant requests.
- Successful, validated tiers are cached. Invalid/failed service responses are not cached as successful estimates.
- The PDP uses asynchronous requests and a neutral fallback if the estimate cannot be retrieved.
- The browser-side AJAX timeout was configured as **2500 ms** during testing. Confirm the Business Manager service timeout independently; a browser timeout does not necessarily cancel an outbound server request.
- Keep the cache enabled for cache-specific acceptance tests. A disabled cache cannot prove failure-exclusion behavior.

## Build and deployment

Run these commands from `storefront-reference-architecture/cartridges/app_custom_delivery`:

```bash
../../node_modules/.bin/webpack --config webpack.config.js
../../node_modules/.bin/sass cartridge/client/default/scss/deliveryEstimate.scss cartridge/static/default/css/deliveryEstimate.css --style=compressed --no-source-map
```

Upload the cartridge using Prophet, then verify the cartridge path places `app_custom_delivery` before `app_storefront_base` where overrides are required. Import/configure the required Business Manager metadata, service, library, image, site preference, and custom cache separately. Do not deploy credentials through Git.

From the SFRA repository root, run applicable project checks:

```bash
npm run lint
npm run test
```

Confirm the root scripts actually include the custom cartridge and record their results in the PR.

## Testing and evidence

PDP test URL: [RefArch product page](https://bdcl-011.my.commercecloud.salesforce.com/on/demandware.store/Sites-RefArch-Site/en_US/Product-Show?pid=TG720M)

Controller example: [Delivery-Estimate](https://bdcl-011.my.commercecloud.salesforce.com/on/demandware.store/Sites-RefArch-Site/en_US/Delivery-Estimate?sku=061492215617M&country=US)

See `testfile.md` for positive/negative cases and `configuration.md` for detailed BM IDs and export instructions. Attach PDP screenshots, Chrome Network/Rendered Fonts evidence, and redacted custom logs to the PR.
