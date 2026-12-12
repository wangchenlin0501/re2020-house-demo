# RE2020 House

A presentation companion showing six fixed design scenarios, from the course baseline to the final V5. Each step pairs an architectural change with its precomputed Pléiades results.

Serve this directory as a static site in a WebGL-enabled browser. All assets are bundled and served from this site. No build step or external service is required. On HTTPS or localhost, the service worker caches the page and its assets after the first successful online load. Before a presentation, reopen the page offline in the same browser profile to check that the cache is available.

- Use **← / →**, number keys **0–5** or the timeline to change versions. Link to a scene with `?v=V3&lang=fr`. Accepted languages are `en`, `fr` and `zh`.
- Drag to orbit, right-drag to pan and scroll or pinch to zoom. Double-click a model element to focus on it. Every house view can tilt below ground level to show the underside of the site block. The view menu offers south, east and overhead cutaways. **Reset view** restores the guided camera.
- The version views show full Pléiades results and limits. In V1, toggle any combination of insulation details. The panel compares the selected combination with the V1 regulatory limits and shows its change from V0. The model highlights each selected detail and follows the most recently added detail. **Overview** or clearing the selection restores the full V1 results.
- Choose a V1 detail and open **Layers** for an exploded assembly. The layer order and labelled thicknesses follow the V1 model. The gap between layers is for visibility.
- **Compare** places the selected reference on the left and the current step on the right. Drag the divider or use its arrow keys. Both models share one camera and section. **Escape** closes the chart or current tool.
- For V2 and V3, **Sunlight** shows geometric shadows at the project latitude (48.8556° N), with +Z facing south. Select the June or December solstice and adjust solar time from 08:00 to 16:00. The shutter control changes only the preview. The shadows illustrate direct sun and do not predict illuminance, heat gains or DH.
- Select an indicator to inspect all six full-scenario values and the corresponding limits. The solid line tracks results and the dashed line tracks limits. Component highlights illustrate design relationships. Only the six full scenarios are Pléiades runs.
- English is the default. Use the language control to switch to French or Simplified Chinese.
- The latest selected V1 detail supplies the representative U-value pair. The combined transmission heat loss reduction is the sum of `A × b × (U_V0 − U_V1)` over the selected surfaces, using V0 net opaque areas and adjacent-space factors and both versions’ U-values from `Entree.xml`. For the demonstration, these shares allocate the complete V0→V1 change in Bbio, DH, Cep, Cep,nr and Ic,énergie. Ic,construction is allocated by the increase in dynamic insulation carbon from the V0/V1 ACV exports, with shared exterior and interior wall material groups split by added insulation volume. Selecting all six reconciles with the full V1 results.
- Dark ticks in the indicator bars mark the limit for the selected version. The bars use a fixed scale for each indicator across versions.
- The Article 23.2 area check appears separately from the six indicators. The model is a schematic reconstruction.

Three.js r128 and OrbitControls are bundled under the [three.js MIT license](libs/LICENSE-three.txt).
