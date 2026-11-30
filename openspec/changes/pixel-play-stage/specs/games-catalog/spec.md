# games-catalog delta

## MODIFIED Requirements

### Requirement: Extensible games registry
The system SHALL expose a typed in-memory games registry that can list multiple games. Each entry SHALL include an id, zh-CN title, short description, category, tags, cover motif, play CTA label, and status `playable` or `coming`. Six games SHALL be playable: 便利店经理, 窗前庭园, 晴空出击, 烹饪, 云上散步, and 记忆货架. 潮汐呼吸 SHALL stay visible as 即将到来. The four pixel toys SHALL use integer-scaled stamps from the shared pixel ink ramp. 便利店经理 and 晴空出击 covers MAY stay soft.

#### Scenario: Registry lists three playable games
- **WHEN** the catalog is loaded
- **THEN** entries `convenient-store`, `window-garden`, `sky-sortie`, `home-cooking`, `cloud-walk`, and `memory-shelf` have status `playable`

#### Scenario: Placeholders remain visible
- **WHEN** the catalog is loaded
- **THEN** 潮汐呼吸 remains `coming`

#### Scenario: Old florist URL
- **WHEN** a user opens `/modules/games/corner-florist`
- **THEN** they are redirected to `/modules/games/window-garden`

#### Scenario: Old night URL
- **WHEN** a user opens `/modules/games/night-puzzle`
- **THEN** they are redirected to `/modules/games/sky-sortie`

#### Scenario: Pixel stamps
- **WHEN** the catalog shows 烹饪, 窗前庭园, 云上散步, or 记忆货架
- **THEN** each card shows a stamp drawn at the stamp's pixel size and scaled by a whole number
