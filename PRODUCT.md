# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Two partners who run a small 3D-printing workshop in Mexico (one Bambu Lab P2S printer). Both see and edit everything. They use the app in three situations, all confirmed:
- On the phone, selling in person (bazaar, fair, delivery): charging fast, standing, often one-handed.
- On the phone, in the workshop next to the printer: quoting, marking what was printed, checking filament left.
- On a computer, administering: reviewing quotes, profit and the calendar calmly.

## Product Purpose
Quote, fabricate and sell 3D-printed pieces knowing exactly what each one costs and earns, and see when the investment (printer, filament) is recovered. Success: a sale is charged in seconds, a quote is trustworthy, and the partners know at a glance what is in stock, reserved, owed and earned.

## Positioning
Built around the workshop's own cost model: material from the actual spool chosen, print hours, electricity at the real CFE tariff, printer wear, fixed costs per print hour, packaging and margin, with wholesale per print plate. Figures (designs already printed) carry stock and a base quote, so selling by unit and re-quoting at today's prices are one tap away.

## Operating Context
- Flow: Calculadora → Cotización → Fabricar (pieza, discounts filament) → existencias or reserved for a client → Punto de venta (ticket by unit) → Calendario and Resumen (profit, energy, ROI).
- Works offline (Firestore cache); writes sync when signal returns.
- Money in MXN, integer cents; prices with IVA 16 %.
- Spanish (Mexico) UI.

## Capabilities and Constraints
- Stack: React 19, TypeScript, Vite, Tailwind 4, react-router 7, Firebase (Firestore + Google sign-in), deployed on Vercel as a PWA.
- Nothing is hard-deleted from the app: archive with confirmation, a reason and an audit record.
- Light and dark theme with a selector.
- Sections: Resumen, Punto de venta, Calculadora, Cotizaciones, Piezas, Figuras, Filamentos, Inversiones, Calendario, Configuración, Catálogos.

## Brand Commitments
- Name in the app: "Capa a Capa" (demo) / business "3D Print D". Existing green brand and logo; a new visual style for the whole app was requested (Dec 2026), so colors, type and style are open.

## Evidence on Hand
- Real business data lives only in production; the demo (`npm run demo`) has synthetic sample data.
- Product photographs of the figures WILL be added by the partners (confirmed Dec 2026): every figure needs a photo slot and a good no-photo fallback until then. None exist yet; never fake them. Do not invent customers, sales figures or testimonials.

## Product Principles
- Selling must be the fastest path in the app.
- Every price shows where it comes from (the breakdown is always reachable).
- What is in stock, reserved for a client, and pending must never be confused.
- Destructive actions are confirmed, explained and audited.

## Accessibility & Inclusion
- Phone-first touch targets (at least 44 px), usable one-handed while selling; readable in daylight outdoors.
