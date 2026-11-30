# home-cooking Specification

## Purpose
Runs 烹饪 as a calm one-pot browser toy in the shared pixel stage. It is simplified play, not a recipe.

## ADDED Requirements

### Requirement: One pot
烹饪 SHALL be a playable catalog game. The player cooks one pot at a time from silhouettes of the ten garden vegetables. A miss SHALL stay soft: the pot can be tried again, and the toy SHALL NOT end. The toy SHALL keep its own local save and SHALL NOT require or rewrite the garden save.

#### Scenario: First visit
- **WHEN** a guest opens 烹饪 with no cooking save
- **THEN** a pot and the ten vegetable silhouettes are available

#### Scenario: Soft miss
- **WHEN** a cook misses the beat
- **THEN** the notice says the pot can be tried again and the game is not over

#### Scenario: Garden save untouched
- **WHEN** a cooking round finishes
- **THEN** the window-garden save's coins, beds, and schema are unchanged
