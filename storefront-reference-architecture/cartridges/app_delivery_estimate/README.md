# Delivery estimate cartridge

This cartridge adds an asynchronous, availability-gated delivery estimate to SFRA product detail
pages. It does not change `app_storefront_base`.

## Technical design

- `Product-Show` adds the enabled flag and request URL.
- `DeliveryEstimate-Get` validates the SKU, confirms the product is online and in stock,
  then calls the configured fulfillment service.
- The Service Framework sends `GET /fulfillment?sku={sku}&country=US` to
  `https://chalhoub-fulfillment.free.beeceptor.com` with Basic Authentication from the service
  credential. Its six-second timeout allows the approximately four-second sample response shown
  for SKU `008884304016M`. The circuit breaker, rate limit, and five-minute successful response
  cache limit failures and repeat requests. The browser timeout is eight seconds; neither wait
  blocks the PDP.
- The browser calls the route only for an available selection. It aborts stale requests, keeps a
  five-minute success cache and a short failure cache in session storage, and renders the selected
  site's localized content asset. Until a variant is selected, it shows the selection prompt rather
  than an unavailable message. The cache key includes the site and locale.
- Each tier maps to an online content asset in the site's assigned library. Missing, offline, or
  empty assets show the temporary-unavailable message and are logged.
- The region reserves space, announces updates through a status region, and provides loading,
  unavailable, and service-error messages.

Delivery estimates always use `US`, irrespective of the storefront locale.

## Install and configure

1. Add `app_delivery_estimate` before `app_storefront_base` in the site cartridge path.
2. Prepare a site archive from `cartridge/siteImport/install`. It targets site `RefArch` and the assigned
   `RefArchSharedLibrary`, which is also assigned to `RefArchGlobal`. Import the archive through
   **Administration > Site Development > Import & Export**. The library import supplies three
   example content assets visible to both sites. Before reimporting, check the existing assets,
   service credentials, and feature preference: the archive can overwrite them.
3. In **Administration > Operations > Services**, verify that `deliveryestimate.fulfillment`
   exists, uses Live mode to call Beeceptor, and references `deliveryestimate.profile` and
   `deliveryestimate.credential`. Check the Beeceptor base URL and set the Basic Auth username
   and password provided by the service owner. Never commit credentials.
4. Compile client assets from `storefront-reference-architecture` with `npm run build` (the build
   includes the custom cartridge), then deploy the cartridge including its generated static assets.
5. In **Merchant Tools > Content > Content Assets**, review and publish the three delivery assets.
   In **Merchant Tools > Site Preferences > Custom Preferences > Delivery estimates**, enable the
   feature only after the service and content assets have been configured.

The feature is off by default.

## Business usage in Business Manager

Edit the body of the corresponding content asset, including text, images, and styling, in the
site's assigned library:

| Tier | Content asset ID |
| --- | --- |
| `SAME_DAY` | `delivery-estimate-same-day` |
| `NEXT_DAY` | `delivery-estimate-next-day` |
| `STANDARD` | `delivery-estimate-standard` |

Keep the asset online and maintain a body for each supported locale. The example markup includes
responsive classes and `neutral`, `accent`, and `positive` styles. Images should use HTTPS or
site-relative URLs and appropriate alt text. Images in the delivery content scale down to fit
the card while preserving their aspect ratio. Content asset bodies are trusted storefront HTML:
restrict editing to authorized publishers and review markup before publishing. Changes can take up
to five minutes to appear in an existing browser tab. The `Enable delivery estimates` preference
turns the feature on or off for that site.

If upgrading from the earlier preference-based implementation, copy the existing tier copy, image
URLs, and styles into the content assets before enabling this version. Removing the old definitions
from the XML does not delete attributes already imported into Business Manager; remove those
obsolete attributes separately only after their content has been migrated. The example preference
import sets the feature flag to `false`; omit that file if an existing flag value must be preserved.

Montserrat is requested asynchronously from Google Fonts only on enabled PDPs, with `display=swap`
and system-font fallbacks. If the font host is unavailable, the content remains readable.

## Mock fulfillment service and resilience test

To use the built-in SFCC mock, set `deliveryestimate.fulfillment` to **Mocked** under
**Administration > Operations > Services**. The mock returns `STANDARD`, echoes the selected SKU,
and uses country `US`. Switch back to **Live** to call Beeceptor.
The selected variants must still be online and in stock.

The repo includes a small Node.js mock with no additional dependencies. Start it from the
`storefront-reference-architecture` directory:

```sh
FULFILLMENT_MOCK_USER=demo-user FULFILLMENT_MOCK_PASSWORD=demo-password node tools/mock-fulfillment-service.js
```

It listens on `127.0.0.1:8089` and implements:

| SKU | Response |
| --- | --- |
| `SAME-001` | `SAME_DAY` |
| `NEXT-001` | `NEXT_DAY` |
| `STANDARD-001` | `STANDARD` |
| `DELAY-3500` | `SAME_DAY` after 3.5 seconds |
| `ERROR-500` | HTTP 500 |

Create or reuse online, in-stock catalog variants with the test SKUs above (or change the mock's
SKU mappings to match your catalog). The storefront intentionally checks catalog availability
before calling the mock.

Quick local check:

```sh
curl -u demo-user:demo-password 'http://127.0.0.1:8089/fulfillment?sku=SAME-001&country=US'
```

The Commerce instance must reach the mock over HTTPS; expose the local mock through an approved
HTTPS tunnel or host it on a reachable HTTPS endpoint, then temporarily configure that base URL and
its credentials in the service credential. `DELAY-3500` demonstrates a slow successful response
without blocking the PDP. `ERROR-500` exercises the HTTP failure and fallback path. Restore the
Beeceptor URL and credentials afterwards.

## Manual acceptance checks

1. With the preference off, confirm the markup and client assets are absent and no service request is
   made.
2. Turn the feature on, select an in-stock variant for each tier SKU, and verify the corresponding
   content asset appears below availability. Edit and localize an asset, and verify its copy, styling,
   image, and alt text in a fresh browser session.
3. Select an out-of-stock variant and verify no fulfillment request is made.
4. Select the same SKU again within five minutes and verify the service is not called again.
5. With the local mock configured, try `DELAY-3500` and `ERROR-500`; the PDP must remain interactive.
   The delayed request should succeed and the error should show the fallback message.
6. Check a narrow viewport and verify the card remains readable and the status region is announced.
7. Take a tier asset offline or clear its body and verify that the fallback appears instead of
   stale or unrelated content.
