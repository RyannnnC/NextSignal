# ADR 0009: Ant Design as the web component library

- Date: 2026-12-05
- Status: Owner approved

NextSignal uses Ant Design 6 for web UI controls and feedback. This supersedes ADR 0003's interim component-library position. The root theme applies NextSignal's palette, fonts and sizing. The Ant Design Next.js registry supplies first-render styles for the App Router. Both packages are MIT-licensed. Keep applicable notices with distributed assets.

Keep one CSS-in-JS version across Ant Design and the style registry so both use the same React style context. Verify the resolved versions after upgrading either package.

Use the shared feedback components for alerts and loading and prefer library controls when the component expresses the interaction more clearly. Keep semantic markup for navigation and research content, CSS Modules for page layout, and Recharts for data visualisation. The featured free preview uses BorderBeam with a static border in reduced-motion mode.

The browser UI uses the existing service configuration and private project and authentication interfaces. Availability labels, disclosures and authorisation stay in place. Rolling back this decision requires reverting the web presentation and its npm dependencies. Data and service configuration are independent of this decision.
