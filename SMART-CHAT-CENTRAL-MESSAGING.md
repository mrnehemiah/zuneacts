# Smart Chat Central Messaging — Seller contract

ZUNE ACTS owns seller/store workflows. Smart Chat is the central customer messaging and notification surface, not a replacement for seller operations or the existing seller-to-buyer conversation workflow.

## Events
- Seller order received, accepted, prepared, rejected/cancelled where customer-visible.
- Dispatch/handover and delivery progress when relevant to the buyer.
- Store status, moderation outcomes and seller support replies for the affected account.
- Seller operational alerts are delivered only to the linked seller identity, not to buyers.

## Rules
- Resolve store, seller and buyer recipients server-side.
- Seller events must not expose another seller's orders, private customer details or internal earnings/payout data.
- Never treat seller handover as buyer receipt or delivery completion.
- Preserve existing seller messages and notifications. Smart Chat is an additional delivery surface with idempotent event IDs and retries.
- Respect customer notification preferences and category/channel controls.

## Acceptance
Seller and buyer receive only their role-appropriate events; cross-store access remains blocked; failed delivery never changes order state.
