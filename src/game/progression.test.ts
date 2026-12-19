import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCampaignMedal,
  applyMatchProgression,
  CHALLENGES,
  claimDailyBonusChest,
  createDefaultProgression,
  EMOTE_CATALOG,
  exportProfileCode,
  getDailyMissions,
  getLevelInfo,
  importProfileCode,
  KO_EFFECT_CATALOG,
  unlockOrEquipAura,
  unlockOrEquipEmote,
  unlockOrEquipHat,
  unlockOrEquipKoEffect,
  unlockOrEquipWeaponSkin,
  WEAPON_SKIN_CATALOG,
  type ProgressionState,
} from './progression';
import type { MatchType, RaceSummary } from './types';

function makeSummary(
  overrides?: Partial<RaceSummary['rankings'][number]>,
  matchType: MatchType = 'arena',
  extra?: Partial<RaceSummary>,
): RaceSummary {
  return {
    mode: 'solo',
    matchType,
    trackId: matchType === 'arena' ? 'arene_cahier' : 'cahier',
    winnerId: 'p1',
    duration: 42,
    isNewRecord: false,
    bestTime: null,
    ...extra,
    rankings: [
      {
        id: 'p1',
        name: 'Stickman',
        colorIndex: 0,
        isHuman: true,
        rank: 1,
        finishTime: matchType === 'race' ? 42 : null,
        progress: 1,
        hitsLanded: 8,
        trapsHit: 2,
        kosScored: 2,
        stocks: 2,
        maxCombo: 4,
        weaponHitsLanded: 5,
        barrelsExploded: 3,
        ...overrides,
      },
    ],
  };
}

test('default progression starts with starter coins, ninja headband, and classic weapon skin', () => {
  const prog = createDefaultProgression();
  assert.equal(prog.coins, 60);
  assert.ok(prog.unlockedHats.includes('none'));
  assert.ok(prog.unlockedHats.includes('ninja'));
  assert.equal(prog.equippedHat, 'ninja');
  assert.equal(prog.equippedAura, 'none');
  assert.equal(prog.equippedWeaponSkin, 'classic');
  assert.ok(prog.unlockedWeaponSkins.includes('classic'));
});

test('applyMatchProgression awards match coins, completes all 12 challenges without duplicate payouts', () => {
  const initial = createDefaultProgression();
  const summary = makeSummary();

  const first = applyMatchProgression(initial, summary);
  assert.ok(first.reward.coinsEarned > 50, 'should award base + win + action coins');
  assert.ok(first.reward.challengeBonusCoins > 0, 'should award challenge bonus coins');
  // Qualifying challenges in this arena win: first_ko, combo_master, arsenal_ace, pyromaniac, arena_champ (5)
  assert.equal(first.reward.newlyCompletedChallenges.length, 5);
  assert.equal(first.next.completedChallenges.length, 5);
  assert.equal(
    first.next.coins,
    initial.coins +
      first.reward.coinsEarned +
      first.reward.challengeBonusCoins +
      (first.reward.dailyBonusCoins ?? 0),
  );
  assert.ok((first.reward.xpEarned ?? 0) > 0, 'should award XP on match finish');
  assert.equal(first.next.stats.totalKOs, 2);
  assert.equal(first.next.stats.bestCombo, 4);
  assert.equal(first.next.stats.totalWeaponHits, 5);
  assert.equal(first.next.stats.barrelsExploded, 3);

  // Playing another identical arena match should NOT re-award already completed challenges
  const second = applyMatchProgression(first.next, summary);
  assert.equal(second.reward.newlyCompletedChallenges.length, 0);
  assert.equal(second.reward.challengeBonusCoins, 0);

  // Finishing a race completes speed_runner (6th challenge)
  const third = applyMatchProgression(second.next, makeSummary({}, 'race'));
  assert.equal(third.reward.newlyCompletedChallenges.length, 1);
  assert.equal(third.reward.newlyCompletedChallenges[0].id, 'speed_runner');
  assert.equal(third.next.completedChallenges.length, 6);

  // Completing a Survival + Boss + Tournament + Perfect Dodge + Demolition + Rides run finishes remaining 6 challenges
  const fourth = applyMatchProgression(
    third.next,
    makeSummary(
      { perfectDodges: 3, platformsBroken: 5, ridesUsed: 5 },
      'survival',
      { survivalWaveReached: 4, bossesDefeated: 1 },
    ),
    { tournamentWon: true },
  );
  assert.equal(fourth.reward.newlyCompletedChallenges.length, 6);
  assert.equal(fourth.next.completedChallenges.length, CHALLENGES.length);
  assert.equal(CHALLENGES.length, 12);

  // Training Dojo gives zero progression mutation
  const training = applyMatchProgression(fourth.next, makeSummary({}, 'training'));
  assert.equal(training.reward.coinsEarned, 0);
  assert.equal(training.next, fourth.next);
});

