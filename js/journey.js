// A journey is a single number. Everything about it is rolled from that
// number, so the same number always gives the same journey.

function generateJourney(seed) {
  const random = seededRandom(seed);
  const biomes = rollBiomes(random, null);

  const weather = pick(random, ["clear", "rain", "snow", "fog"]);
  const hour = 22 + Math.floor(random() * 3);
  const minute = Math.floor(random() * 60);

  const train = {
    carriages: 1 + Math.floor(random() * 3),
    livery: Math.floor(random() * 3),
  };

  const { stations, biomeSeconds } = rollStops(random, biomes);

  return { seed, biomes, weather, hour, minute, train, stations, biomeSeconds };
}

// The line never ends. Its landscapes come in legs: the first leg is the one
// above, and each later leg is rolled from the journey's number and the leg's
// count. A long night never repeats, yet the same journey always unrolls the
// same way. The train and the weather stay the same all night.
function generateLeg(journey, number, previousBiome) {
  if (number === 0) {
    return { number, biomes: journey.biomes, stations: journey.stations, biomeSeconds: journey.biomeSeconds };
  }
  const random = seededRandom(journey.seed + 400, number);
  const biomes = rollBiomes(random, previousBiome);
  return { number, biomes, ...rollStops(random, biomes) };
}

// Two to four landscapes, never the same one twice in a row, including
// across the join with the leg before.
function rollBiomes(random, previousBiome) {
  const allBiomes = ["city", "forest", "fields", "coast", "mountains"];
  const count = 2 + Math.floor(random() * 3);
  const biomes = [];
  for (let i = 0; i < count; i++) {
    const before = i === 0 ? previousBiome : biomes[i - 1];
    const allowedBiomes = allBiomes.filter((biome) => biome !== before);
    biomes.push(pick(random, allowedBiomes));
  }
  return biomes;
}

function rollStops(random, biomes) {
  const stations = biomes.map(() => random() < 0.5);
  const biomeSeconds = biomes.map(() => 50 + random() * 30);
  return { stations, biomeSeconds };
}

const landscapeNames = { city: "city", forest: "forest", fields: "farmland", coast: "coast", mountains: "mountains" };
const weatherNames = { clear: "under a clear sky", rain: "in the rain", snow: "in the snow", fog: "in fog" };

// "The 22:54 from Larkspur"
function createJourneyName(journey, stationName) {
  const hour = String(journey.hour % 24).padStart(2, "0");
  const minute = String(journey.minute).padStart(2, "0");
  return `The ${hour}:${minute} from ${stationName}`;
}

// What the train passes, in order: "Mountains, forest and coast, in the snow"
function createJourneyRoute(journey) {
  const names = journey.biomes.map((biome) => landscapeNames[biome]);
  const last = names.pop();
  const list = `${names.join(", ")} and ${last}`;
  return `${list[0].toUpperCase()}${list.slice(1)}, ${weatherNames[journey.weather]}`;
}

// Reads the number from a shared link. Only plain digits count: Number("")
// is 0 and Number("1e3") is 1000, and nobody typed either as a journey.
function parseSeed(text) {
  if (text === null || !/^\d{1,9}$/.test(text)) return null;
  return Number(text);
}
