# Wayfare — Collaborative Group Trip Planner

A collaborative group trip planner with Google Sign-In, private per-email invitations, day-by-day itineraries, shared packing checklists, and expense splitting with calculated running balances and simplified settle-up transfers.

**Live App**: https://wayfare-trips.cloud.run  
*(Default Cloud Run URL: https://wayfare-trip-planner-856499352212.europe-west1.run.app)*

## Features

- **Trip Creation & Google Account Invitations**: Create trips with dates, currency, overview notes, and theme. Invite friends by their verified Google Account email or share a `?trip=<id>` link.
- **Private Member-Scoped Access**: Trip documents and nested subcollections (members, itinerary, packing list, expenses) are scoped strictly to joined trip members. Pending invitation emails live in a separate per-email `tripInvites` collection readable only by the trip organizer and the matching verified invitee. Accepting an invite atomically consumes it.
- **Day-by-Day Itinerary**: Add, edit, filter, and delete stops across each day of the trip with start times, categories, locations, notes, and estimated costs.
- **Shared Packing List**: Add items with quantities and optional assignees, filter by category, track live progress, and check off items with attribution.
- **Expenses & Running Balances**: Log expenses with equal or exact splits, view total group spend, per-person average, running net balances, and suggested minimum settle-up transfers with one-click settlement recording.

## Project Structure

- `src/App.tsx` — Root app orchestrating auth state, URL deep-linking, landing studio, trip hub, and trip workspace
- `src/firebase.ts` — Firebase Web SDK init (`firebase-applet-config.json`), structured error handling, and Google Sign-In (`signInWithPopup`)
- `src/hooks/useTrips.ts` — Auth-gated trip & invitation listeners and lifecycle mutations (`createTrip`, `joinTrip`, `sendInvites`, `deleteTrip`)
- `src/hooks/useTripData.ts` — Member-scoped subcollection listeners and CRUD for itinerary, packing list, and expenses
- `src/utils/balances.ts` — Currency formatting, deterministic equal-split cent distribution, running balances, and greedy settlement simplification
- `src/components/` — Editorial React UI built with Vanilla CSS (`src/index.css`)
- `server.js` — Express static server with SPA fallback and `/api/health` endpoint
- `firestore.rules` — Prototype Firestore security rules (independently audited at 4/5)
- `firebase-blueprint.json` — Entity schema reference

## Local Development

```bash
bun install
bun run dev
```

Build and start the production server:

```bash
bun run build
npm start
```

Lint Firestore security rules:

```bash
bun run lint:rules
```
