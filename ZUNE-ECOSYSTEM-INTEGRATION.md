# ZUNE Ecosystem Integration — ZUNE ACTS Seller Surface

Status: integration baseline / Phase 0.

## Seller ownership
ZUNE ACTS owns seller/store operations: seller-scoped product editing, inventory, variants, store profile, seller order processing, buyer conversations, seller analytics, seller delivery handover and seller earnings/payout requests.

## Admin-controlled capabilities consumed by Seller
- Seller approval, verification state and store eligibility.
- Categories, product attributes, moderation outcomes and publishing rules.
- Product-card policy and store/dashboard template publication.
- Coupon and promotion rules; sponsored-ad approval and billing constraints.
- Commission schedule and authoritative seller ledger/settlement state.
- Delivery pricing, assignment eligibility, delivery status and dispute outcomes.
- Seller notification templates, support and account/security policy.

## Integration requirements
1. Every seller query and mutation must resolve the authenticated seller and authorized store server-side; never trust a browser-provided seller/store ID.
2. Seller may edit permitted product/store fields, but cannot approve their own account, override moderation, set payment confirmation, change commission rules or credit their wallet.
3. Earnings and wallet are read models of authoritative ledger/settlement records. Payout requests must be idempotent and reviewed/processed through authorized workflows.
4. Order and delivery transitions must follow the shared state machine; seller dispatch/handover is not buyer delivery confirmation.
5. Admin-published templates and product-card policies are consumed by Seller; seller-owned storefront content remains distinct from global Marketplace themes.
6. Preserve seller portal authentication and existing RLS. Do not introduce parallel seller identities or bypass store-password/session rules.
7. Use the authenticated Gateway for coordinated cross-surface reads/writes only after the route is implemented, permissioned and tested.

## Phased work
- P1: categories, product policy, templates, store settings and seller feature permissions.
- P2: seller promotions/coupons/ads, order totals and commission visibility.
- P3: seller delivery queue, dispatch/handover, driver assignment and delivery exceptions.
- P4: earnings, wallet, payout request, notifications, messages and analytics.
- P5: buyer/seller/driver end-to-end and seller identity/RLS regression.

## Acceptance tests
- Seller A cannot read or mutate Seller B's products, orders, store, earnings, messages or delivery records.
- Product changes obey moderation and visibility rules.
- Seller sees only campaigns and coupons applicable to their store.
- Commission and earnings match the authoritative order/ledger records.
- Seller handover cannot mark buyer receipt or release driver payout.
- All buttons perform their labelled action and report real backend errors.
