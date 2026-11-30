# memory-shelf Specification

## Purpose
Runs 记忆货架 as a short memory toy in the shared pixel stage. The player puts back the piece that went missing.

## ADDED Requirements

### Requirement: Flash and replace
记忆货架 SHALL be playable. A round SHALL show a shelf, then hide one item. The player SHALL put that item back by choosing a silhouette. Each silhouette in the fixed set SHALL be unique at the buffer's pixel size. The drawing SHALL stay a whole multiple of an 8px seal and SHALL sit inside a hit target at least 44px tall. A wrong choice SHALL lift back off and SHALL NOT end the toy. The round SHALL NOT be generated from the live garden save.

#### Scenario: One gap
- **WHEN** a round starts
- **THEN** the shelf is shown, then exactly one place is empty

#### Scenario: Wrong seal
- **WHEN** the player chooses the wrong silhouette
- **THEN** that seal leaves the shelf and the round is still playable

#### Scenario: Hit target
- **WHEN** the shelf is shown on a phone
- **THEN** each choice target is at least 44px in both axes
