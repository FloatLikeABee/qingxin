# window-garden delta

## MODIFIED Requirements

### Requirement: Save and play view
`/modules/games/window-garden/play` SHALL mount a zh-CN pixel still life in the shared pixel stage. Growth, thirst, hunger, and insects SHALL be readable on the pot drawing. Normal pot selection SHALL be by pointing at pots. A visible empty-pot button strip SHALL NOT be shown. Keyboard and screen-reader navigation SHALL remain available without a second 12-button row. Every pot SHALL stay tappable on a 390-wide phone and on desktop. Large contextual actions, a pictured seed browser of the ten vegetables, pause, restart, 返回目录, and a simplified-gameplay disclaimer SHALL remain. localStorage save SHALL use schema version 3 and MUST load schema 1 and schema 2 by remapping legacy plant ids onto the ten vegetables without dropping coins, water, fertilizer, harvests, or planted beds. Corrupt JSON SHALL load a usable recovered garden. No account. Mouse, touch, and keyboard.

#### Scenario: Schema 1 migrate
- **WHEN** storage contains a schema-1 garden with a planted tomato and mint seeds
- **THEN** the loaded garden returns that tomato, remaps mint seeds to scallion, and is not a recovered blank garden

#### Scenario: Schema 2 migrate
- **WHEN** storage contains a schema-2 garden with sunflower, fern, and cactus beds
- **THEN** those beds become chili, lettuce, and radish and coins are unchanged

#### Scenario: Picture follows the save
- **WHEN** a bed's stage changes
- **THEN** that pot's pixel drawing changes with the stage and the saved coins and beds are otherwise unchanged

#### Scenario: Corrupt save
- **WHEN** storage contains `{nope`
- **THEN** the loaded garden is a fresh garden marked recovered
