# PDP Delivery Estimation: Business Manager Configuration

**Project:** SFRA 8.0.0  
**Cartridge:** `app_custom_delivery`  
**Site:** `RefArch`  
**Purpose:** Reproduce the Business Manager setup for the PDP Delivery Estimation feature.

## 1. Configuration inventory

| Component | ID / Name | Purpose | Configuration location |
|---|---|---|---|
| Site | `RefArch` | Site receiving the feature | Business Manager site selector |
| Custom Site Preference | `enableDeliveryEstimate` | Boolean feature flag | Merchant Tools → Site Preferences → Custom Preferences (group varies) |
| Service | `fulfillment.delivery.http` | Fulfilment request | Administration → Operations → Services |
| Service Profile | `fulfillment.delivery.profile` | Timeout, circuit breaker, rate limits | Administration → Operations → Services → Profiles |
| Service Credential | `fulfillment.delivery.credentials` | Base URL, username, password | Administration → Operations → Services → Credentials |
| Content Library | `RefArchSharedLibrary` | Brand-managed delivery assets | Merchant Tools → Content → Libraries |
| Content Asset | `delivery-estimation` | Organizing asset | Library content |
| Content Asset | `delivery-same-day` | `SAME_DAY` content | Library content |
| Content Asset | `delivery-next-day` | `NEXT_DAY` content | Library content |
| Content Asset | `delivery-standard` | `STANDARD` content | Library content |
| Static image | `images/delivery/delivery-truck.png` | Truck visual referenced by tier assets | Library static resources |
| Custom Cache | `DeliveryEstimateCache` | Cache validated delivery tiers | `caches.json` and BM custom cache management |
| Logger prefix/category | `DeliveryEstimate` / `DeliveryEstimate` | Service and cache diagnostics | Administration → Operations → Custom Log Settings |

> **Verify before importing:** The exact custom preference group ID, service profile timeout/circuit-breaker values, and target-environment credentials are not established by the supplied screenshots. Do not invent or hardcode them.

## 2. Custom Site Preference

**ID:** `enableDeliveryEstimate`  
**Type:** Boolean  
**Exported value for `RefArch`:** `true`  
**Effect:** Enables PDP delivery-estimate requests for eligible variants; `false` disables the feature on newly loaded PDPs.

The site preference definition is a custom attribute of the `SitePreferences` system object. The **definition** and **site-specific value** are separate export concerns.

### Exported value

```xml
<?xml version="1.0" encoding="UTF-8"?>
<preferences xmlns="http://www.demandware.com/xml/impex/preferences/2007-03-31">
    <custom-preferences>
        <all-instances/>
        <preference preference-id="enableDeliveryEstimate">true</preference>
    </custom-preferences>
</preferences>
```

The `<all-instances/>` element is retained from the Business Manager export. The site association comes from the export archive path, not from this element alone.

**Source-controlled location:** `metadata/sites/RefArch/preferences.xml`  
**Definition:** `metadata/meta/system-objecttype-extensions.xml`

**Verify:** Search the metadata definition for `enableDeliveryEstimate` and confirm Boolean type. Then toggle the preference in BM and refresh the PDP to test ON/OFF behavior.

## 3. Service Framework

**Service ID:** `fulfillment.delivery.http`  
**Profile:** `fulfillment.delivery.profile`  
**Credential:** `fulfillment.delivery.credentials`

The service is created in `cartridge/scripts/services/fulfillmentService.js` using `LocalServiceRegistry.createService()`.

### Contract

```http
GET {ENDPOINT}/fulfillment?sku={sku}&country={country}
Authorization: Basic <base64(username:password)>
Accept: application/json
```

Successful response (HTTP 200):

```json
{"sku":"061492215617M","country":"US","tier":"SAME_DAY"}
```

Error response (HTTP 400/401/500):

```json
{"error":"internal_server_error","message":"Simulated fulfilment service failure"}
```

The implementation reads `getUser()`, `getPassword()`, and `getURL()` from the configured service credential. It sets a GET URL with URL-encoded SKU/country, adds the Basic Authorization header, and parses JSON responses. It checks supported tiers and that returned SKU/country match the request.

**Security:** Do not commit service credential passwords, tokens, or raw Authorization headers. Exported service configuration must be inspected and sanitized before committing. Configure secrets separately in each environment.

### Mock mode

The story permits a Service Framework stub. This project uses `mockCall()` and:

`cartridge/scripts/mock/fulfillment-mock-responses.json`

| SKU | Country | Normal tier |
|---|---|---|
| `061492215617M` | `US` | `SAME_DAY` |
| `061492215624M` | `US` | `NEXT_DAY` |
| `061492215594M` | `US` | `STANDARD` |

For a sandbox-only resilience demonstration, the selectable SKU `061492215617M` was temporarily changed to a simulated `statusCode: 500`, `error: internal_server_error` response. After testing, its normal `SAME_DAY` mapping was restored. This tests **mock-mode failure handling**, not a remote server's HTTP 500 or actual outbound Basic Auth transmission.

## 4. Content library and assets

**Library ID:** `RefArchSharedLibrary`  
**Business Manager:** Merchant Tools → Content → Libraries

