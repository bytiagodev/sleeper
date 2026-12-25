// A journey is a single number, and a shared link is only that number. If
// the same number ever gave a different journey, every link already shared
// would show a different ride. These tests hold that promise.
//
// Run them with: node --test

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// The page loads plain scripts that share one global scope, not modules,
// so the tests load them the same way.
function loadScripts(...files) {
  const context = vm.createContext({});
  for (const file of files) {
    const code = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
    vm.runInContext(code, context, { filename: file });
  }
  return context;
}

const { generateJourney, generateLeg, createJourneyName, createJourneyRoute, parseSeed } = loadScripts("js/random.js", "js/journey.js");

// Objects made inside the scripts belong to another realm, which strict
// comparison counts as a difference. Copying them through JSON leaves only
// their values.
function plain(value) {
  return JSON.parse(JSON.stringify(value));
}

function rounded(numbers) {
  return plain(numbers).map((number) => Math.round(number * 1000) / 1000);
}

function firstLegs(journey, count) {
  const legs = [generateLeg(journey, 0, null)];
  while (legs.length < count) {
    const previous = legs[legs.length - 1];
    legs.push(generateLeg(journey, previous.number + 1, previous.biomes[previous.biomes.length - 1]));
  }
  return legs;
}

test("the same number always gives the same journey", () => {
  for (let seed = 0; seed < 500; seed++) {
    assert.deepEqual(plain(generateJourney(seed)), plain(generateJourney(seed)));
  }
});

test("the same journey always unrolls the same legs", () => {
  const journey = generateJourney(4242);
  assert.deepEqual(plain(firstLegs(journey, 10)), plain(firstLegs(journey, 10)));
});

// Fixed by hand from what journey 4242 gives today. If this fails, a change
// has altered every journey, and every link already shared with it.
test("journey 4242 is still the ride it always was", () => {
  const journey = generateJourney(4242);
  assert.deepEqual(plain(journey.biomes), ["mountains", "fields", "coast"]);
  assert.equal(journey.weather, "snow");
  assert.equal(journey.hour, 22);
  assert.equal(journey.minute, 54);
  assert.deepEqual(plain(journey.train), { carriages: 2, livery: 2 });
  assert.deepEqual(plain(journey.stations), [true, false, false]);
  assert.deepEqual(rounded(journey.biomeSeconds), [53.099, 78.276, 66.516]);
  assert.equal(createJourneyName(journey, "Larkspur"), "The 22:54 from Larkspur");
  assert.equal(createJourneyRoute(journey), "Mountains, farmland and coast, in the snow");

  const [, second, third] = firstLegs(journey, 3);
  assert.deepEqual(plain(second.biomes), ["city", "coast"]);
  assert.deepEqual(plain(third.biomes), ["fields", "forest", "coast"]);
});

test("different numbers give different journeys", () => {
  const seen = new Set();
  for (let seed = 0; seed < 500; seed++) seen.add(JSON.stringify(generateJourney(seed)));
  assert.equal(seen.size, 500);
});

test("no landscape follows itself, even where one leg joins the next", () => {
  for (let seed = 0; seed < 200; seed++) {
    const biomes = firstLegs(generateJourney(seed), 8).flatMap((leg) => leg.biomes);
    for (let i = 1; i < biomes.length; i++) {
      assert.notEqual(biomes[i], biomes[i - 1], `journey ${seed}, landscape ${i}`);
    }
  }
});

test("a link only counts as a journey when it is a plain whole number", () => {
  assert.equal(parseSeed("4242"), 4242);
  assert.equal(parseSeed("0"), 0);
  assert.equal(parseSeed(null), null);
  assert.equal(parseSeed(""), null);
  assert.equal(parseSeed("1e3"), null);
  assert.equal(parseSeed("-5"), null);
  assert.equal(parseSeed("12.5"), null);
  assert.equal(parseSeed("abc"), null);
  assert.equal(parseSeed("1234567890"), null);
});

// The order of the landscapes is what a person sees first, so it is pinned
// for a spread of journeys, together with the legs that follow the first one.
// Fixed by hand from what these journeys give today, like journey 4242 above.
test("these journeys still roll their landscapes in the same order", () => {
  const expected = {
    0: { biomes: ["mountains", "city", "mountains"], weather: "clear", legs: [["coast", "mountains"], ["fields", "coast"]] },
    1: { biomes: ["city", "forest", "fields"], weather: "clear", legs: [["coast", "fields", "city", "mountains"], ["city", "coast", "mountains"]] },
    7: { biomes: ["coast", "fields", "mountains"], weather: "snow", legs: [["forest", "mountains"], ["fields", "mountains"]] },
    100: { biomes: ["coast", "mountains"], weather: "snow", legs: [["forest", "city", "mountains", "coast"], ["city", "forest", "coast"]] },
    2024: { biomes: ["mountains", "forest", "fields"], weather: "snow", legs: [["forest", "coast", "mountains", "fields"], ["city", "fields"]] },
    999999: { biomes: ["forest", "city", "coast", "forest"], weather: "fog", legs: [["fields", "city", "mountains"], ["forest", "coast", "forest"]] },
  };
  for (const [seed, want] of Object.entries(expected)) {
    const journey = generateJourney(Number(seed));
    assert.deepEqual(plain(journey.biomes), want.biomes, `journey ${seed}`);
    assert.equal(journey.weather, want.weather, `journey ${seed}`);
    const [, first, second] = firstLegs(journey, 3);
    assert.deepEqual([plain(first.biomes), plain(second.biomes)], want.legs, `journey ${seed}, later legs`);
  }
});

test("every journey has two to four landscapes, each with a station choice and a time", () => {
  for (let seed = 0; seed < 300; seed++) {
    const journey = generateJourney(seed);
    const count = journey.biomes.length;
    assert.ok(count >= 2 && count <= 4, `journey ${seed} has ${count} landscapes`);
    assert.equal(journey.stations.length, count);
    assert.equal(journey.biomeSeconds.length, count);
    for (const seconds of journey.biomeSeconds) assert.ok(seconds >= 50 && seconds <= 80);
  }
});

test("the words name every landscape in order, and the weather", () => {
  const names = { city: "city", forest: "forest", fields: "farmland", coast: "coast", mountains: "mountains" };
  for (let seed = 0; seed < 300; seed++) {
    const journey = generateJourney(seed);
    const route = createJourneyRoute(journey);
    assert.ok(!route.includes("undefined"), route);
    assert.match(route, /^[A-Z].*, (under a clear sky|in the rain|in the snow|in fog)$/);
    const words = route.toLowerCase().split(/, | and /);
    assert.deepEqual(words.slice(0, -1), plain(journey.biomes).map((biome) => names[biome]), `journey ${seed}`);
  }
});
