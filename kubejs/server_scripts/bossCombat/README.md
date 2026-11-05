# Boss Combat Profiles

## Overview

The boss combat system gives Chapter II and Chapter III bosses health-based
damage adaptations. As a boss loses health, it can gain resistances, announce
phase changes, show resistance feedback to the attacker, and run custom visual
or gameplay effects.

The implementation is split between two server scripts:

| File | Responsibility |
| --- | --- |
| `server_scripts/bossCombat/framework.js` | Stage resolution, damage classification, reduction, announcements, feedback, event adapters, and the registration API |
| `server_scripts/bossCombat/profiles.js` | Boss-specific thresholds, multipliers, messages, sounds, particles, effects, and lightning |

`framework.js` must load before `profiles.js`. The current filenames naturally
provide that order.

## Profile Structure

Profiles are registered through `global.GateBossCombat.registerProfile`:

```js
global.GateBossCombat.registerProfile("example:boss", {
  announceRadius: 96,
  defaultMultiplier: 1,
  debug: false,
  stages: [
    {
      id: "normal",
      atOrBelow: 1,
      damage: { default: 1 },
    },
    {
      id: "flame_guard",
      atOrBelow: 0.6,
      announce: "The boss raises a flame guard! Fire magic damage is reduced by 70%.",
      resistMessage: "The flame guard consumes your fire magic.",
      damage: {
        fire_magic: 0.3,
        default: 1,
      },
      onEnter: function (context) {
        context.level.spawnLightning(
          context.boss.x,
          context.boss.y,
          context.boss.z,
          true,
        );
      },
    },
  ],
});
```

### Profile fields

| Field | Meaning |
| --- | --- |
| `announceRadius` | Maximum distance at which players receive phase announcements; defaults to 96 blocks |
| `defaultMultiplier` | Fallback multiplier when no stage rule matches; defaults to `1` |
| `debug` | Sends the resolved stage, damage amounts, matched category, and classified types to chat and the log |
| `stages` | One or more health-stage definitions |

### Stage fields

| Field | Meaning |
| --- | --- |
| `id` | Stable stage identifier stored in the boss's persistent data |
| `atOrBelow` | Inclusive health ratio from greater than `0` through `1`; `0.6` means 60% health or below |
| `belowHealth` | Backwards-compatible alias for `atOrBelow` |
| `damage` | Damage category or exact damage-type ID mapped to a multiplier |
| `announce` | Optional nearby-player message when the boss enters this stage |
| `resistMessage` | Message associated with resistance rules introduced by this stage |
| `resistMessages` | Optional explicit category-to-message map for stages with multiple resistance messages |
| `onEnter` | Optional callback invoked when the boss enters this stage |

The final damage is calculated as:

```text
final damage = incoming damage * matched multiplier
reduction percentage = (1 - multiplier) * 100
```

For example, `fire_magic: 0.3` retains 30% of the incoming damage and therefore
reduces it by 70%. Announcement percentages must describe the reduction, not
the retained damage.

## Stage Resolution and Accumulation

The framework selects the lowest applicable health threshold. Stage progression
is intentionally not monotonic: if a boss heals above a threshold, it can return
to an earlier stage. Entering another stage updates the stored stage ID and can
fire its announcement and callback again.

Resistance rules accumulate as health decreases. If a boss gains fire resistance
at 60% health and kinetic resistance at 30%, both resistances are active below
30%. A rule declared again in a later stage overrides the earlier multiplier.

Resistance messages accumulate by category in the same way. This ensures a fire
attack in the later kinetic stage still displays the fire-resistance message,
while a kinetic attack displays the kinetic-resistance message. Existing profiles
using a single `resistMessage` are normalized automatically. Use `resistMessages`
when one stage introduces multiple categories that need different wording:

```js
{
  id: "dual_guard",
  atOrBelow: 0.25,
  damage: {
    kinetic: 0.25,
    fire_magic: 0.4,
    default: 1,
  },
  resistMessages: {
    kinetic: "The armor absorbs the impact.",
    fire_magic: "The core consumes the flame.",
  },
}
```

## Damage Classification

The exact namespaced damage-type ID is checked first. The built-in classifier
then adds broader categories by inspecting both damage-type IDs and damage-type
tags. This is important for magic damage, because Iron's Spells and related mods
expose school names such as `irons_spellbooks:fire_magic` as tags as well as IDs.

Supported category families include:

- Physical: `melee`, `physical`, `projectile`, `kinetic`, `bullet`, `rocket`, and
  `explosion`.
- Magic schools: `aqua_magic`, `blood_magic`, `eldritch_magic`, `ender_magic`,
  `evocation_magic`, `fire_magic`, `holy_magic`, `ice_magic`,
  `lightning_magic`, and `nature_magic`.
- General magic and aliases: `magic`, `flame_magic`, `frost_magic`, `flame`,
  `frost`, `lightning`, `holy`, `blood`, `nature`, `ender`, and `arcane`.
- Other: `fire`, `environmental`, or an exact namespaced damage-type ID.

