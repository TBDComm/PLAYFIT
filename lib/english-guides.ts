// Keep editorial advice keyed by Steam AppID so translated cards use the same player limits.
export const plans: Record<number, [string, string]> = {
  548430: [
    'Start with a short mining mission',
    'Pair the scout lighting the cave with the teammate placing platforms. Before mining the last vein, agree who will call the drop pod.',
  ],
  1509960: [
    'Take turns calling jumps',
    'Clear one area. Let one person count down each jump and rotate the caller after a miss so everyone has something to do.',
  ],
  291550: [
    'Play three private matches',
    'Start with a free-for-all to gauge skill. Put the two strongest players on opposite teams in the next round.',
  ],
  413150: [
    'Aim for three in-game days',
    'Split up fishing and farming, then decide how to spend your earnings together. Check for a spare cabin before inviting a new farmhand.',
  ],
  620: [
    'Finish one co-op course',
    'Learn each player’s portal colors. If you spot a solution first, try a ping where your partner can see it before giving the answer away.',
  ],
  582500: [
    'Solve the first riddle',
    'You each see different clues. Test your mics, agree what to call one symbol and turn off screen sharing.',
  ],
  1426210: [
    'Play one chapter together',
    'Check Friend’s Pass before buying. When your tools change, take a moment to show each other what they can do.',
  ],
  945360: [
    'Play two rounds on one map',
    'On an unfamiliar map, describe the last known location and where the body turned up. Try one impostor for a small group.',
  ],
  1966720: [
    'Try to meet your first quota',
    'Choose a navigator on the ship and a hauling team. Practice finding your way back to the exit before going deeper.',
  ],
  892970: [
    'Build a shelter before it rains',
    'Split wood gathering and construction. If you may not all return next time, finish a roof and beds before attempting a boss.',
  ],
  1568590: [
    'Start with two simple rounds',
    'Keep extra roles off at first. Ask each person to sum up their last route in one sentence during meetings.',
  ],
  632360: [
    'Try one run with different survivors',
    'Rotate who opens the next chest. Difficulty rises with time, so agree when to move on before you start looting.',
  ],
  1217060: [
    'Try different weapons',
    'Call out preferred weapon types so you can trade gear. Pick a place to regroup if enemies surround you.',
  ],
  1782210: [
    'Host a few short rounds',
    'Agree how long anyone should wait after elimination. Favor games with short spectator time in small groups.',
  ],
  550: [
    'Reach the next safe room',
    'Choose a leader and a rear guard. Move in pairs to rescue teammates without scattering.',
  ],
  739630: [
    'Investigate a small house',
    'Divide up the equipment and read out evidence. A nervous teammate can track activity and guide the team from the van.',
  ],
  105600: [
    'Build a house and explore underground',
    'One person builds a workbench while others make torches and rope. Regroup before summoning bosses.',
  ],
  108600: [
    'Meet at your first safe house',
    'Choose a town and landmark. One team can gather food while the others barricade the entrances.',
  ],
  252490: [
    'Pick a server before building',
    'Compare schedules and server wipe intervals. If you enjoy construction more than raids, look for crafting and exploration tags.',
  ],
}

export const guides: Record<string, [string, string, string, string]> = {
  '4-player': [
    '4-player co-op',
    'Four-player co-op games on Steam',
    'An hour together suits a game with a clear mission ending. For a weekly group, try a world you can return to. Compare first goals and roles below.',
    'PICO PARK has simple controls. Deep Rock Galactic splits exploration and combat duties, while pings in Gunfire Reborn help on quiet nights.',
  ],
  'free-multiplayer': [
    'Free multiplayer',
    'Free Steam games to play together',
    'From two-player riddles to group deduction, each base game is free to start. Choose by group size and access to voice chat.',
    'Try We Were Here with two mics or Brawlhalla without voice. For five or more, vote on whether to debate clues or play quick rounds. Check for paid extras.',
  ],
  'coop-horror': [
    'Co-op horror',
    'Co-op horror games for friends',
    'Ghost hunting, exploring unfamiliar buildings and fighting through zombies ask different things of a four-player team.',
    'Let a less confident player guide the team from a van or ship. Agree on a stopping point before the first scare.',
  ],
  '6-plus': [
    '6+ players',
    'Steam party games for six or more',
    'Keep six friends in one game. If more than eight people are joining, check each game’s maximum first.',
    'Free-for-alls and deduction games work with odd numbers. Start with short rounds while waiting for late arrivals.',
  ],
  'low-spec': [
    'Low-end PCs',
    'Multiplayer Steam games for modest PCs',
    'These games list 4 GB or less as their minimum Windows memory. Check graphics and OS requirements before buying.',
    'Run the tutorial on the oldest laptop first. If it stutters, try again with video calling and screen sharing off.',
  ],
  '2-player': [
    '2-player co-op',
    'Two-player Steam co-op games',
    'Would you rather describe hidden clues or tackle the same obstacle together? Compare online puzzles and longer adventures for two.',
    'Take turns guiding each other in Portal 2. Pick It Takes Two for a regular night together and check Friend’s Pass terms before buying.',
  ],
  'no-mic': [
    'No mic',
    'Steam co-op games to play without voice chat',
    'Look for a way to point at a shared target or split a project into jobs that do not require constant coordination.',
    'For two, ping the surface for the next portal in Portal 2. For four, mark a mineral vein with the laser pointer in Deep Rock Galactic. If people need breaks, build a Terraria base and regroup in text chat before summoning a boss.',
  ],
  'one-hour': [
    'One hour',
    'Multiplayer games for a one-hour night with friends',
    'Pick an end point before inviting anyone. These plans assume everyone has installed the game and describe a session, not a full playthrough.',
    'Reserve ten minutes for setup and ten to wind down. If someone might leave early, play three Brawlhalla matches or one PICO PARK area. For a pair staying the whole hour, aim for one Portal 2 course and save the tricky room for next time.',
  ],
  'six-player-survival': [
    '5–6 survival',
    'Online survival games for five or six friends',
    'Check both player slots and group limits. A server with room for six may still restrict the size of a team.',
    'In Valheim, split into pairs for building, food and exploration. In Project Zomboid, agree on one version, mod list and starting town. In Rust, skip small-team servers and check the posted group rules first.',
  ],
  survival: [
    'Online survival',
    'What to play after Project Zomboid or Rust',
    'Think back to your favorite moment. Was it defending a base, gathering supplies or escaping zombies? Use the goal to narrow your choices.',
    'For different schedules, share a Valheim or Terraria base and save bosses for group nights. For competition, compare Rust server rules first.',
  ],
}
