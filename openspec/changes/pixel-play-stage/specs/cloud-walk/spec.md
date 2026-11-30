# cloud-walk Specification

## Purpose
Runs 云上散步 as a taskless stroll in the shared pixel stage. There is nothing to win or lose.

## ADDED Requirements

### Requirement: Stroll
云上散步 SHALL be playable. The player SHALL walk and stop on a pale path. Each step SHALL land on a whole pixel of the buffer. Distance SHALL be shown by shifting the shared ink ramp, not by a smooth gradient. The walker SHALL be an original silhouette. The toy SHALL NOT have a fail state, a score, jumps onto coins, or a castle.

#### Scenario: Stop is allowed
- **WHEN** the player does nothing
- **THEN** the stroll continues to exist and does not end

#### Scenario: Whole pixels
- **WHEN** the walker takes a step
- **THEN** the walker position changes by a whole number of buffer pixels
