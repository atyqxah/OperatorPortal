## Order and Poslaju Delivery API

This document describes two internal API endpoints used by the loyalty-admin service to
create courier orders with Pos Laju and to retrieve grouped orders for poslaju delivery.

Endpoints covered:
- `POST /api/order/createPosLajuOrder` — create a Pos Laju order for a parent order and optional child orders.
- `POST /api/order/getItemDelivery` — retrieve grouped orders for delivery within a date range.

---

## POST /api/order/createPosLajuOrder

Purpose
: Create a shipping order in Pos Laju for a logical order group (a parent order and optional children),
	validate the orders and receiver data, send parcel + receiver details to Pos Laju, and persist the returned
	tracking / shipment data back into the orders (marking them as PROCESSING and adding extendedField info).

Method
: POST

Request body (JSON)
:
Required fields:
- `companyId` (string) — company identifier used to scope DB queries and token retrieval.
- `parentOrderId` (string) — the order ID considered the parent/primary order.
- `parcel_details` (object) — parcel metadata sent to Pos Laju. Must include numerical fields:
	- `weight` (number)
	- `length` (number)
	- `width` (number)
	- `height` (number)
	- `parcel_notes` (string, optional)

Optional:
- `childrenOrderIds` (string[]) — an array of child order IDs to combine with the parent when building the parcel contents.
- `remark` (string) — order remark 
- `isInsured` (boolean) — whether the shipment should be insured
- `insuranceAmount` (string) — the insurance coverage amount (required if `isInsured` is true)

Validation
:
This endpoint runs `validateCreateOrderPayload` which enforces the presence and types of the fields above.
If validation fails, the endpoint returns 400 with a JSON `errors` array describing the problems.

Behavior / Implementation notes
:
1. The endpoint extracts `companyId`, `parentOrderId`, and optional `childrenOrderIds` from the request body.
2. A Pos Laju bearer token is obtained via `getPosLajuToken(companyId)` (which will request and cache a token if needed).
3. The fulfillment configuration (static data required by Pos Laju) is fetched via `getFulfillmentConfiguration()`. If `isInsured` is true and `insuranceAmount` is provided, an `added_services` array containing insurance details is added to the configuration.
4. The server loads the parent and any child orders using `getOrders(companyId, { orderIds })` and validates each order's receiver and
	 address using `validateOrderReceiver`. This validates the presence of companyUser, address/addressSnapshot, phones, and order items.
5. All `orderItem` arrays are flattened to produce `itemDetails` expected by Pos Laju. Each item maps to:
	 `{ item_description, quantity, hscode, value }`.
6. A `parcel_details` array is assembled (the implementation currently sends a single parcel entry containing combined items).
7. The combined payload (`receiver`, `parcel_details`, plus `fulfillmentConfig`) is sent to Pos Laju via `createPosLajuOrder(token, fullOrderData)`.
8. On success, the local orders are updated via `updateOrderData(companyId, parentOrderId, posLajuRes, childrenOrderIds, remark, isInsured, insuranceAmount)` which:
	 - marks parent and children status to `READY_FOR_PICKUP`,
	 - sets `isShipped` to false,
	 - adds remark to the order's remark array if provided,
	 - persists `extendedField` on parent: `{ isParent: true, childrenOrderIds, posLajuData, parcelDetails, remark?, insurance? }`, and on children: `{ isChild: true, parentOrderId, posLajuData, parcelDetails, remark?, insurance? }`,
	 - includes insurance information in `extendedField.insurance: { amount }` if `isInsured` and `insuranceAmount` are provided.

Responses
:
- `200 OK` — `{ success: true, data: <posLajuResponseData> }` on success (the controller returns the `data` part of Pos Laju response).
- `400 Bad Request` — `{ success: false, message: 'Validation failed', errors: [...] }` when payload validation fails.
- `500 Internal Server Error` — generic server error response when an unexpected error occurs.

Example request
:
{
	"companyId": "9d568e90-...",
	"parentOrderId": "7b203a91-...",
	"childrenOrderIds": ["d4a7a87e-..."],
	"parcel_details": {
		"weight": 1.2,
		"length": 10,
		"width": 10,
		"height": 5,
		"parcel_notes": "Fragile"
	},
	"remark": "Handle with care",
	"isInsured": true,
	"insuranceAmount": "50.00"
}

Example successful response (shape)
:
{
	"success": true,
	"data": {
		"tracking_number": "PL123456789",
		"tracking_url": "https://poslaju.example/track/PL123456789",
		...other provider fields
	}
}

---

## POST /api/order/getItemDelivery

Purpose
:
Return grouped orders suitable for fulfillment/delivery reporting. Groups include:
- processing order groups (orders with status PROCESSING and not yet shipped) grouped by same companyUser + address,
- other orders grouped by parent/child relationships stored in `extendedField`.

Method
:
POST

Request body (JSON)
:
- `companyId` (string) — company Id for filtering orders.
- `startAt` (string, optional) — start date for filtering orders. Recommended format: `YYYY-MM-DD`.
- `endAt` (string, optional) — end date for filtering orders. Recommended format: `YYYY-MM-DD`.
- `status` (string, optional) — filter by order status (e.g., `COMPLETED`, `PROCESSING`).

Date handling and timezone
:
- Dates should be sent as `YYYY-MM-DD` to avoid `Invalid Date` when constructing `new Date(startAt)` in JavaScript.
- The implementation sets the end date's time to the end of day by calling `eDate.setUTCHours(23, 59, 59, 999)`. Note that using `setUTCHours` means the end-of-day boundary is set in UTC; depending on the server timezone you may prefer `setHours(23,59,59,999)` for local-time end-of-day.

