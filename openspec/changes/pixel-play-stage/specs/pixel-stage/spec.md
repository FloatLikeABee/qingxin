# pixel-stage Specification

## Purpose
Presents 烹饪, 窗前庭园, 云上散步, and 记忆货架 as one opaque 8-bit picture with hard pixel edges, without restyling the rest of Qingxin or the other games.

## ADDED Requirements

### Requirement: Integer pixel buffer
The four pixel toys SHALL draw into one small opaque buffer and present it at an integer CSS scale of at least 2 that still fits a 390px-wide phone. Sampling SHALL be nearest-neighbor. The picture SHALL NOT be produced by pixelating a full-resolution antialiased 3D frame. Edges SHALL read as stair-steps, not gray halos.

#### Scenario: Phone scale
- **WHEN** the stage is shown at a 390px-wide viewport
- **THEN** the displayed width is a whole multiple of the buffer width, that multiple is at least 2, and the stage does not overflow the viewport width

#### Scenario: No smoothing
- **WHEN** the stage is scaled up
- **THEN** a straight diagonal in the buffer stays a staircase of solid pixels

### Requirement: Page stays outside the buffer
Chinese titles, verbs, and the glass dock SHALL sit outside the pixel buffer in the page's normal type. Dark mode SHALL restyle that page chrome. The inks inside the buffer SHALL NOT be blurred by page backdrop filters or by a transparent canvas sampling the page.

#### Scenario: Type stays readable
- **WHEN** a pixel toy is playing
- **THEN** action labels are outside the pixel buffer and remain at least 44px tall

### Requirement: Original picture
The stage SHALL NOT reproduce the sample image's character, question-mark bricks, coin row, or castle. The four toys SHALL share one limited ink ramp of at most 16 colors, with distinct silhouettes where objects must be told apart.

#### Scenario: Shared ramp
- **WHEN** any two of the four toys are opened
- **THEN** their stage inks come from the same ramp
