// On a phone the train is far longer than the screen, so the camera walks
// along it. These tests hold what that walk promises: the sleeping cars come
// first, the engine follows, nothing jumps, and the train itself never moves
// because of it.
//
// Run them with: node --test

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function openPage(width, height, carriages) {
  const context = vm.createContext({
    window: { innerWidth: width, innerHeight: height },
    document: { getElementById: () => ({ getContext: () => ({}) }) },
    motion: { clock: 0 },
    journey: { train: { carriages, livery: 0 }, seed: 1 },
  });
  for (const file of ["js/random.js", "js/camera.js", "js/train.js", "js/carriages.js", "js/locomotive.js"]) {
    const code = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
    vm.runInContext(code, context, { filename: file });
  }
  vm.runInContext("updateCamera(); trainVehicles = createTrain();", context);
  // Where the two ends of the train are on screen, and in the world.
  context.look = (seconds) => {
    context.motion.clock = seconds;
    context.updatePan();
    const locomotive = context.getLocomotive();
    const layout = context.getTrainLayout();
    return {
      tail: layout.left,
      front: context.trainToScreenX(layout, locomotive.x + locomotive.length),
      worldFront: context.getTrainFrontX(),
    };
  };
  return context;
}

test("on a phone the sleeping cars are on screen first, then the engine", () => {
  for (const carriages of [1, 2, 3]) {
    const page = openPage(390, 844, carriages);
    const start = page.look(0);
    assert.ok(start.tail > 0 && start.tail < 60, `${carriages} cars: tail at ${start.tail}`);
    const later = page.look(20);
    assert.ok(later.front > 300 && later.front < 390, `${carriages} cars: front at ${later.front}`);
  }
});

test("the camera never jumps, even where the walk starts again", () => {
  const page = openPage(390, 844, 3);
  let last = page.look(0).tail;
  for (let seconds = 0; seconds < 130; seconds += 1 / 60) {
    const { tail } = page.look(seconds);
    assert.ok(Math.abs(tail - last) < 6, `${tail - last} pixels in one frame at ${seconds} seconds`);
    last = tail;
  }
});

test("the walk moves the camera and not the train", () => {
  const page = openPage(390, 844, 2);
  const { worldFront } = page.look(0);
  for (let seconds = 0; seconds < 60; seconds++) {
    assert.ok(Math.abs(page.look(seconds).worldFront - worldFront) < 1e-6);
  }
});

test("on a computer the whole train fits, so the camera stays put", () => {
  const page = openPage(1440, 900, 2);
  for (let seconds = 0; seconds < 60; seconds++) {
    page.look(seconds);
    assert.equal(vm.runInContext("camera.pan", page), 0);
  }
});
