# RE2020 House

A presentation companion showing six fixed design scenarios, from the course baseline to the final V5. Each step pairs an architectural change with its precomputed Pléiades results.

Open `index.html` in a WebGL-enabled browser, or serve this directory as a static site. All runtime assets are included and the page makes no network requests. There is no build step.

- Use **← / →** or the timeline to change versions.
- Drag to orbit, right-drag to pan and scroll or pinch to zoom. Every view can tilt below ground level to show the underside of the site block. The view menu offers south, east and overhead cutaways. **Reset view** restores the guided camera.
- The version views show full Pléiades results and limits. In V1, toggle any combination of insulation details. The panel compares the selected combination with the V1 regulatory limits and shows its change from V0. The model highlights each selected detail and follows the most recently added detail. **Overview** or clearing the selection restores the full V1 results.
- English is the default. Use the language control to switch to French or Simplified Chinese.
- The latest selected V1 detail supplies the representative U-value pair. The combined transmission heat loss reduction is the sum of `A × b × (U_V0 − U_V1)` over the selected surfaces, using V0 net opaque areas and adjacent-space factors and both versions’ U-values from `Entree.xml`. For the demonstration, these shares allocate the complete V0→V1 change in Bbio, DH, Cep, Cep,nr and Ic,énergie. Ic,construction is allocated by the increase in dynamic insulation carbon from the V0/V1 ACV exports, with shared exterior and interior wall material groups split by added insulation volume. Selecting all six reconciles with the full V1 results.
- Dark ticks in the indicator bars mark the limit for the selected version. The bars use a fixed scale for each indicator across versions.
- The Article 23.2 area check appears separately from the six indicators. The model is a schematic reconstruction.

Three.js r128 and OrbitControls are bundled under the [three.js MIT license](libs/LICENSE-three.txt).
