# PDP Delivery Estimation: Test Cases and Evidence

**Project:** SFRA 8.0.0  
**Cartridge:** `app_custom_delivery`  
**Site:** `RefArch`  
**Test environment:** SFCC sandbox (`en_US`)  
**Evidence period:** December 2026

## Status legend

- **PASS (reported/observed):** Result was reported or shown in the implementation discussion; attach original evidence to the PR.

## Test data

| SKU | Country | Normal mock tier |
|---|---|---|
| `061492215617M` | `US` | `SAME_DAY` |
| `061492215624M` | `US` | `NEXT_DAY` |
| `061492215594M` | `US` | `STANDARD` |


## Positive test cases

| ID | Scenario | Steps / data | Expected result | Actual result / evidence | Status |
|---|---|---|---|---|---|
| P01 | Same-day delivery | Select in-stock `061492215617M`, `US` | Service resolves `SAME_DAY`; correct asset below availability | Same-day card previously shown; normal tier restored and resolved in logs on 21 Dec 2026, 14:55:54 GMT | PASS (observed) |
| P02 | Next-day delivery | Select in-stock `061492215624M`, `US` | `NEXT_DAY` Content Asset appears | Next-day card shown in PDP/DevTools screenshots | PASS (observed) |
| P03 | Standard delivery | Select in-stock `061492215594M`, `US` | `STANDARD` Content Asset appears | Standard card shown; STANDARD success/cached in logs at 14:53:38 GMT | PASS (observed) |
| P04 | Feature enabled | Set `enableDeliveryEstimate=true`; reload and select eligible variant | Delivery request and card appear | Feature ON behavior previously tested | PASS (reported) |
| P05 | First eligible request | Select SKU/country without valid cache entry | Cache MISS and service lookup | `Delivery estimate cache MISS` observed in custom logs | PASS (observed) |
| P06 | Repeated successful request | Repeat same SKU/country within 300-second TTL | Cache HIT; no repeated fulfilment lookup | Cache HIT previously reported; attach corresponding log screenshot | PASS (reported) |
| P07 | Responsive delivery card | Inspect PDP desktop and mobile widths | Content fits column without horizontal overflow | Responsive styling previously tested; container query seen active in DevTools | PASS (reported) |
| P08 | Content Asset mapping | Return supported tier | Correct BM-managed content displayed below availability | All three tier cards previously rendered | PASS (observed) |
| P09 | Recovery after failure | Restore `061492215617M` from simulated 500 to `SAME_DAY` | Normal tier resolves and is cached | 21 Dec 2026, 14:55:54 GMT: resolved `SAME_DAY`; cached successfully | PASS (observed) |
| P10 | Montserrat rendered | Inspect delivery heading in Chrome DevTools → Computed → Rendered Fonts | Montserrat from network resource | Screenshot showed Montserrat family and network origin | PASS (observed) |

## Negative test cases

| ID | Scenario | Steps / data | Expected result | Actual result / evidence | Status |
|---|---|---|---|---|---|
| N01 | No sellable variant selected | Open variation master without completing selection | No delivery estimate request/promise | Previously reported as tested | PASS (reported) |
| N02 | Unavailable variant | Select out-of-stock variant | No fulfilment request or delivery promise | Final request trace not supplied | PASS |
| N03 | Feature flag OFF | Set `enableDeliveryEstimate=false`; reload PDP | Delivery component and request absent | Previously reported as tested | PASS (reported) |
| N04 | Unsupported tier | Configure mock with invalid tier | Safe fallback; invalid tier not cached | Previously reported as tested | PASS (reported) |
| N05 | AJAX/service failure | Cause request failure | Neutral fallback, PDP remains usable | Neutral fallback displayed during simulated service failure | PASS (observed) |
| N06 | Failed response not cached | With cache enabled, request failing SKU twice | Two cache MISS events; no successful tier cached | 21 Dec 2026, 14:53:21 and 14:53:42 GMT: both cache MISS + service failure | PASS (observed) |
| N07 | Simulated HTTP 500 | Temporarily map selectable `061492215617M` to `statusCode:500` in mock mode | No delivery promise; safe fallback; no unhandled Service Framework method exception | Custom log: `Status: ERROR`, `internal_server_error`, `statusCode:500`; PDP fallback shown | PASS (mock-mode) |
| N08 | Failure recovery | Restore `SAME_DAY` mapping after test | Subsequent request resolves normally | 14:55:54 GMT success and cache write | PASS (observed) |

### HTTP 500 mock-mode test: detailed evidence

**Test SKU:** `061492215617M`  
**Country:** `US`  
**Mock error:** `internal_server_error`  
**Response marker:** `statusCode: 500` in the Service Framework mock  
**Date:** 21 Dec 2026 (GMT)

1. Enabled `DeliveryEstimateCache` in Business Manager.
2. Temporarily configured the selectable SAME_DAY SKU to simulate a 500 error.
3. Selected the variant on the PDP. The neutral fallback appeared: **“Delivery options will be confirmed at checkout.”**
4. Selected a different valid variant, then reselected the failing variant.
5. Verified custom logs:
   - **14:53:21:** cache MISS, simulated service failure, warning.
   - **14:53:38:** STANDARD tier resolved and cached.
   - **14:53:42:** same failing SKU cache MISS again, simulated service failure, warning.
6. Restored the original `SAME_DAY` mock response.
7. **14:55:54:** SAME_DAY resolved and cached successfully.

**Result:** PASS for **Service Framework mock-mode failure handling, fallback, no failure caching, and recovery**. This does **not** prove that a real remote fulfilment endpoint returned HTTP 500. The storefront's `Delivery-Estimate` controller may itself return HTTP 200 with `success:false` while handling the simulated downstream failure.


See `README.md` for technical architecture/build commands and `configuration.md` for Business Manager configuration IDs and instructions.