// A page can start while its window is still 0 pixels wide, and the sizes of
// the sky and the finishing image are worked out from the window. A browser
// refuses an image of 0 pixels, and the journey then never starts: a blank
// screen. These tests hold the rule that every image is at least a pixel.
//
// Run them with: node --test

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// A stand-in canvas that refuses what a real one refuses.
function createCanvas() {
  const canvas = {
    width: 300,
    height: 150,
    getContext: () => ({
      createImageData(width, height) {
        if (!(width > 0) || !(height > 0)) throw new Error("IndexSizeError: the source width is zero");
        return { width, height, data: new Uint8ClampedArray(width * height * 4) };
      },
      putImageData() {},
    }),
  };
  return canvas;
}

const context = vm.createContext({ document: { createElement: createCanvas } });
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "js/textures.js"), "utf8"), context, {
  filename: "js/textures.js",
});
const { makeTexture, makeCanvas } = context;

test("a texture asked for at 0 pixels is made 1 pixel across instead of failing", () => {
  const texture = makeTexture(0, 0, () => [10, 20, 30, 255]);
  assert.equal(texture.width, 1);
  assert.equal(texture.height, 1);
});

test("a texture with only one side at 0 is also made", () => {
  const wide = makeTexture(40, 0, () => [0, 0, 0, 0]);
  assert.deepEqual([wide.width, wide.height], [40, 1]);
  const tall = makeTexture(0, 40, () => [0, 0, 0, 0]);
  assert.deepEqual([tall.width, tall.height], [1, 40]);
});

test("a window a little under a pixel, or with a negative height, still gives a drawable image", () => {
  // The sky's height comes from the horizon, which can fall above the screen.
  const sky = makeTexture(0.4, -3, () => [0, 0, 0, 255]);
  assert.deepEqual([sky.width, sky.height], [1, 1]);
  const canvas = makeCanvas(-5, 0);
  assert.deepEqual([canvas.width, canvas.height], [1, 1]);
});

test("a normal texture keeps its size and gets every pixel from colorAt", () => {
  const seen = [];
  const texture = makeTexture(3, 2, (x, y) => {
    seen.push(`${x},${y}`);
    return [x, y, 0, 255];
  });
  assert.deepEqual([texture.width, texture.height], [3, 2]);
  assert.deepEqual(seen, ["0,0", "1,0", "2,0", "0,1", "1,1", "2,1"]);
});
