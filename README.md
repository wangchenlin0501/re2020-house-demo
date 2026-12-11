# RE2020 House

A presentation companion showing six fixed design scenarios, from the course baseline to the final V5. Each step pairs an architectural change with its precomputed Pléiades results.

Open `index.html` in a WebGL-enabled browser, or serve this directory as a static site. All runtime assets are included and the page makes no network requests. There is no build step.

- Use **← / →** or the timeline to change versions.
- Drag to orbit, right-drag to pan and scroll or pinch to zoom. The view menu offers south, east and overhead cutaways. **Reset view** restores the guided camera.
- The result deltas compare complete consecutive Pléiades versions. The V1 component panel compares the exported construction U-values and calculates the percentage change in transmission per square metre at the same temperature difference.
- English is the default. Use the language control to switch to French or Simplified Chinese.
- V1 includes six selectable insulation details. Every detail displays the same whole-package V1 results.
- Dark ticks in the indicator bars mark the limit for the selected version. The bars use a fixed scale for each indicator across versions.
- The Article 23.2 area check appears separately from the six indicators. The model is a schematic reconstruction.

Three.js r128 and OrbitControls are bundled under the [three.js MIT license](libs/LICENSE-three.txt).