The general magic check recognizes `gate:magic_damage`, `forge:is_magic`, and
`neoforge:is_magic`, plus the known school IDs and tags. The GATE tag values are
defined in `data/gate/tags/damage_type/magic_damage.json`.

Additional mod integrations can register a classifier without changing the
framework:

```js
global.GateBossCombat.registerClassifier(
  "gate:example_classifier",
  10,
  function (context) {
    if (context.damageType === "example:void_bolt") {
      context.add("ender_magic");
      context.add("magic");
    }
  },
);
```

Higher classifier priority runs first. Categories are resolved in insertion
order, so specific categories should be added before general categories.

## Damage Event Adapters

Normal and modded damage is reduced in Forge's native `LivingHurtEvent`, where
the damage amount is still mutable. TaCZ gun damage uses
`TimelessGunEvents.entityHurtByGunPre` instead because TaCZ later divides its
base damage into armor-piercing and non-armor-piercing portions. TaCZ damage is
skipped in the Forge handler to prevent applying the multiplier twice.

The TaCZ post event, KubeJS entity-hurt observer, and once-per-second server
health observer keep stage transitions and announcements synchronized after
health changes. The internal `adapterName` argument is only a diagnostic label:
it logs once when an event path first observes a registered boss and does not
affect damage behavior.

## Resistance Feedback

When a player uses a resisted damage type, the framework displays the matched
category's message in the action bar. Feedback has a 40-tick (two-second)
per-player cooldown.

The cooldown is held in a UUID-keyed in-memory map. It is deliberately not saved
to player persistent data because it is temporary UI throttling. It resets on a
server-script reload or server restart, preventing an old saved tick value from
suppressing feedback after the server tick counter resets.

## Custom Stage Effects

`onEnter` receives this context:

| Property | Value |
| --- | --- |
| `boss` | Boss entity entering the stage |
| `profile` | Normalized registered profile |
| `stage` | Stage being entered |
| `level` | Server level containing the boss |

The current profiles use callbacks for themed particles, sounds, potion effects,
and visual lightning. Callback errors are caught and logged so a cosmetic failure
does not stop damage reduction or other boss logic. Sound calls should pass the
boss as the source entity to avoid ambiguous Rhino overload selection:

```js
context.level.playSound(
  context.boss,
  context.boss.blockPosition(),
  "minecraft:entity.blaze.shoot",
  "hostile",
  1.5,
  0.6,
);
```

Use `let` for declarations in these scripts. Avoid `const` in repeatedly invoked
KubeJS/Rhino callbacks because this environment has produced false redeclaration
errors.

## Current Balance

All fourteen Chapter II and Chapter III bosses have three stages: a baseline
stage and two adaptation stages. Health thresholds vary per boss, resistance
strengths range from 60% through 85%, and lower-health stages retain the earlier
resistance.

| Boss | First adaptation | Second adaptation |
| --- | --- | --- |
| Ancient Remnant | 70% health: projectile, 65% reduction | 35% health: melee, 80% reduction |
| Scylla | 60%: aqua magic, 70% | 25%: lightning, 60% |
| Harbinger | 75%: bullets, 80% | 40%: explosions, 65% |
| Maledictus | 55%: ice magic, 60% | 20%: melee, 75% |
| Dead King | 65%: ice magic, 65% | 35%: projectiles, 70% |
| Pyromancer | 70%: fire magic, 80% | 30%: explosions, 60% |
| Underworld Knight | 60%: melee, 70% | 25%: kinetic, 80% |
| Netherite Monstrosity | 75%: fire magic, 85% | 40%: explosions, 65% |
| Ignis | 50%: fire magic, 80% | 30%: kinetic, 70% |
| Leviathan | 65%: aqua magic, 60% | 20%: ender magic, 80% |
| Ender Dragon | 70%: ender magic, 65% | 35%: projectiles, 75% |
| Ender Guardian | 60%: ender magic, 70% | 30%: kinetic, 80% |
| Dark Doppelganger | 75%: physical, 60% | 25%: magic, 70% |
| Night Warden | 50%: eldritch magic, 80% | 15%: magic, 65% |

## Testing and Troubleshooting

After changing profiles or the framework:

1. Run `/kubejs reload server_scripts` when supported, or `/reload`.
2. Spawn the boss in a disposable test world.
3. Cross each health threshold with matching and non-matching damage types.
4. Confirm the damage amount, announcement, action-bar message, and custom effect.
5. Review `logs/kubejs/` and `logs/latest.log` for errors.

Set `debug: true` temporarily to receive messages in this form:

```text
[Boss Debug] cataclysm:ignis/molten_guard: 97 -> 19.4, matched fire_magic, types=[irons_spellbooks:fire_magic, fire_magic, flame_magic, flame, magic]
```

`matched default` means none of the classified categories matched a stage rule.
If the displayed type is correct but still resolves to `default`, verify that the
profile key uses the canonical category added by the classifier and that the
damage type is recognized by both its exact ID and tag.