| Content Asset ID | Display name | Usage |
|---|---|---|
| `delivery-estimation` | Delivery Estimation | Organizing content asset |
| `delivery-same-day` | delivery Same Day | `SAME_DAY` tier |
| `delivery-next-day` | delivery Next Day | `NEXT_DAY` tier |
| `delivery-standard` | Delivery Standard | `STANDARD` tier |

All four were merged into a validated, well-formed `library.xml` using the namespace:

`http://www.demandware.com/xml/impex/library/2006-10-31`

**Source-controlled location:** `metadata/libraries/RefArchSharedLibrary/library.xml`

The tier Content Assets include editable HTML for labels, headings, descriptions, badges, icons, and the truck image. Their body references:

`images/delivery/delivery-truck.png?$staticlink$`

Ensure the image is included in the appropriate library static resources when moving the configuration. Content edits in BM can be made without a code deployment; SCSS-only changes still require a deployment.

### Business-user editing procedure

1. Select `RefArch` in Business Manager.
2. Open Merchant Tools → Content → Libraries → `RefArchSharedLibrary`.
3. Open the Content Asset corresponding to the desired tier.
4. Edit the approved copy, image reference, or asset HTML/styling; save/apply changes.
5. Select an in-stock test variant that returns that tier and verify the PDP below availability.
6. To disable the feature, change `enableDeliveryEstimate` to `false` and reload the PDP.

Avoid changing the Content Asset IDs or CSS class names without coordinating with development; the storefront mapping and styling depend on them.

## 5. Cache configuration

**ID:** `DeliveryEstimateCache`  
**TTL:** `300` seconds

Files:

- `app_custom_delivery/caches.json`
- `app_custom_delivery/package.json` registers `"caches": "./caches.json"`

In Business Manager, verify the custom cache is enabled when testing HIT/MISS behavior. Validated successful tiers are cached; failed/invalid responses must not be cached as successful results.

**Observed evidence (21 Dec 2026):** A simulated failure for `061492215617M` produced cache MISS at 14:53:21 and 14:53:42 GMT. After restoring the valid mapping, the service resolved `SAME_DAY` and cached it at 14:55:54 GMT. A successful `STANDARD` tier was also cached at 14:53:38 GMT.

## 6. Custom logging

**Logger prefix/category:** `DeliveryEstimate` / `DeliveryEstimate`

```javascript
Logger.getLogger('DeliveryEstimate', 'DeliveryEstimate');
```

**Business Manager:** Administration → Operations → Custom Log Settings

Sandbox settings previously used: DEBUG enabled for diagnostics; root WARN. Recheck actual target-instance settings. Prefer WARN/ERROR in production and do not log credentials, raw Authorization headers, or unnecessary shopper information.

Custom Log Settings are operational configuration; document and capture screenshots of the target instance rather than assuming they are included in a site export. Relevant messages include cache MISS/HIT, resolved tiers, invalid responses, and service failures.

## 7. Montserrat and responsive styling

The PDP registers `deliveryEstimate.css` and `deliveryEstimate.js`. Montserrat is loaded through a Google Fonts CSS import in the delivery SCSS entry point using `display=swap` and weights 400, 600, 700. The delivery component explicitly sets Montserrat on its text elements so SFRA's global Dosis heading style does not override it.

Chrome DevTools confirmed Montserrat rendered from a network resource. The card uses container queries for responsive layout. In target environments, verify Google Fonts requests are allowed by Content Security Policy, and inspect rendered font, mobile overflow, accessibility, and layout shifts.

## 8. Source-control organization

```text
app_custom_delivery/
├── cartridge/                      # Runtime implementation
├── metadata/                       # BM configuration source files
│   ├── libraries/
│   │   └── RefArchSharedLibrary/
│   │       └── library.xml
│   ├── meta/
│   │   └── system-objecttype-extensions.xml
│   ├── sites/
│   │   └── RefArch/
│   │       └── preferences.xml
│   └── services.xml
├── caches.json
├── package.json
└── README.md
```

This is a **Git/source organization**, not necessarily a directly importable Site Import & Export ZIP. For deployment, reconstruct the precise archive layout required by SFCC, validate in BM, and import the appropriate data units. Keep exported library static files alongside the import package.

## 9. Export / deployment checklist

- [x] Exported Content Assets; merged four into one `library.xml` and validated XML.
- [x] Exported Service Framework configuration.
- [x] Exported System Object Metadata.
- [x] Exported `enableDeliveryEstimate = true` preference value.
- [ ] Confirm the preference definition and archive paths in the final package.
- [ ] Include delivery image/static resources if required.
- [ ] Inspect all XML/ZIP exports for secrets and unrelated data.
- [ ] Document target-environment service profile values and credential setup.
- [ ] Capture Custom Log Settings screenshot or configuration record.
- [ ] Test a clean import in the intended target environment.

## 10. Build and verification commands

From `storefront-reference-architecture/cartridges/app_custom_delivery`:

```bash
../../node_modules/.bin/webpack --config webpack.config.js
../../node_modules/.bin/sass cartridge/client/default/scss/deliveryEstimate.scss cartridge/static/default/css/deliveryEstimate.css --style=compressed --no-source-map
```

Upload via Prophet. From the SFRA repository root, run applicable `npm run lint` and `npm run test` scripts, and verify their coverage of this cartridge.

For functional tests and the simulated 500 evidence, see `testfile.md`. For architecture and deployment overview, see `README.md`.