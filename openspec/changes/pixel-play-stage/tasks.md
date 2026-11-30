# Tasks

## 1. Pixel stage

- [x] 1.1 Add a 192×120 opaque canvas presenter with nearest sampling and integer scale, and verify a unit test that 390px width chooses scale 2 and 384 CSS pixels
- [x] 1.2 Lock the ink ramp at 16 colors or fewer and verify a test that a 17th ink is rejected
- [x] 1.3 Keep Chinese labels and the glass dock outside the canvas and verify a 390px play screenshot shows the 浇水 control at least 44px tall and not inside the bitmap

## 2. Garden picture

- [x] 2.1 Draw the twelve pots from the existing garden state, including thirst, hunger, and bugs on the pot, and verify the current sim tests still pass without a save wipe
- [x] 2.2 Hit-test pot cells on the pixel grid and verify a browser test can tap the first, second, and last pot at 390 and 1280 without the dock covering them
- [x] 2.3 Stop mounting the Three.js garden scene and verify schema 1 and schema 2 saves still load with coins and remapped beds unchanged

## 3. Cooking, stroll, shelf

- [x] 3.1 Add 烹饪 (`home-cooking`) with one pot, the ten vegetable silhouettes, a soft miss, and its own save, and verify a unit test that finishing a round does not change a garden save
- [x] 3.2 Add 云上散步 as a no-fail lattice stroll with an original walker, and verify a test that a step moves a whole number of buffer pixels and standing still does not end the toy
- [x] 3.3 Add 记忆货架 with a fixed unique set, one gap, and 44px targets around 8px seals, and verify a test that a wrong seal leaves the shelf and the round continues

## 4. Catalog

- [x] 4.1 Register the three new or newly playable ids and pixel stamps, leave 潮汐呼吸 as coming, and verify the catalog unit test lists six playable games
- [x] 4.2 Mount each pixel toy from the play route before the store fallback, and verify store restock and the shooter route still open their current scenes

## 5. Integration

- [x] 5.1 Run check, unit tests, and the pixel play browser tests at 390 and 1280, light and dark, and verify the four stages show stair-step edges rather than a smoothed 3D frame