Behavior / Implementation notes
:
1. The endpoint parses `startAt` / `endAt` (or uses defaults) and queries orders via `getOrders(companyId, { sDate, eDate, status })`.
2. `groupProcessingOrders(orderEntries)` builds groups for orders currently in `PROCESSING` (and not shipped) by combining orders that share `companyUser.id` and `address.id`. The result is an array of `GroupedOrder` objects: each has the parent order object and `children: OrderEntry[]`.
3. `groupOrdersByParentChild` groups remaining non-processing orders using the `extendedField` on orders (`isParent`, `childrenOrderIds`, `isChild`, `parentOrderId`). Orders without parent/child data are treated as solo groups.
4. `attachMissingParentsAndChildren` runs additional logic to ensure completeness:
	 - If a parent references children that are outside the date range, those child order IDs are fetched (ignoring the date filter) and attached to the parent.
	 - If a child references a parent that is outside the date range, the parent is fetched and returned with its children.
	 This ensures parent-child groups are complete even when some members fall outside the requested date window.
5. The final return is an array of grouped orders: parent/child groups.

Response shape
:
Array of grouped orders where each element has at least:
- `id` (string) — parent order id
- other parent order fields (status, companyUser, address, createdAt, ...)
- `children` (array) — list of child order objects (each contains id, createdAt, orderItem, etc.)

Example request
:
{
	"companyId":"7b203a91-..."
	"startAt": "2024-11-19",
	"endAt": "2024-11-19",
	"status": "COMPLETED"
}

Example response (simplified)
:
[
	{
		"id": "7b203a91-...",
		"status": "COMPLETED",
		"companyUser": { "id": "...", "name": "Alice" },
		"address": { "id": "a1", "line1": "..." },
		"children": [
			{ "id": "d4a7a87e-...", "createdAt": "2024-11-20T...", "orderItem": [...] }
		]
	},
	{
		"id": "solo-order-...",
		"status": "COMPLETED",
		"children": []
	}
]

Edge cases and notes
:
- Always send dates as `YYYY-MM-DD`. `DD-MM-YYYY` will result in `Invalid Date` when used with `new Date(...)`.
- Because parents and children can be created on different dates, the server explicitly fetches missing parent/child records by ID to ensure groups are complete regardless of the date filter.
- The grouped results are intended for display or export to fulfillment systems — any update to shipping/tracking should still go through the `createPosLajuOrder` flow so `extendedField` and order statuses remain consistent.
- Validation and security: both endpoints assume the caller provides a valid `companyId` and appropriate auth is handled elsewhere (middleware).

---

## POST /api/order/postcode

Purpose
: Lookup city and state information for a given Malaysian postcode using the Pos Laju postcode API service.

Method
: POST

Request body (JSON)
:
Required fields:
- `postcode` or `postCode` (string) — 5-digit Malaysian postcode to lookup

Validation
:
- Session must contain valid `companyId`
- Postcode must be exactly 5 digits after trimming whitespace
- Returns 400 error for invalid company or invalid postcode format

Behavior / Implementation notes
:
1. The endpoint extracts `companyId` from the user session for authentication and API access.
2. Validates the postcode format (must be exactly 5 digits).
3. Calls `getStateCityByPostcode(companyId, postcode)` which:
   - Obtains a Pos Laju bearer token via `getPosLajuToken(companyId)`
   - Makes a POST request to the Pos Laju postcode API with the postcode
   - Handles authentication and parsing of the response
4. Returns the city and state information from the Pos Laju response.

Responses
:
- `200 OK` — `{ success: true, data: <stateCityData> }` on successful lookup
- `400 Bad Request` — `{ error: 'invalid_company' }` when no valid company session
- `400 Bad Request` — `{ error: 'invalid_postcode' }` when postcode format is invalid
- `500 Internal Server Error` — `{ success: false, message: <errorMessage>, detail: <errorDetail> }` for API errors

Example request
:
```json
{
  "postcode": "50450"
}
```

Example successful response
:
```json
{
  "success": true,
  "data": {
    "city": "Kuala Lumpur",
    "state": "Wilayah Persekutuan Kuala Lumpur"
  }
}
```

Example error responses
:
```json
// Invalid postcode format
{
  "error": "invalid_postcode"
}

// API error
{
  "success": false,
  "message": "Postcode API error 401: Unauthorized",
  "detail": null
}
```

Technical details
:
- Uses the same Pos Laju authentication system as the order creation endpoint
- Requires valid environment variables: `POS_LAJU_POSTCODE_URL`, `POS_LAJU_CLIENT_ID`, `POS_LAJU_CLIENT_SECRET`, `POS_LAJU_GRANT_TYPE`, `POS_LAJU_ACCOUNT_ID`
- Handles JSON parsing errors gracefully and logs debugging information
- Response data is extracted from `payload?.resData?.StateAndCity` or fallback properties

Authentication requirements
:
- Valid user session with `companyId`
- Pos Laju API credentials configured in environment variables
- Active bearer token (automatically obtained and cached)

---

Edge cases and notes
:
- Always send dates as `YYYY-MM-DD` for the delivery endpoints. `DD-MM-YYYY` will result in `Invalid Date` when used with `new Date(...)`.
- For postcode lookup, only 5-digit Malaysian postcodes are supported
- Because parents and children can be created on different dates, the delivery endpoint explicitly fetches missing parent/child records by ID to ensure groups are complete regardless of the date filter.
- The grouped results are intended for display or export to fulfillment systems — any update to shipping/tracking should still go through the `createPosLajuOrder` flow so `extendedField` and order statuses remain consistent.
- Validation and security: all endpoints assume the caller provides a valid `companyId` and appropriate auth is handled via session middleware.

---