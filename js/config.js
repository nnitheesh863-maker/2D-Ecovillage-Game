/* =========================================================
   ECO VILLAGE — Game Configuration, Buildings & Levels
   ========================================================= */
(function (global) {
  "use strict";

  var Eco = (global.EcoVillage = global.EcoVillage || {});

  Eco.GRID_COLS = 14;
  Eco.GRID_ROWS = 14;
  Eco.TILE_PX = 48; // Rendered tile size on canvas
  Eco.WORLD_MARGIN = 40; // Illustrated outer landscape frame around the playable square

  Eco.TERRAIN = {
    GRASS: "grass",
    RIVER: "river",
    PATH: "path",
    FOREST: "forest",
    FLOWER: "flower",
    ROCK: "rock"
  };

  Eco.TERRAIN_INFO = {
    grass: {
      name: "Meadow Grass",
      desc: "Open fertile land ready for village construction.",
      buildable: true
    },
    flower: {
      name: "Wildflower Patch",
      desc: "Cheerful blooms that lift nearby villagers' spirits. Buildable if needed.",
      buildable: true
    },
    river: {
      name: "Crystal River",
      desc: "Fresh flowing water. Adjacent Farms (+3 Food) and Wells (+3 Water) gain a bonus!",
      buildable: false
    },
    path: {
      name: "Village Path",
      desc: "Warm dirt footpath where villagers stroll between homes and fields.",
      buildable: false
    },
    forest: {
      name: "Ancient Woods",
      desc: "Protected natural woodland that shelters wildlife and purifies the air.",
      buildable: false
    },
    rock: {
      name: "Mossy Boulders",
      desc: "Natural stone formation adding character to the valley.",
      buildable: false
    }
  };

  Eco.BUILDINGS = {
    house: {
      id: "house",
      name: "Cottage House",
      shortName: "House",
      hotkey: "1",
      cost: { food: 12, water: 8, energy: 0 },
      immediate: { capacity: 4, villagers: 3, happiness: 2 },
      daily: { food: 0, water: 0, energy: 0, pollution: 1, nature: 0 },
      effectSummary: "+4 Cap (+3 Villagers), +1 Poll/day",
      desc: "Cozy timber-and-cream cottage. Welcomes 3 villagers right away and houses up to 4. Gains +2 Happiness when placed next to Trees or Flowers."
    },
    farm: {
      id: "farm",
      name: "Eco Farm",
      shortName: "Farm",
      hotkey: "2",
      cost: { food: 8, water: 8, energy: 0 },
      immediate: { capacity: 0, villagers: 0, happiness: 0 },
      daily: { food: 12, water: -2, energy: 0, pollution: 0, nature: 0 },
      effectSummary: "+12 Food, -2 Water/day",
      desc: "Organic crop rows producing +12 Food daily. Gains +3 bonus Food when built next to the River or a Water Well."
    },
    well: {
      id: "well",
      name: "Water Well",
      shortName: "Well",
      hotkey: "3",
      cost: { food: 8, water: 4, energy: 0 },
      immediate: { capacity: 0, villagers: 0, happiness: 1 },
      daily: { food: 0, water: 12, energy: 0, pollution: 0, nature: 0 },
      effectSummary: "+12 Water/day",
      desc: "Hand-crafted stone well supplying +12 clean Water daily with zero energy cost. Gains +3 bonus Water next to the River."
    },
    solar: {
      id: "solar",
      name: "Solar Panel",
      shortName: "Solar",
      hotkey: "4",
      cost: { food: 8, water: 6, energy: 0 },
      immediate: { capacity: 0, villagers: 0, happiness: 1 },
      daily: { food: 0, water: 0, energy: 8, pollution: 0, nature: 0 },
      effectSummary: "+8 Clean Energy/day",
      desc: "Sun-catching photovoltaic array generating +8 clean Energy per day without creating any pollution."
    },
    turbine: {
      id: "turbine",
      name: "Wind Turbine",
      shortName: "Wind",
      hotkey: "5",
      cost: { food: 12, water: 8, energy: 6 },
      immediate: { capacity: 0, villagers: 0, happiness: 1 },
      daily: { food: 0, water: 0, energy: 15, pollution: 0, nature: 1 },
      effectSummary: "+15 Energy, +1 Nature/day",
      desc: "Graceful wooden-accented wind turbine producing +15 renewable Energy daily and promoting clean air."
    },
    recycling: {
      id: "recycling",
      name: "Recycling Hub",
      shortName: "Recycle",
      hotkey: "6",
      cost: { food: 10, water: 8, energy: 6 },
      immediate: { capacity: 0, villagers: 0, happiness: 2 },
      daily: { food: 0, water: -1, energy: -2, pollution: -8, nature: 2 },
      effectSummary: "-8 Poll, +2 Nature, -2 Energy",
      desc: "Community sorting & composting centre that actively cleans -8 Pollution and restores +2 Nature each day."
    },
    tree: {
      id: "tree",
      name: "Sapling Tree",
      shortName: "Tree",
      hotkey: "7",
      cost: { food: 4, water: 5, energy: 0 },
      immediate: { capacity: 0, villagers: 0, happiness: 2, nature: 4 },
      daily: { food: 0, water: 0, energy: 0, pollution: -2, nature: 1 },
      effectSummary: "+4 Nature now, -2 Poll/day",
      desc: "Lush native tree that boosts Nature immediately, absorbs -2 Pollution daily, and makes nearby Cottages happier."
    }
  };

  Eco.BUILDING_ORDER = ["house", "farm", "well", "solar", "turbine", "recycling", "tree"];

  Eco.CONSUMPTION = {
    foodPerVillager: 1,
    waterPerVillager: 1,
    energyPerTwoVillagers: 1 // 1 energy per 2 villagers (rounded up)
  };

  Eco.LEVELS = [
    {
      id: 1,
      name: "The Beginning",
      difficulty: "Easy • Tutorial",
      subtitle: "Establish shelter, farms, and fresh water in a gentle meadow valley.",
      minDayToWin: 4,
      initial: {
        food: 45,
        water: 45,
        energy: 25,
        nature: 68,
        happiness: 76,
        pollution: 8,
        villagers: 6,
        capacity: 8
      },
      // Pre-placed starter buildings [col, row, type]
      starterBuildings: [
        [2, 4, "house"],
        [2, 8, "house"],
        [5, 3, "farm"],
        [7, 9, "well"]
      ],
      riverColumns: [9, 9, 10, 10, 10, 11, 11, 10, 10, 9, 9, 9, 10, 10],
      pathTiles: [
        [3, 3], [3, 4], [3, 5], [3, 6], [3, 7], [3, 8],
        [4, 6], [5, 6], [6, 6], [7, 6], [8, 6]
      ],
      forestTiles: [
        [0, 0], [1, 0], [2, 0], [0, 1], [0, 2],
        [12, 0], [13, 0], [13, 1], [13, 2],
        [0, 11], [0, 12], [0, 13], [1, 13], [2, 13],
        [12, 13], [13, 12], [13, 13]
      ],
      rockTiles: [
        [7, 1], [12, 5], [4, 11], [11, 10]
      ],
      flowerTiles: [
        [4, 4], [6, 2], [8, 4], [12, 3], [5, 10], [8, 11], [12, 9], [1, 6]
      ],
      objectives: [
        {
          id: "pop14",
          label: "Grow population to 14 Villagers",
          check: function (state) {
            return { current: state.villagers, target: 14, done: state.villagers >= 14 };
          }
        },
        {
          id: "foodwater",
          label: "Have at least 2 Farms & 2 Water Wells",
          check: function (state, counts) {
            var doneCount = Math.min(counts.farm, 2) + Math.min(counts.well, 2);
            return { current: doneCount, target: 4, done: counts.farm >= 2 && counts.well >= 2 };
          }
        },
        {
          id: "ecobalance1",
          label: "Keep Nature ≥ 65 & Happiness ≥ 70",
          check: function (state) {
            var ok = state.nature >= 65 && state.happiness >= 70;
            return {
              current: Math.min(state.nature, 65) + Math.min(state.happiness, 70),
              target: 135,
              done: ok
            };
          }
        },
        {
          id: "day4",
          label: "Sustain village until Day 4",
          check: function (state) {
            return { current: Math.min(state.day, 4), target: 4, done: state.day >= 4 };
          }
        }
      ]
    },
    {
      id: 2,
      name: "Going Green",
      difficulty: "Easy+ • Energy",
      subtitle: "Clean up lingering village smog using solar panels, wind turbines, and recycling.",
      minDayToWin: 5,
      initial: {
        food: 65,
        water: 65,
        energy: 30,
        nature: 60,
        happiness: 72,
        pollution: 32,
        villagers: 10,
        capacity: 12
      },
      starterBuildings: [
        [2, 3, "house"],
        [2, 6, "house"],
        [2, 9, "house"],
        [5, 3, "farm"],
        [5, 9, "well"],
        [7, 6, "well"]
      ],
      riverColumns: [10, 10, 9, 9, 8, 8, 8, 9, 9, 10, 10, 10, 9, 9],
      pathTiles: [
        [3, 3], [3, 4], [3, 5], [3, 6], [3, 7], [3, 8], [3, 9],
        [4, 6], [5, 6], [6, 6]
      ],
      forestTiles: [
        [0, 0], [1, 0], [0, 1], [12, 0], [13, 0], [13, 1],
        [0, 12], [0, 13], [1, 13], [12, 13], [13, 12], [13, 13]
      ],
      rockTiles: [
        [7, 1], [12, 4], [12, 9], [6, 12], [1, 10]
      ],
      flowerTiles: [
        [5, 2], [7, 8], [11, 2], [11, 7], [12, 11], [4, 11]
      ],
      objectives: [
        {
          id: "pop20",
          label: "Grow population to 20 Villagers",
          check: function (state) {
            return { current: state.villagers, target: 20, done: state.villagers >= 20 };
          }
        },
        {
          id: "clean3",
          label: "Build 3 Clean Energy units (Solar/Wind)",
          check: function (state, counts) {
            var total = counts.solar + counts.turbine;
            return { current: Math.min(total, 3), target: 3, done: total >= 3 };
          }
        },
        {
          id: "recycle1",
          label: "Build a Recycling Hub & Pollution ≤ 15",
          check: function (state, counts) {
            var ok = counts.recycling >= 1 && state.pollution <= 15;
            var cur = (counts.recycling >= 1 ? 1 : 0) + (state.pollution <= 15 ? 1 : 0);
            return { current: cur, target: 2, done: ok };
          }
        },
        {
          id: "eco2",
          label: "Reach Day 5 with Nature ≥ 72 & Happy ≥ 75",
          check: function (state) {
            var ok = state.day >= 5 && state.nature >= 72 && state.happiness >= 75;
            var cur = (state.day >= 5 ? 1 : 0) + (state.nature >= 72 ? 1 : 0) + (state.happiness >= 75 ? 1 : 0);
            return { current: cur, target: 3, done: ok };
          }
        }
      ]
    },
    {
      id: 3,
      name: "Eco Paradise",
      difficulty: "Normal • Mastery",
      subtitle: "Support a bustling 28-villager community with net-positive resources and pristine nature.",
      minDayToWin: 6,
      initial: {
        food: 72,
        water: 72,
        energy: 36,
        nature: 62,
        happiness: 74,
        pollution: 24,
        villagers: 12,
        capacity: 16
      },
      starterBuildings: [
        [2, 3, "house"],
        [2, 5, "house"],
        [2, 8, "house"],
        [2, 10, "house"],
        [5, 2, "farm"],
        [6, 9, "farm"],
        [4, 7, "well"],
        [6, 11, "well"],
        [5, 4, "solar"]
      ],
      riverColumns: [7, 7, 8, 8, 8, 9, 9, 8, 8, 7, 7, 7, 8, 8],
      pathTiles: [
        [3, 3], [3, 4], [3, 5], [3, 6], [3, 7], [3, 8], [3, 9], [3, 10],
        [4, 6], [5, 6], [6, 6], [10, 6], [11, 6]
      ],
      forestTiles: [
        [0, 0], [1, 0], [0, 1], [13, 0], [13, 1], [12, 0],
        [0, 12], [0, 13], [1, 13], [12, 13], [13, 12], [13, 13]
      ],
      rockTiles: [
        [5, 1], [10, 2], [12, 4], [11, 10], [5, 12], [10, 12]
      ],
      flowerTiles: [
        [4, 4], [10, 3], [11, 5], [10, 8], [12, 8], [4, 11], [1, 7]
      ],
      objectives: [
        {
          id: "pop28",
          label: "Grow population to 28 Villagers",
          check: function (state) {
            return { current: state.villagers, target: 28, done: state.villagers >= 28 };
          }
        },
        {
          id: "netpos",
          label: "Net positive Food, Water & Energy/day",
          check: function (state, counts, net) {
            var cnt = (net.food > 0 ? 1 : 0) + (net.water > 0 ? 1 : 0) + (net.energy > 0 ? 1 : 0);
            return { current: cnt, target: 3, done: cnt === 3 };
          }
        },
        {
          id: "paradise",
          label: "Nature ≥ 85, Happy ≥ 82 & Pollution ≤ 12",
          check: function (state) {
            var cnt = (state.nature >= 85 ? 1 : 0) + (state.happiness >= 82 ? 1 : 0) + (state.pollution <= 12 ? 1 : 0);
            return { current: cnt, target: 3, done: cnt === 3 };
          }
        },
        {
          id: "day6",
          label: "Sustain Eco Paradise to Day 6",
          check: function (state) {
            return { current: Math.min(state.day, 6), target: 6, done: state.day >= 6 };
          }
        }
      ]
    }
  ];
})(window);
