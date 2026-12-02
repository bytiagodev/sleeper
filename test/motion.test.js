// The train brakes so that it stops exactly on a station's stopping mark. If
// that ever drifted, trains would stop short of the platform or run past it.
// These tests drive the real motion code, frame by frame, with a stand-in for
// the parts of the page it leans on.
//
// Run them with: node --test

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// A fresh world each time: a train whose front is at frontX, and a station
// whose mark is at stopX. motion.js reads the train's position and writes how
// far it has travelled, so here the front is simply the distance travelled.
function createWorld({ frontX, stopX, speed, visited = false, stopSeconds = 12 }) {
  const station = { stopX, visited, stopSeconds };
  const context = vm.createContext({
    travelled: frontX,
    segment: { station },
    getTrainFrontX: () => context.travelled,
    updatePassengers: () => {},
  });
  const code = fs.readFileSync(path.join(__dirname, "..", "js/motion.js"), "utf8");
  vm.runInContext(code, context, { filename: "js/motion.js" });
  const motion = vm.runInContext("motion", context);
  motion.speed = speed;
  return {
    station,
    motion,
    front: () => context.travelled,
    step: (dt) => vm.runInContext(`updateMotion(${dt})`, context),
    brakingDistance: (value) => vm.runInContext(`brakingDistance(${value})`, context),
    cruiseSpeed: vm.runInContext("cruiseSpeed", context),
  };
}

const frame = 1 / 60;

// Runs frames until the train stops, and gives up after ten minutes.
function runUntilStopped(world) {
  for (let frames = 0; frames < 60 * 600; frames++) {
    world.step(frame);
    if (world.motion.state === "stopped") return;
  }
  assert.fail(`the train never stopped; it is ${world.station.stopX - world.front()} m from the mark`);
}

test("braking distance is v squared over twice the braking rate, so doubling the speed quadruples it", () => {
  const world = createWorld({ frontX: 0, stopX: 1000, speed: 0 });
  assert.equal(world.brakingDistance(0), 0);
  // The train brakes at 0.5 m/s², so 8 m/s takes 8 * 8 / (2 * 0.5) = 64 m.
  assert.equal(world.brakingDistance(8), 64);
  assert.equal(world.brakingDistance(16), world.brakingDistance(8) * 4);
});

test("a train at cruising speed stops on the mark", () => {
  const world = createWorld({ frontX: 0, stopX: 500, speed: 8 });
  runUntilStopped(world);
  assert.ok(Math.abs(world.front() - 500) < 0.1, `stopped at ${world.front()}, the mark is at 500`);
  assert.equal(world.motion.speed, 0);
  assert.equal(world.station.visited, true);
});

test("it stops on the mark however far away the station is, and whatever its speed", () => {
  for (const distance of [80, 200, 733, 2500]) {
    for (const speed of [3, 6.5, 8, 9]) {
      const world = createWorld({ frontX: 0, stopX: distance, speed });
      runUntilStopped(world);
      assert.ok(
        Math.abs(world.front() - distance) < 0.1,
        `from ${distance} m at ${speed} m/s it stopped at ${world.front()}`,
      );
    }
  }
});

test("it does not start braking before the stopping distance, and never speeds up while braking", () => {
  const world = createWorld({ frontX: 0, stopX: 1000, speed: 8 });
  let previousSpeed = Infinity;
  let braking = false;
  for (let frames = 0; frames < 60 * 600 && world.motion.state !== "stopped"; frames++) {
    const distanceBefore = world.station.stopX - world.front();
    const speedBefore = world.motion.speed;
    world.step(frame);
    if (world.motion.state === "braking" && !braking) {
      braking = true;
      // It began braking no earlier than the distance a train at this speed
      // needs, give or take the frame it was noticed in.
      assert.ok(distanceBefore <= world.brakingDistance(speedBefore) + 1, `began braking ${distanceBefore} m out`);
    }
    if (braking) {
      assert.ok(world.motion.speed <= previousSpeed + 1e-9, "sped up while braking");
      previousSpeed = world.motion.speed;
    }
  }
  assert.ok(braking, "never braked");
});

test("it waits the station's time with the doors open, then pulls away", () => {
  const world = createWorld({ frontX: 0, stopX: 300, speed: 8, stopSeconds: 10 });
  runUntilStopped(world);

  let seconds = 0;
  while (world.motion.state === "stopped") {
    world.step(frame);
    seconds += frame;
    assert.ok(seconds < 30, "never left");
  }
  assert.ok(seconds > 9.5 && seconds < 10.5, `waited ${seconds} s, not 10`);
  assert.equal(world.motion.state, "running");

  // Once away it does not stop for the same station again.
  const markX = world.station.stopX;
  for (let frames = 0; frames < 60 * 30; frames++) world.step(frame);
  assert.equal(world.motion.state, "running");
  assert.ok(world.front() > markX + 50);
});

test("a station already visited does not stop the train", () => {
  const world = createWorld({ frontX: 0, stopX: 200, speed: 8, visited: true });
  for (let frames = 0; frames < 60 * 60; frames++) {
    world.step(frame);
    assert.equal(world.motion.state, "running");
  }
  assert.ok(world.front() > 200);
});