test('unlockOrEquipHat, unlockOrEquipAura, and unlockOrEquipWeaponSkin spend coins, unlock, and equip cleanly', () => {
  let state = createDefaultProgression();
  // Cannot afford cowboy (cost 80) with 60 coins
  const blocked = unlockOrEquipHat(state, 'cowboy');
  assert.equal(blocked, state);
  assert.equal(blocked.equippedHat, 'ninja');

  // Grant enough coins and unlock wizard hat + plasma aura + gold weapon skin
  state = { ...state, coins: 900 };
  const afterHat = unlockOrEquipHat(state, 'wizard');
  assert.equal(afterHat.coins, 710);
  assert.ok(afterHat.unlockedHats.includes('wizard'));
  assert.equal(afterHat.equippedHat, 'wizard');

  // Equipping already unlocked hat is free
  const backToNinja = unlockOrEquipHat(afterHat, 'ninja');
  assert.equal(backToNinja.coins, 710);
  assert.equal(backToNinja.equippedHat, 'ninja');

  const afterAura = unlockOrEquipAura(backToNinja, 'plasma');
  assert.equal(afterAura.coins, 430);
  assert.ok(afterAura.unlockedAuras.includes('plasma'));
  assert.equal(afterAura.equippedAura, 'plasma');

  assert.equal(WEAPON_SKIN_CATALOG.length, 5);
  const afterSkin = unlockOrEquipWeaponSkin(afterAura, 'gold');
  assert.equal(afterSkin.coins, 290);
  assert.ok(afterSkin.unlockedWeaponSkins.includes('gold'));
  assert.equal(afterSkin.equippedWeaponSkin, 'gold');

  // Switching back to classic is free
  const backClassic = unlockOrEquipWeaponSkin(afterSkin, 'classic');
  assert.equal(backClassic.coins, 290);
  assert.equal(backClassic.equippedWeaponSkin, 'classic');
});

test('getLevelInfo computes level progression and getDailyMissions picks 3 daily missions', () => {
  const lvl1 = getLevelInfo(0);
  assert.equal(lvl1.level, 1);
  assert.equal(lvl1.xpNeeded, 120);
  assert.equal(lvl1.progress, 0);

  const lvl2 = getLevelInfo(180);
  assert.equal(lvl2.level, 2);
  assert.equal(lvl2.xpInLevel, 60);
  assert.equal(lvl2.progress, 0.25);

  const missions = getDailyMissions('2026-12-18');
  assert.equal(missions.length, 3);
  for (const m of missions) {
    assert.ok(m.target >= 1);
    assert.ok(m.rewardCoins > 0);
  }
});

test('unlockOrEquipEmote and unlockOrEquipKoEffect unlock and equip cosmetics properly', () => {
  assert.equal(EMOTE_CATALOG.length, 6);
  assert.equal(KO_EFFECT_CATALOG.length, 6);

  let state = { ...createDefaultProgression(), coins: 600 };
  const afterEmote = unlockOrEquipEmote(state, 'crown');
  assert.ok(afterEmote.unlockedEmotes.includes('crown'));
  assert.equal(afterEmote.equippedEmote, 'crown');
  assert.ok(afterEmote.coins < state.coins);

  const afterKo = unlockOrEquipKoEffect(afterEmote, 'comic_boom');
  assert.ok(afterKo.unlockedKoEffects.includes('comic_boom'));
  assert.equal(afterKo.equippedKoEffect, 'comic_boom');
  assert.ok(afterKo.coins < afterEmote.coins);
});

test('applyCampaignMedal upgrades medals without downgrading and awards bonus coins', () => {
  const base = createDefaultProgression();
  const bronze = applyCampaignMedal(base, 'm1_notebook_sprint', 'bronze', 40);
  assert.equal(bronze.next.campaignMedals['m1_notebook_sprint'], 'bronze');
  assert.ok(bronze.bonusCoins > 0);

  // Re-earning bronze should not downgrade or re-award
  const dup = applyCampaignMedal(bronze.next, 'm1_notebook_sprint', 'bronze', 40);
  assert.equal(dup.bonusCoins, 0);

  // Upgrading to gold should update medal and award bonus
  const gold = applyCampaignMedal(dup.next, 'm1_notebook_sprint', 'gold', 40);
  assert.equal(gold.next.campaignMedals['m1_notebook_sprint'], 'gold');
  assert.ok(gold.bonusCoins > 0);

  // Trying to apply silver after gold must NOT downgrade
  const noDowngrade = applyCampaignMedal(gold.next, 'm1_notebook_sprint', 'silver', 40);
  assert.equal(noDowngrade.next.campaignMedals['m1_notebook_sprint'], 'gold');
  assert.equal(noDowngrade.bonusCoins, 0);
});

test('claimDailyBonusChest grants +80 coins once per day when all 3 daily missions are complete', () => {
  const day = '2026-12-19';
  const missions = getDailyMissions(day);
  let state = createDefaultProgression();
  // Incomplete missions -> 0 bonus
  const blocked = claimDailyBonusChest(state, day);
  assert.equal(blocked.bonus, 0);

  // Complete all 3 missions
  const fullProgress: Record<string, number> = {};
  for (const m of missions) fullProgress[m.id] = m.target;
  state = {
    ...state,
    dailyDate: day,
    dailyProgress: fullProgress,
    dailyClaimed: missions.map((m) => m.id),
  };

  const claimed = claimDailyBonusChest(state, day);
  assert.equal(claimed.bonus, 80);
  assert.equal(claimed.next.coins, state.coins + 80);
  assert.equal(claimed.next.dailyChestClaimedDate, day);

  // Second claim same day -> 0 bonus
  const again = claimDailyBonusChest(claimed.next, day);
  assert.equal(again.bonus, 0);
});

test('exportProfileCode and importProfileCode round-trip SRPROF1 save codes and reject invalid input', () => {
  let state: ProgressionState = { ...createDefaultProgression(), coins: 777, xp: 450 };
  state = unlockOrEquipEmote(state, 'flex');
  state = unlockOrEquipKoEffect(state, 'lightning_ko');
  const code = exportProfileCode(state);
  assert.ok(code.startsWith('SRPROF1:'), 'Profile code must start with SRPROF1:');

  const restored = importProfileCode(code);
  assert.ok(restored !== null);
  assert.equal(restored!.coins, state.coins);
  assert.equal(restored!.xp, 450);
  assert.equal(restored!.equippedEmote, 'flex');
  assert.equal(restored!.equippedKoEffect, 'lightning_ko');
  assert.equal(importProfileCode('BAD_DATA'), null);
});


