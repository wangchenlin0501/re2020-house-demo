"use strict";

window.re2020 = {
  // Net opaque area and adjacent-space adjustment from V0 Entree.xml, with V0/V1 U-values.
  // The first entry in each group supplies the representative U-value shown in the detail card.
  insulationSurfaces: {
    facade: [{ area: 64.107, b: 1, u: [0.4331, 0.1961] }],
    floor: [
      { area: 35.855, b: 1, u: [0.4747, 0.2368] },
      { area: 21.379, b: 0.8889, u: [0.5390, 0.2392] },
      { area: 21.449, b: 0.8157, u: [0.5390, 0.2392] },
      { area: 3.323, b: 0.6391, u: [0.5390, 0.2392] },
    ],
    attic: [{ area: 98.398, b: 0.9619, u: [0.4636, 0.1025] }],
    leisure: [{ area: 13.335, b: 1, u: [0.7253, 0.1961] }],
    basement: [
      { area: 5.931, b: 0.6391, u: [0.7422, 0.3646] },
      { area: 7.159, b: 0.8157, u: [0.7422, 0.3646] },
    ],
    stairs: [{ area: 14.301, b: 0.6391, u: [0.5216, 0.3646] }],
  },
  // Change in dynamic insulation carbon from the V0/V1 ACV exports, in kg CO₂e.
  // Shared exterior and interior wall material groups are split by added insulation volume.
  insulationCarbon: { facade: 458.00, floor: 542.14, attic: 3167.60, leisure: 127.02, basement: 83.40, stairs: 151.86 },
  insulation: [
    { key: "facade", label: "Exterior walls", change: "8 → 20 cm EPS", description: "Added inside the exposed ground-floor façades. The west party wall keeps its existing construction.", camera: [10, 10, 20], focus: [-0.3, 1.65, -1.2], size: 12.2 },
    { key: "floor", label: "Ground floor", change: "6 → 16 cm EPS", description: "Insulation below the heated floor over the crawlspace and unheated basement.", section: "floor-cut", camera: [10.5, 5.3, 25], focus: [-0.45, -0.02, 2.4], size: 10.3 },
    { key: "attic", label: "Attic ceiling", change: "8.1 → 40 cm rock wool", description: "The insulation belongs to the ceiling below the unheated attic.", camera: [11, 14, 19], focus: [0, 2.45, -1.45], size: 11.7 },
    { key: "leisure", label: "Leisure room", change: "4 → 20 cm EPS", description: "Added to the exterior walls around the heated basement leisure room.", section: "east-cut", camera: [25, 6.3, 7], focus: [3.8, -0.58, -2.0], size: 8.5 },
    { key: "basement", label: "Basement partitions", change: "4 → 10 cm EPS", description: "Added at the boundary between the heated leisure room and the unheated basement spaces.", section: "east-cut", camera: [24, 7.2, 9], focus: [3.25, -0.56, -1.75], size: 9.0 },
    { key: "stairs", label: "Stairwell partitions", change: "0 → 10 cm EPS", description: "Added where heated ground-floor rooms meet the unheated stairwell.", section: "plan-cut", camera: [9, 22, 2.7], focus: [5.1, 0.15, 0.4], size: 5.6 },
  ],
  metrics: [
    { name: "Bbio", unit: "pts", series: "Bbio" },
    { name: "DH", unit: "°C·h", series: "DH" },
    { name: "Cep", unit: "kWhₚₑ/m²·yr", series: "Cep" },
    { name: "Cep,nr", unit: "kWhₚₑ/m²·yr", series: "Cep,nr" },
    { name: "Ic,énergie", unit: "kg CO₂e/m²", series: "Ic,énergie" },
    { name: "Ic,construction", unit: "kg CO₂e/m²", series: "Ic,construction" },
  ],
  versions: [
    {
      label: "Baseline", title: "Course baseline", view: "exterior",
      description: "Three indicators exceed their limits. The glazed bay area also falls short of its minimum.",
      feature: "Course baseline", detail: "8 cm wall insulation · 50/40 °C radiators",
      results: [[151.6, 73.3], [940.4, 1250], [99.3, 73.9], [99.3, 54.2], [127.3285, 157.6407], [335.5984, 515.5202]],
      glazing: [17.25, 18.26],
      focus: [-1.07, 0.88, -1.62],
      camera: [14, 12, 20], size: 16.8,
    },
    {
      label: "Insulation", title: "Thicker insulation", view: "cutaway",
      description: "Stronger insulation brings Bbio and Cep below their limits. Cep,nr still exceeds its limit.",
      feature: "Insulation layers at the heated envelope",
      detail: "20 cm wall EPS · 16 cm floor EPS · 40 cm attic mineral wool · 10 cm insulated partitions",
      results: [[70.1, 70.9], [927.3, 1250], [63.7, 72.7], [63.7, 53.3], [79.1809, 155.1064], [374.6555, 513.9519]],
      glazing: [17.25, 18.07],
      highlight: ["Bbio", "Cep"],
      focus: [-1.4, 0.85, -0.13],
      camera: [15, 11.3, 22], size: 14.6,
    },
    {
      label: "Shutters", title: "Motorized shutters", view: "exterior",
      description: "Nine PVC shutters reduce summer discomfort by 175.7 °C·h.",
      feature: "Motorized roller shutters", detail: "Nine glazed openings",
      results: [[69, 70.9], [751.6, 1250], [62.1, 72.7], [62.1, 53.3], [77.3698, 155.1064], [422.5381, 513.9519]],
      glazing: [17.25, 18.07],
      highlight: ["DH", "Ic,construction"],
      focus: [-0.85, 1.0, 0.42],
      camera: [14, 8, 19], size: 14.25,
    },
    {
      label: "Glazing", title: "Wider south glazing", view: "south",
      description: "Widening the living-room opening brings the glazed bay area above the Article 23.2 minimum.",
      feature: "South living-room opening", detail: "1.30 m → 1.80 m wide · +50 cm",
      results: [[68.4, 70.9], [752.3, 1250], [61.8, 72.7], [61.8, 53.3], [77.0574, 155.1064], [426.5779, 513.9519]],
      glazing: [18.32, 18.07],
      highlight: ["DH"], highlightArticle: true,
      focus: [-4.02, 1.66, 4.0],
      camera: [-2.7, 3.35, 23], size: 6.05,
    },
    {
      label: "Solar PV", title: "Rooftop solar PV", view: "roof",
      description: "Solar PV reduces Cep,nr to 55.3. That is still 2.0 kWhₚₑ/m²·yr above the limit.",
      feature: "South-facing solar array", detail: "6.0 kWp · 32.28 m² · 18° tilt",
      results: [[68.4, 70.9], [752.3, 1250], [55.3, 72.7], [55.3, 53.3], [69.3624, 155.1064], [528.7092, 596.0831]],
      glazing: [18.32, 18.07],
      highlight: ["Cep,nr", "Ic,construction"],
      focus: [-0.5, 2.1, 0.30],
      camera: [11, 16, 17], size: 13.9,
    },
    {
      label: "Heating", title: "Low-temperature heating", view: "thermal",
      description: "The heat pump and underfloor heating bring Cep,nr to 46.3, 13.1% below its limit.",
      feature: "Alféa Extensa S 5 heat pump", detail: "35/30 °C underfloor heating · COP 4.74 at A7/W35",
      results: [[68.4, 70.9], [752.3, 1250], [46.3, 72.7], [46.3, 53.3], [57.1792, 155.1064], [540.142, 594.4773]],
      glazing: [18.32, 18.07],
      highlight: ["Cep,nr", "Ic,énergie"],
      focus: [-1.1, 0.55, -0.19],
      camera: [14, 16, 17], size: 14.6,
    },
  ],
};
