# Spike Changelog

## [Concurrent On-Call] - {PR_MERGE_DATE}

- `Who Is Oncall`, `My Oncall` and the on-call details now show everyone on call when a schedule puts several people on call at once, each with their position (the schedule's name for it, such as "Primary", or "Position 1", "Position 2"). A schedule with one person on call looks as it did
- The on-call details list everyone on call next, not only the first person
- `My Oncall` now marks the schedules you are on call for and shows when your shift ends; it read a field the API no longer sends, so it never did
- `My Oncall` now says "You are oncall" in its title when you are; it always said you were not
- On-call views read the API's `activeShifts` and `nextShifts` lists, ahead of the single-person fields the API removes on 8 March 2027

## [New Logo and Bug Fixes] - {PR_MERGE_DATE}

- Updated the extension icon and menu bar icon to Spike's new logo
- Menu bar icon now adapts to light and dark appearance
- Fixed `Open Incidents` and the menu bar command reading incidents from a response shape the API no longer returns, which left the list erroring and the menu bar permanently showing no open incidents
- Fixed the same incident appearing several times in `Open Incidents` as you scrolled, because pagination was sent in a form the API ignored and every page returned the first one
- Fixed `Open Incidents`, `My Oncall` and `Favorites` crashing with an unsupported navigation child instead of showing the error when a request fails
- Refreshed the App Store screenshots

## [BUG fixes] - 2024-11-19

- Fixed TypeError in `Who is oncall` command by adding proper null checks for oncall user profiles and metadata
- Update Readme

## [Initial Version] - 2024-11-04
