(() => {
  "use strict";

  const BEST_KEY = "neonFluxLastSignal.best.v1";
  const MUTE_KEY = "neonFluxLastSignal.muted.v1";
  // Ads stay off for the Basic Launch build. Re-enable only after the platform
  // confirms ads are available and the placements have been tested.
  const AD_REWARDS_ENABLED = false;
  const TAU = Math.PI * 2;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const random = (min, max) => min + Math.random() * (max - min);
  const distanceSquared = (ax, ay, bx, by) => {
    const dx = ax - bx;
    const dy = ay - by;
    return dx * dx + dy * dy;
  };
  const formatScore = (value) => String(Math.floor(value)).padStart(6, "0");
  const safeStorage = {
    get(key, fallback) {
      try {
        const value = window.localStorage.getItem(key);
        return value === null ? fallback : value;
      } catch (_) {
        return fallback;
      }
    },
    set(key, value) {
      try {
        window.localStorage.setItem(key, String(value));
      } catch (_) {
        // Storage can be unavailable in private or embedded browser contexts.
      }
    }
  };

  // ---------------------------------------------------------------------------
  // v2 progression: coins, upgrades, orb skins and goals
  // ---------------------------------------------------------------------------
  const SAVE_KEY = "neonFluxLastSignal.save.v2";
  const DAILY_REWARDS = [25, 35, 50, 70, 95, 125, 175];
  const DAILY_TASK_SECONDS = 270; // 4 minutes 30 seconds
  const DAILY_TASK_REWARD = 60;

  const ZONES = [
    { minWave: 1, name: "CYAN SIGNAL", top: "#11152d", mid: "#090d1b", bot: "#04060d", grid: "rgba(120, 160, 202, .045)", corner: "rgba(102, 242, 255, .48)", glow: "rgba(52, 68, 142, .09)" },
    { minWave: 3, name: "AMBER DRIFT", top: "#241712", mid: "#130d15", bot: "#05050a", grid: "rgba(255, 196, 120, .05)", corner: "rgba(255, 196, 102, .52)", glow: "rgba(148, 86, 40, .10)" },
    { minWave: 5, name: "MAGENTA STORM", top: "#23102b", mid: "#110a1c", bot: "#05040c", grid: "rgba(232, 130, 255, .052)", corner: "rgba(246, 118, 224, .52)", glow: "rgba(130, 48, 152, .11)" },
    { minWave: 7, name: "CRIMSON MATRIX", top: "#260f19", mid: "#120912", bot: "#050409", grid: "rgba(255, 104, 138, .052)", corner: "rgba(255, 92, 134, .55)", glow: "rgba(150, 36, 68, .11)" },
    { minWave: 10, name: "PRISM VOID", top: "#171432", mid: "#0a0b1d", bot: "#04050c", grid: "rgba(140, 235, 255, .058)", corner: "rgba(164, 248, 255, .62)", glow: "rgba(96, 78, 196, .13)" }
  ];

  const zoneForWave = (wave) => {
    let active = ZONES[0];
    for (const z of ZONES) {
      if (wave >= z.minWave) active = z;
    }
    return active;
  };

  const PERKS = [
    { id: "graze_nova", tag: "COMBAT", accent: "#65f5ff", name: "GRAZE NOVA", desc: "Every 5 near-misses unleashes a shockwave that clears nearby orbs." },
    { id: "plasma_wake", tag: "PHASE", accent: "#b89aff", name: "PLASMA WAKE", desc: "Moving while phased leaves energy pulses that shatter orbs." },
    { id: "overclock", tag: "RISK / REWARD", accent: "#ffd27a", name: "OVERCLOCKED CORE", desc: "+50% score, +35% coins, and +12% speed for the rest of this run." },
    { id: "phase_refund", tag: "FLOW", accent: "#7dffb3", name: "PHASE REFUND", desc: "Shattering 2+ orbs in one phase refunds 35% charge." },
    { id: "magnet_boost", tag: "UTILITY", accent: "#78e0ff", name: "MAGNET OVERDRIVE", desc: "+110 px shard pull range and +20% phase charge per shard." },
    { id: "aegis_patch", tag: "DEFENSE", accent: "#ff9de2", name: "AEGIS PATCH", desc: "Gain +1 emergency shield right now to block your next hit." }
  ];

  const PERK_SHORT = {
    graze_nova: "NOVA",
    plasma_wake: "WAKE",
    overclock: "OC",
    phase_refund: "REFUND",
    magnet_boost: "MAGNET",
    aegis_patch: "AEGIS"
  };

  const MEDALS = [
    { id: "first_parry", name: "FIRST PARRY", desc: "Land a Perfect Phase Parry", check: (s) => s.totalParries >= 1 },
    { id: "parry_master", name: "PARRY MASTER", desc: "Land 10 total parries", check: (s) => s.totalParries >= 10 },
    { id: "graze_runner", name: "GRAZE RUNNER", desc: "Score 25 lifetime near-misses", check: (s) => s.totalGrazes >= 25 },
    { id: "chain_dancer", name: "CHAIN DANCER", desc: "Hit a 5× near-miss streak", check: (s) => s.maxGrazeStreak >= 5 },
    { id: "wave_5", name: "WAVE 5 SURVIVOR", desc: "Reach Wave 5", check: (s) => s.bestWave >= 5 },
    { id: "wave_10", name: "WAVE 10 APEX", desc: "Reach Wave 10", check: (s) => s.bestWave >= 10 },
    { id: "boss_slayer", name: "BOSS SLAYER", desc: "Clear a boss event", check: (s) => s.bossesCleared >= 1 },
    { id: "veteran", name: "VETERAN SIGNAL", desc: "Complete 10 total runs", check: (s) => s.runs >= 10 }
  ];

  const DAILY_TRIALS = [
    { id: "turbo", name: "TURBO FLUX", desc: "Fast orbs · 2× coins", reward: 75, speedMult: 1.25, noShield: false, startWave: 2, scoreMult: 1.35, coinMult: 2 },
    { id: "glass", name: "GLASS APEX", desc: "No shields · 2× score & coins", reward: 75, speedMult: 1.05, noShield: true, startWave: 2, scoreMult: 2, coinMult: 2 },
    { id: "storm", name: "SPLITTER STORM", desc: "Intense wave 3 start · 2× coins", reward: 75, speedMult: 1.15, noShield: false, startWave: 3, scoreMult: 1.5, coinMult: 2 },
    { id: "phantom", name: "PHANTOM DRIFT", desc: "High speed · 2× score & coins", reward: 75, speedMult: 1.3, noShield: false, startWave: 3, scoreMult: 2, coinMult: 2 }
  ];

  const todayTrial = () => {
    const key = todayKey();
    let hash = 0;
    for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
    return DAILY_TRIALS[hash % DAILY_TRIALS.length];
  };

  const computeRank = (bestScore, bestWave) => {
    if (bestScore >= 15000 || bestWave >= 12) return { label: "SIGNAL GHOST", tier: "violet" };
    if (bestScore >= 8000 || bestWave >= 9) return { label: "APEX", tier: "gold" };
    if (bestScore >= 3500 || bestWave >= 6) return { label: "PHANTOM", tier: "gold" };
    if (bestScore >= 1200 || bestWave >= 3) return { label: "RUNNER", tier: "cyan" };
    return { label: "RECRUIT", tier: "cyan" };
  };

  const dateKey = (date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + d;
  };
  const todayKey = () => dateKey(new Date());
  const yesterdayKey = () => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return dateKey(d);
  };
  const formatClock = (seconds) => {
    const s = Math.max(0, Math.floor(seconds));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  };

  const UPGRADES = [
    { id: "charge", name: "FLUX CELLS", max: 5, base: 40, grow: 1.65,
      desc: (l) => "Phase charge fills " + (l * 15) + "% faster" },
    { id: "phase", name: "LONG PHASE", max: 5, base: 50, grow: 1.65,
      desc: (l) => "Phase lasts " + (0.78 + l * 0.12).toFixed(2) + "s" },
    { id: "magnet", name: "SIGNAL MAGNET", max: 5, base: 60, grow: 1.65,
      desc: (l) => "Pulls shards from " + (70 + l * 35) + " px" },
    { id: "shield", name: "AEGIS SHELL", max: 3, base: 100, grow: 2.0,
      desc: (l) => "Start with " + l + " shield" + (l > 1 ? "s" : "") + " (blocks one hit each)" },
    { id: "coin", name: "COIN AMP", max: 5, base: 80, grow: 1.8,
      desc: (l) => "Earn " + (l * 20) + "% more coins" }
  ];

  const SKINS = [
    { id: "cyan", name: "CYAN SIGNAL", price: 0, adUnlocks: 0, core: "#ffffff", mid: "#bdffff", edge: "#58e6ff", glow: "#62f3ff", fade: "rgba(51,122,255,.12)" },
    { id: "solar", name: "SOLAR FLARE", price: 120, adUnlocks: 1, core: "#fffbe8", mid: "#ffe9a6", edge: "#ffb43b", glow: "#ffc561", fade: "rgba(255,120,40,.12)" },
    { id: "toxic", name: "TOXIC BLOOM", price: 220, adUnlocks: 2, core: "#f6ffe9", mid: "#c9ff9e", edge: "#58f06a", glow: "#7dff72", fade: "rgba(30,180,80,.12)" },
    { id: "ice", name: "GHOST ICE", price: 350, adUnlocks: 3, core: "#ffffff", mid: "#e6efff", edge: "#a9c2ff", glow: "#d3e2ff", fade: "rgba(120,150,255,.12)" },
    { id: "royal", name: "ROYAL VOLT", price: 500, adUnlocks: 0, core: "#ffffff", mid: "#b9c9ff", edge: "#5a7dff", glow: "#6f8cff", fade: "rgba(60,60,255,.12)" },
    { id: "prism", name: "PRISM CORE", price: 900, adUnlocks: 0, rainbow: true, core: "#ffffff", mid: "#ffffff", edge: "#ffffff", glow: "#ffffff", fade: "rgba(255,255,255,.12)" }
  ];

  const MISSION_TYPES = {
    shards: { mode: "sum", targets: [12, 25, 45], rewards: [20, 40, 70], label: (n) => "Collect " + n + " shards" },
    phase: { mode: "sum", targets: [3, 6, 10], rewards: [25, 45, 70], label: (n) => "Use phase " + n + " times" },
    shatter: { mode: "sum", targets: [5, 12, 22], rewards: [30, 55, 90], label: (n) => "Shatter " + n + " orbs with phase" },
    survive: { mode: "max", targets: [45, 75, 120], rewards: [25, 50, 90], label: (n) => "Survive " + n + " seconds in one run" },
    wave: { mode: "max", targets: [4, 7, 10], rewards: [30, 60, 100], label: (n) => "Reach wave " + n },
    score: { mode: "max", targets: [1500, 3500, 7000], rewards: [30, 60, 100], label: (n) => "Score " + n + " in one run" },
    nearmiss: { mode: "sum", targets: [6, 14, 24], rewards: [25, 50, 80], label: (n) => "Graze " + n + " orbs" }
  };

  class SaveData {
    constructor() {
      this.data = this.load();
    }

    static defaults() {
      return {
        coins: 0, totalCoins: 0,
        upgrades: { charge: 0, phase: 0, magnet: 0, shield: 0, coin: 0 },
        skin: "cyan", owned: ["cyan"], skinAdProgress: {},
        missions: [], missionsDone: 0,
        daily: { lastClaim: null, streak: 0 },
        dailyMission: { date: todayKey(), seconds: 0, claimed: false },
        settings: { music: true, sfx: true, shake: true, touchOffset: false, lowFx: false },
        stats: { runs: 0, bestWave: 1, bestRush: 0, totalParries: 0, totalGrazes: 0, bossesCleared: 0, maxGrazeStreak: 0 },
        dailyTrial: { date: todayKey(), cleared: false }
      };
    }

    load() {
      const d = SaveData.defaults();
      try {
        const raw = JSON.parse(safeStorage.get(SAVE_KEY, "null"));
        if (raw && typeof raw === "object") {
          d.coins = Math.max(0, Math.floor(Number(raw.coins) || 0));
          d.totalCoins = Math.max(0, Math.floor(Number(raw.totalCoins) || 0));
          d.missionsDone = Math.max(0, Math.floor(Number(raw.missionsDone) || 0));
          for (const u of UPGRADES) {
            const level = Math.floor(Number(raw.upgrades && raw.upgrades[u.id]) || 0);
            d.upgrades[u.id] = clamp(level, 0, u.max);
          }
          if (Array.isArray(raw.owned)) d.owned = raw.owned.filter((id) => SKINS.some((s) => s.id === id));
          if (!d.owned.includes("cyan")) d.owned.unshift("cyan");
          d.skin = d.owned.includes(raw.skin) ? raw.skin : "cyan";
          if (Array.isArray(raw.missions)) {
            d.missions = raw.missions.filter((m) => m && MISSION_TYPES[m.type] && Number.isFinite(m.tier) &&
              m.tier >= 0 && m.tier <= 2).slice(0, 3).map((m) => ({
              type: m.type, tier: m.tier, progress: Math.max(0, Number(m.progress) || 0)
            }));
          }
          if (raw.skinAdProgress && typeof raw.skinAdProgress === "object") {
            for (const s of SKINS) {
              if (s.adUnlocks > 0) {
                const count = Math.floor(Number(raw.skinAdProgress[s.id]) || 0);
                if (count > 0) d.skinAdProgress[s.id] = clamp(count, 0, s.adUnlocks);
              }
            }
          }
          if (raw.daily && typeof raw.daily === "object") {
            d.daily = {
              lastClaim: typeof raw.daily.lastClaim === "string" ? raw.daily.lastClaim : null,
              streak: Math.max(0, Math.floor(Number(raw.daily.streak) || 0))
            };
          }
          if (raw.dailyMission && typeof raw.dailyMission === "object") {
            const today = todayKey();
            if (raw.dailyMission.date === today) {
              d.dailyMission = {
                date: today,
                seconds: clamp(Number(raw.dailyMission.seconds) || 0, 0, DAILY_TASK_SECONDS),
                claimed: Boolean(raw.dailyMission.claimed)
              };
            }
          }
          if (raw.settings && typeof raw.settings === "object") {
            d.settings = {
              music: raw.settings.music !== false,
              sfx: raw.settings.sfx !== false,
              shake: raw.settings.shake !== false,
              touchOffset: Boolean(raw.settings.touchOffset),
              lowFx: Boolean(raw.settings.lowFx)
            };
          }
          if (raw.stats && typeof raw.stats === "object") {
            d.stats = {
              runs: Math.max(0, Math.floor(Number(raw.stats.runs) || 0)),
              bestWave: Math.max(1, Math.floor(Number(raw.stats.bestWave) || 1)),
              bestRush: Math.max(0, Math.floor(Number(raw.stats.bestRush) || 0)),
              totalParries: Math.max(0, Math.floor(Number(raw.stats.totalParries) || 0)),
              totalGrazes: Math.max(0, Math.floor(Number(raw.stats.totalGrazes) || 0)),
              bossesCleared: Math.max(0, Math.floor(Number(raw.stats.bossesCleared) || 0)),
              maxGrazeStreak: Math.max(0, Math.floor(Number(raw.stats.maxGrazeStreak) || 0))
            };
          }
          if (raw.dailyTrial && typeof raw.dailyTrial === "object" && raw.dailyTrial.date === todayKey()) {
            d.dailyTrial = { date: todayKey(), cleared: Boolean(raw.dailyTrial.cleared) };
          }
        }
      } catch (_) {
        // Corrupt save: start fresh.
      }
      return d;
    }

    save() {
      safeStorage.set(SAVE_KEY, JSON.stringify(this.data));
    }

    level(id) { return this.data.upgrades[id] || 0; }

    cost(id) {
      const u = UPGRADES.find((item) => item.id === id);
      const level = this.level(id);
      if (!u || level >= u.max) return null;
      return Math.max(5, Math.round(u.base * Math.pow(u.grow, level) / 5) * 5);
    }

    addCoins(amount) {
      if (amount <= 0) return;
      this.data.coins += amount;
      this.data.totalCoins += amount;
    }

    buyUpgrade(id) {
      const cost = this.cost(id);
      if (cost === null || this.data.coins < cost) return false;
      this.data.coins -= cost;
      this.data.upgrades[id] += 1;
      this.save();
      return true;
    }

    owns(id) { return this.data.owned.includes(id); }

    buySkin(id) {
      const skin = SKINS.find((s) => s.id === id);
      if (!skin || this.owns(id) || this.data.coins < skin.price) return false;
      this.data.coins -= skin.price;
      this.data.owned.push(id);
      this.data.skin = id;
      this.save();
      return true;
    }

    equipSkin(id) {
      if (!this.owns(id)) return false;
      this.data.skin = id;
      this.save();
      return true;
    }

    skin() {
      return SKINS.find((s) => s.id === this.data.skin) || SKINS[0];
    }

    skinAdCount(id) {
      return Math.max(0, Math.floor(Number(this.data.skinAdProgress[id]) || 0));
    }

    addSkinAdProgress(id) {
      const skin = SKINS.find((s) => s.id === id);
      if (!skin || !skin.adUnlocks || this.owns(id)) return { unlocked: false, count: 0, needed: 0 };
      const next = Math.min(skin.adUnlocks, this.skinAdCount(id) + 1);
      this.data.skinAdProgress[id] = next;
      if (next >= skin.adUnlocks) {
        this.data.owned.push(id);
        this.data.skin = id;
        this.save();
        return { unlocked: true, count: next, needed: skin.adUnlocks, skin };
      }
      this.save();
      return { unlocked: false, count: next, needed: skin.adUnlocks, skin };
    }

    syncDaily() {
      const today = todayKey();
      if (!this.data.dailyMission || this.data.dailyMission.date !== today) {
        this.data.dailyMission = { date: today, seconds: 0, claimed: false };
        this.save();
      }
    }

    dailyStatus() {
      const today = todayKey();
      const yday = yesterdayKey();
      const last = this.data.daily.lastClaim;
      const claimedToday = last === today;
      const streak = this.data.daily.streak || 0;
      const activeStreak = (last === today || last === yday) ? streak : 0;
      const nextDay = claimedToday ? Math.max(1, streak) : activeStreak + 1;
      const rewardIndex = Math.min(DAILY_REWARDS.length - 1, Math.max(0, nextDay - 1));
      return {
        canClaim: !claimedToday,
        claimedToday,
        streak: activeStreak,
        day: nextDay,
        reward: DAILY_REWARDS[rewardIndex]
      };
    }

    claimDaily() {
      const status = this.dailyStatus();
      if (!status.canClaim) return null;
      this.data.daily.lastClaim = todayKey();
      this.data.daily.streak = status.day;
      this.addCoins(status.reward);
      this.save();
      return { day: status.day, reward: status.reward };
    }

    dailyTaskStatus() {
      this.syncDaily();
      const m = this.data.dailyMission;
      const seconds = Math.min(DAILY_TASK_SECONDS, m.seconds || 0);
      const ready = !m.claimed && seconds >= DAILY_TASK_SECONDS;
      return {
        seconds,
        target: DAILY_TASK_SECONDS,
        remaining: Math.max(0, DAILY_TASK_SECONDS - seconds),
        reward: DAILY_TASK_REWARD,
        ready,
        claimed: Boolean(m.claimed)
      };
    }

    addDailyPlaytime(dt) {
      this.syncDaily();
      const m = this.data.dailyMission;
      if (m.claimed || m.seconds >= DAILY_TASK_SECONDS) return false;
      m.seconds = Math.min(DAILY_TASK_SECONDS, m.seconds + dt);
      return m.seconds >= DAILY_TASK_SECONDS;
    }

    claimDailyTask() {
      const status = this.dailyTaskStatus();
      if (!status.ready) return 0;
      this.data.dailyMission.claimed = true;
      this.addCoins(status.reward);
      this.save();
      return status.reward;
    }

    dailyTrialCleared() {
      const today = todayKey();
      return Boolean(this.data.dailyTrial && this.data.dailyTrial.date === today && this.data.dailyTrial.cleared);
    }

    markDailyTrialCleared(reward) {
      if (this.dailyTrialCleared()) return false;
      this.data.dailyTrial = { date: todayKey(), cleared: true };
      this.addCoins(reward);
      this.save();
      return true;
    }
  }

  class MissionManager {
    constructor(save, onComplete) {
      this.save = save;
      this.onComplete = onComplete;
      this.fill();
    }

    get list() { return this.save.data.missions; }

    tier() { return Math.min(2, Math.floor(this.save.data.missionsDone / 4)); }

    fill() {
      const list = this.list;
      let changed = false;
      while (list.length < 3) {
        const used = new Set(list.map((m) => m.type));
        const pool = Object.keys(MISSION_TYPES).filter((type) => !used.has(type));
        const type = pool[Math.floor(Math.random() * pool.length)];
        list.push({ type, tier: this.tier(), progress: 0 });
        changed = true;
      }
      if (changed) this.save.save();
    }

    info(mission) {
      const def = MISSION_TYPES[mission.type];
      const target = def.targets[mission.tier];
      return {
        label: def.label(target), target, reward: def.rewards[mission.tier],
        progress: Math.min(target, Math.floor(mission.progress))
      };
    }

    report(type, value) {
      for (const mission of this.list.slice()) {
        if (mission.type !== type) continue;
        const def = MISSION_TYPES[type];
        mission.progress = def.mode === "sum" ? mission.progress + value : Math.max(mission.progress, value);
        const target = def.targets[mission.tier];
        if (mission.progress >= target) {
          const reward = def.rewards[mission.tier];
          const index = this.list.indexOf(mission);
          if (index >= 0) this.list.splice(index, 1);
          this.save.data.missionsDone += 1;
          this.save.addCoins(reward);
          this.fill();
          this.save.save();
          this.onComplete(def.label(target), reward);
        }
      }
    }
  }

  class ShopManager {
    constructor(save, missions, audio, onChange, onSkinAdUnlock, onDailyClaim) {
      this.save = save;
      this.missions = missions;
      this.audio = audio;
      this.onChange = onChange;
      this.onSkinAdUnlock = onSkinAdUnlock;
      this.onDailyClaim = onDailyClaim;
      this.adBusy = false;
      this.tab = "upgrades";
      this.list = document.getElementById("shop-list");
      this.balance = document.getElementById("shop-coins");
      this.tabs = {
        upgrades: document.getElementById("tab-upgrades"),
        skins: document.getElementById("tab-skins"),
        goals: document.getElementById("tab-goals"),
        stats: document.getElementById("tab-stats")
      };
      Object.keys(this.tabs).forEach((key) => {
        this.tabs[key].addEventListener("click", () => {
          this.audio.unlock();
          this.audio.button();
          this.tab = key;
          this.render();
        });
      });
    }

    el(tag, className, text) {
      const node = document.createElement(tag);
      if (className) node.className = className;
      if (text !== undefined) node.textContent = text;
      return node;
    }

    gem() {
      const gem = this.el("i", "coin-gem");
      gem.setAttribute("aria-hidden", "true");
      return gem;
    }

    render() {
      const coins = this.save.data.coins;
      this.balance.textContent = String(coins);
      Object.keys(this.tabs).forEach((key) => {
        const active = key === this.tab;
        this.tabs[key].classList.toggle("is-active", active);
        this.tabs[key].setAttribute("aria-selected", String(active));
      });
      this.list.textContent = "";
      if (this.tab === "upgrades") this.renderUpgrades();
      else if (this.tab === "skins") this.renderSkins();
      else if (this.tab === "goals") this.renderGoals();
      else this.renderStats();
    }

    renderUpgrades() {
      for (const u of UPGRADES) {
        const level = this.save.level(u.id);
        const cost = this.save.cost(u.id);
        const row = this.el("div", "shop-row");
        const info = this.el("div", "shop-info");
        info.appendChild(this.el("strong", "", u.name));
        const text = level >= u.max ? u.desc(level) + "  (MAX)"
          : (level > 0 ? u.desc(level) + "  →  " + u.desc(level + 1) : u.desc(level + 1));
        info.appendChild(this.el("span", "shop-desc", text));
        const pips = this.el("div", "pips");
        for (let i = 0; i < u.max; i++) pips.appendChild(this.el("span", "pip" + (i < level ? " on" : "")));
        info.appendChild(pips);
        row.appendChild(info);

        const button = this.el("button", "buy-button");
        button.type = "button";
        if (cost === null) {
          button.textContent = "MAX";
          button.disabled = true;
          button.classList.add("is-done");
        } else {
          button.appendChild(this.gem());
          button.appendChild(document.createTextNode(String(cost)));
          button.disabled = this.save.data.coins < cost;
          button.addEventListener("click", () => {
            this.audio.unlock();
            if (this.save.buyUpgrade(u.id)) {
              this.audio.milestone();
              this.render();
              this.onChange();
            }
          });
        }
        row.appendChild(button);
        this.list.appendChild(row);
      }
    }

    renderSkins() {
      for (const skin of SKINS) {
        const owned = this.save.owns(skin.id);
        const equipped = this.save.data.skin === skin.id;
        const row = this.el("div", "shop-row" + (equipped ? " is-equipped" : ""));
        const swatch = this.el("div", "swatch");
        swatch.style.background = skin.rainbow
          ? "conic-gradient(#ff5f8d, #ffd45f, #7dff72, #62f3ff, #8a7dff, #ff5f8d)"
          : "radial-gradient(circle at 35% 30%, " + skin.core + ", " + skin.mid + " 35%, " + skin.edge + " 75%)";
        swatch.style.boxShadow = "0 0 14px " + (skin.rainbow ? "#b6a5ff" : skin.glow);
        row.appendChild(swatch);
        const info = this.el("div", "shop-info");
        info.appendChild(this.el("strong", "", skin.name));
        info.appendChild(this.el("span", "shop-desc", owned ? "Unlocked" : "Cosmetic orb"));
        row.appendChild(info);

        const button = this.el("button", "buy-button");
        button.type = "button";
        if (equipped) {
          button.textContent = "EQUIPPED";
          button.disabled = true;
          button.classList.add("is-done");
        } else if (owned) {
          button.textContent = "EQUIP";
          button.classList.add("is-equip");
          button.addEventListener("click", () => {
            this.audio.unlock();
            this.audio.button();
            this.save.equipSkin(skin.id);
            this.render();
          });
        } else {
          button.appendChild(this.gem());
          button.appendChild(document.createTextNode(String(skin.price)));
          button.disabled = this.save.data.coins < skin.price || this.adBusy;
          button.addEventListener("click", () => {
            this.audio.unlock();
            if (this.save.buySkin(skin.id)) {
              this.audio.milestone();
              this.render();
              this.onChange();
            }
          });
        }
        if (AD_REWARDS_ENABLED && !owned && skin.adUnlocks > 0) {
          const actions = this.el("div", "skin-actions");
          actions.appendChild(button);
          const watched = this.save.skinAdCount(skin.id);
          const adBtn = this.el("button", "ad-unlock-button");
          adBtn.type = "button";
          adBtn.textContent = "AD " + watched + "/" + skin.adUnlocks;
          adBtn.disabled = this.adBusy;
          adBtn.addEventListener("click", () => {
            if (this.adBusy || !this.onSkinAdUnlock) return;
            this.audio.unlock();
            this.onSkinAdUnlock(skin);
          });
          actions.appendChild(adBtn);
          row.appendChild(actions);
        } else {
          row.appendChild(button);
        }
        this.list.appendChild(row);
      }
    }

    renderGoals() {
      // 1) Daily login streak card
      const daily = this.save.dailyStatus();
      const dRow = this.el("div", "shop-row is-daily");
      const dBody = this.el("div", "shop-info");
      dBody.appendChild(this.el("strong", "", "DAILY STREAK  /  DAY " + daily.day));
      dBody.appendChild(this.el("span", "shop-desc", daily.claimedToday
        ? "Come back tomorrow to keep your streak"
        : "Claim today's bonus coin drop"));
      const dots = this.el("div", "streak-dots");
      for (let i = 0; i < 7; i++) {
        const filled = daily.claimedToday ? i < Math.min(7, daily.day) : i < Math.min(7, daily.streak);
        dots.appendChild(this.el("span", "streak-dot" + (filled ? " on" : "")));
      }
      dBody.appendChild(dots);
      dRow.appendChild(dBody);
      const dBtn = this.el("button", "buy-button" + (daily.canClaim ? " is-claim" : " is-done"));
      dBtn.type = "button";
      if (daily.canClaim) {
        dBtn.textContent = "+" + daily.reward;
        dBtn.addEventListener("click", () => {
          this.audio.unlock();
          const res = this.save.claimDaily();
          if (res) {
            this.audio.milestone();
            if (this.onDailyClaim) this.onDailyClaim("DAY " + res.day + " REWARD  /  +" + res.reward + " COINS");
            this.render();
            this.onChange();
          }
        });
      } else {
        dBtn.textContent = "CLAIMED";
        dBtn.disabled = true;
      }
      dRow.appendChild(dBtn);
      this.list.appendChild(dRow);

      // 2) Daily playtime mission (4:30 for +60 coins)
      const task = this.save.dailyTaskStatus();
      const tRow = this.el("div", "shop-row is-daily-task");
      const tBody = this.el("div", "shop-info");
      tBody.appendChild(this.el("strong", "", "DAILY TASK  /  PLAY " + formatClock(task.target)));
      tBody.appendChild(this.el("span", "shop-desc", formatClock(task.seconds) + " / " + formatClock(task.target) + " played today"));
      const tBar = this.el("div", "goal-bar");
      const tFill = this.el("i");
      tFill.style.width = Math.min(100, Math.round(task.seconds / task.target * 100)) + "%";
      tBar.appendChild(tFill);
      tBody.appendChild(tBar);
      tRow.appendChild(tBody);
      const tBtn = this.el("button", "buy-button" + (task.ready ? " is-claim" : (task.claimed ? " is-done" : "")));
      tBtn.type = "button";
      if (task.claimed) {
        tBtn.textContent = "CLAIMED";
        tBtn.disabled = true;
      } else if (task.ready) {
        tBtn.textContent = "+" + task.reward;
        tBtn.addEventListener("click", () => {
          this.audio.unlock();
          const coins = this.save.claimDailyTask();
          if (coins > 0) {
            this.audio.milestone();
            if (this.onDailyClaim) this.onDailyClaim("DAILY TASK COMPLETE  /  +" + coins + " COINS");
            this.render();
            this.onChange();
          }
        });
      } else {
        tBtn.appendChild(this.gem());
        tBtn.appendChild(document.createTextNode("+" + task.reward));
        tBtn.disabled = true;
      }
      tRow.appendChild(tBtn);
      this.list.appendChild(tRow);

      for (const mission of this.missions.list) {
        const info = this.missions.info(mission);
        const row = this.el("div", "shop-row");
        const body = this.el("div", "shop-info");
        body.appendChild(this.el("strong", "", info.label.toUpperCase()));
        body.appendChild(this.el("span", "shop-desc", info.progress + " / " + info.target));
        const bar = this.el("div", "goal-bar");
        const fill = this.el("i");
        fill.style.width = Math.round(info.progress / info.target * 100) + "%";
        bar.appendChild(fill);
        body.appendChild(bar);
        row.appendChild(body);
        const reward = this.el("div", "goal-reward");
        reward.appendChild(this.gem());
        reward.appendChild(document.createTextNode("+" + info.reward));
        row.appendChild(reward);
        this.list.appendChild(row);
      }
    }

    renderStats() {
      const s = this.save.data.stats;
      const grid = this.el("div", "stats-grid");
      const tiles = [
        ["TOTAL RUNS", String(s.runs)],
        ["BEST WAVE", String(s.bestWave)],
        ["TOTAL PARRIES", String(s.totalParries)],
        ["TOTAL GRAZES", String(s.totalGrazes)],
        ["BOSSES CLEARED", String(s.bossesCleared)],
        ["RUSH 60 BEST", formatScore(s.bestRush)]
      ];
      for (const [label, value] of tiles) {
        const tile = this.el("div", "stat-tile");
        tile.appendChild(this.el("span", "", label));
        tile.appendChild(this.el("strong", "", value));
        grid.appendChild(tile);
      }
      this.list.appendChild(grid);

      for (const m of MEDALS) {
        const unlocked = m.check(s);
        const row = this.el("div", "medal-row" + (unlocked ? " is-unlocked" : ""));
        const info = this.el("div", "shop-info");
        info.appendChild(this.el("strong", "", m.name));
        info.appendChild(this.el("span", "shop-desc", m.desc));
        row.appendChild(info);
        row.appendChild(this.el("span", "medal-status", unlocked ? "★ UNLOCKED" : "LOCKED"));
        this.list.appendChild(row);
      }
    }
  }

  // Portal integration seam: add the official SDK v3 script in index.html when enabling it.
  // This adapter initializes that optional SDK when present, then uses documented Game methods.
  class CrazyGamesSDKAdapter {
    constructor(onMuteChange) {
      this.onMuteChange = onMuteChange;
      this.sdkRoot = null;
      this.sdkReady = false;
      this.sdkInitPending = false;
      this.gameModule = null;
      this.gameplayIsActive = false;
      this.lifecycleStarted = false;
      this.lifecycleAttempted = false;
      this.platformMuted = false;
      this.settingsListener = (settings) => {
        this.setPlatformMute(Boolean(settings && settings.muteAudio));
      };
    }

    resolveSDK() {
      try {
        return window.CrazyGames && window.CrazyGames.SDK ? window.CrazyGames.SDK : null;
      } catch (_) {
        return null;
      }
    }

    resolveGameModule() {
      try {
        const sdk = this.resolveSDK();
        return sdk && sdk.game ? sdk.game : null;
      } catch (_) {
        return null;
      }
    }

    tick() {
      const sdk = this.resolveSDK();
      if (sdk !== this.sdkRoot) {
        if (this.gameModule && typeof this.gameModule.removeSettingsChangeListener === "function") {
          try { this.gameModule.removeSettingsChangeListener(this.settingsListener); } catch (_) {}
        }
        this.sdkRoot = sdk;
        this.sdkReady = false;
        this.sdkInitPending = false;
        this.gameModule = null;
        this.lifecycleStarted = false;
        this.lifecycleAttempted = false;
        if (sdk) this.initializeSDK(sdk);
      }
      if (!sdk || !this.sdkReady) return;

      const game = this.resolveGameModule();
      if (game && game !== this.gameModule) {
        if (this.gameModule && typeof this.gameModule.removeSettingsChangeListener === "function") {
          try { this.gameModule.removeSettingsChangeListener(this.settingsListener); } catch (_) {}
        }
        this.gameModule = game;
        this.lifecycleStarted = false;
        this.lifecycleAttempted = false;
        if (typeof game.addSettingsChangeListener === "function") {
          try {
            game.addSettingsChangeListener(this.settingsListener);
          } catch (_) {
            // The game remains playable if the SDK is partially initialized.
          }
        }
      }
      this.syncLifecycle();
      const settings = game && game.settings;
      if (settings && typeof settings.muteAudio === "boolean") {
        this.setPlatformMute(settings.muteAudio);
      }
    }

    initializeSDK(sdk) {
      if (typeof sdk.init !== "function") {
        this.sdkReady = true;
        return;
      }
      if (this.sdkInitPending) return;
      this.sdkInitPending = true;
      try {
        Promise.resolve(sdk.init()).then(() => {
          if (this.sdkRoot !== sdk) return;
          this.sdkReady = true;
          this.sdkInitPending = false;
          this.tick();
        }).catch(() => {
          if (this.sdkRoot !== sdk) return;
          this.sdkInitPending = false;
          // The game is still playable; future gameplay transitions can retry.
        });
      } catch (_) {
        this.sdkInitPending = false;
      }
    }

    setPlatformMute(muted) {
      if (this.platformMuted === muted) return;
      this.platformMuted = muted;
      this.onMuteChange(this.platformMuted);
    }

    call(method) {
      if (!this.sdkRoot || !this.sdkReady) return false;
      const environment = this.sdkRoot.environment;
      if (environment === "disabled" || environment === "uninitialized") return false;
      const game = this.resolveGameModule();
      if (!game || typeof game[method] !== "function") return false;
      try {
        game[method]();
        return true;
      } catch (_) {
        return false;
      }
    }

    gameplayStart() {
      if (this.gameplayIsActive) return;
      this.tick();
      if (this.sdkRoot && !this.sdkReady && !this.sdkInitPending) this.initializeSDK(this.sdkRoot);
      this.gameplayIsActive = true;
      this.syncLifecycle();
    }

    gameplayStop() {
      if (!this.gameplayIsActive) return;
      this.gameplayIsActive = false;
      if (this.lifecycleStarted) this.call("gameplayStop");
      this.lifecycleStarted = false;
      this.lifecycleAttempted = false;
    }

    happytime() {
      this.call("happytime");
    }

    requestMidgameAd(callbacks) {
      if (!AD_REWARDS_ENABLED) return false;
      if (!this.sdkRoot || !this.sdkReady || this.sdkRoot.environment === "disabled" ||
          this.sdkRoot.environment === "uninitialized") return false;
      const adModule = this.sdkRoot.ad;
      if (!adModule || typeof adModule.requestAd !== "function") return false;
      try {
        adModule.requestAd("midgame", callbacks);
        return true;
      } catch (_) {
        return false;
      }
    }

    requestRewardedAd(callbacks) {
      if (!AD_REWARDS_ENABLED) return false;
      if (!this.sdkRoot || !this.sdkReady || this.sdkRoot.environment === "disabled" ||
          this.sdkRoot.environment === "uninitialized") return false;
      const adModule = this.sdkRoot.ad;
      if (!adModule || typeof adModule.requestAd !== "function") return false;
      try {
        adModule.requestAd("rewarded", callbacks);
        return true;
      } catch (_) {
        return false;
      }
    }

    syncLifecycle() {
      if (!this.gameplayIsActive || this.lifecycleStarted || this.lifecycleAttempted) return;
      if (!this.sdkRoot || !this.sdkReady || this.sdkRoot.environment === "disabled" ||
          this.sdkRoot.environment === "uninitialized") return;
      const game = this.resolveGameModule();
      if (!game || typeof game.gameplayStart !== "function") return;
      this.lifecycleAttempted = true;
      if (this.call("gameplayStart")) this.lifecycleStarted = true;
    }
  }

  class AudioManager {
    constructor() {
      this.context = null;
      this.master = null;
      this.compressor = null;
      this.droneGain = null;
      this.musicGain = null;
      this.userMuted = safeStorage.get(MUTE_KEY, "false") === "true";
      this.platformMuted = false;
      this.adMuted = false;
      this.musicEnabled = true;
      this.sfxEnabled = true;
      this.musicState = "menu";
      this.musicWave = 1;
      this.musicBoss = false;
      this.seqTimer = 0;
      this.seqStep = 0;
      this.lastProxTime = 0;
      this.scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];
      // Am - F - C - G synthwave chord progression
      this.chords = [
        { bass: 110.0, arp: [220.0, 261.63, 329.63, 440.0] },
        { bass: 87.31, arp: [174.61, 220.0, 261.63, 349.23] },
        { bass: 130.81, arp: [261.63, 329.63, 392.0, 523.25] },
        { bass: 98.0, arp: [196.0, 246.94, 293.66, 392.0] }
      ];
    }

    get isMuted() {
      return this.userMuted || this.platformMuted || this.adMuted;
    }

    unlock() {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      try {
        if (!this.context) {
          this.context = new AudioContextClass();
          this.compressor = this.context.createDynamicsCompressor();
          this.compressor.threshold.value = -16;
          this.compressor.knee.value = 18;
          this.compressor.ratio.value = 6;
          this.compressor.attack.value = 0.004;
          this.compressor.release.value = 0.14;

          this.master = this.context.createGain();
          this.master.gain.value = 0;
          this.master.connect(this.compressor);
          this.compressor.connect(this.context.destination);

          this.musicGain = this.context.createGain();
          this.musicGain.gain.value = 0.55;
          this.musicGain.connect(this.master);

          this.createAmbientBed();
          this.startSequencer();
          this.syncGain(true);
        }
        if (this.context.state !== "running") {
          const resumeResult = this.context.resume();
          if (resumeResult && typeof resumeResult.catch === "function") resumeResult.catch(() => {});
        }
      } catch (_) {
        // Audio is an enhancement; controls and gameplay do not depend on it.
      }
    }

    createAmbientBed() {
      if (!this.context || this.droneGain) return;
      const filter = this.context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 340;
      filter.Q.value = 1.4;

      const low = this.context.createOscillator();
      const fifth = this.context.createOscillator();
      const lfo = this.context.createOscillator();
      const lfoGain = this.context.createGain();
      this.droneGain = this.context.createGain();

      low.type = "triangle";
      low.frequency.value = 55;
      fifth.type = "sine";
      fifth.frequency.value = 82.41;
      fifth.detune.value = 4;

      lfo.type = "sine";
      lfo.frequency.value = 0.12;
      lfoGain.gain.value = 140;
      this.droneGain.gain.value = 0.022;

      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      low.connect(filter);
      fifth.connect(filter);
      filter.connect(this.droneGain);
      this.droneGain.connect(this.musicGain || this.master);

      low.start();
      fifth.start();
      lfo.start();
    }

    startSequencer() {
      if (this.seqTimer) return;
      const tick = () => {
        const playing = this.musicState === "playing";
        const stepMs = this.musicBoss ? 120 : (playing ? Math.max(125, 142 - Math.min(this.musicWave, 10) * 1.6) : 260);
        if (!document.hidden && this.musicEnabled && !this.isMuted && this.context && this.context.state === "running") {
          this.playSeqStep(playing);
        }
        this.seqTimer = window.setTimeout(tick, stepMs);
      };
      this.seqTimer = window.setTimeout(tick, 180);
    }

    playSeqStep(playing) {
      const step = this.seqStep++;
      const bar = Math.floor(step / 16) % this.chords.length;
      const beat = step % 16;
      const chord = this.chords[bar];
      const now = this.context.currentTime;
      const dest = this.musicGain || this.master;

      // Soft warm bass pulse
      if (playing && (beat % 2 === 0 || (this.musicBoss && beat % 2 === 1))) {
        const osc = this.context.createOscillator();
        const filt = this.context.createBiquadFilter();
        const env = this.context.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(chord.bass * (beat % 4 === 2 ? 1.0 : 1.0), now);
        filt.type = "lowpass";
        filt.frequency.setValueAtTime(this.musicBoss ? 520 : 340, now);
        filt.frequency.exponentialRampToValueAtTime(110, now + 0.14);
        env.gain.setValueAtTime(0.0001, now);
        env.gain.exponentialRampToValueAtTime(this.musicBoss ? 0.048 : 0.036, now + 0.01);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
        osc.connect(filt);
        filt.connect(env);
        env.connect(dest);
        osc.start(now);
        osc.stop(now + 0.17);
      }

      // Soft kick thump on quarter beats while playing
      if (playing && beat % 4 === 0) {
        const k = this.context.createOscillator();
        const kEnv = this.context.createGain();
        k.type = "sine";
        k.frequency.setValueAtTime(this.musicBoss ? 125 : 108, now);
        k.frequency.exponentialRampToValueAtTime(38, now + 0.11);
        kEnv.gain.setValueAtTime(0.0001, now);
        kEnv.gain.exponentialRampToValueAtTime(this.musicBoss ? 0.11 : 0.075, now + 0.006);
        kEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
        k.connect(kEnv);
        kEnv.connect(dest);
        k.start(now);
        k.stop(now + 0.15);
      }

      // Crisp soft hi-hat pulse starting Wave 3+ or Boss
      if (playing && (this.musicWave >= 3 || this.musicBoss) && beat % 2 === 1) {
        this.noiseBurst(0.032, this.musicBoss ? 0.018 : 0.011, 6800, dest);
      }

      // Glassy arpeggio melody notes
      if ((playing && beat % 2 === 0) || (!playing && beat % 4 === 0)) {
        const arpNote = chord.arp[(beat / (playing ? 2 : 4)) % chord.arp.length] * (playing && beat >= 8 ? 2 : 1);
        const osc = this.context.createOscillator();
        const env = this.context.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(arpNote, now);
        const peak = playing ? (this.musicBoss ? 0.022 : 0.018) : 0.014;
        const dur = playing ? 0.24 : 0.55;
        env.gain.setValueAtTime(0.0001, now);
        env.gain.exponentialRampToValueAtTime(peak, now + 0.012);
        env.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(env);
        env.connect(dest);
        osc.start(now);
        osc.stop(now + dur + 0.03);
      }
    }

    noiseBurst(duration, volume, filterFreq, dest) {
      if (!this.context || this.context.state !== "running") return;
      try {
        const length = Math.max(1, Math.floor(this.context.sampleRate * duration));
        const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
        const src = this.context.createBufferSource();
        src.buffer = buffer;
        const filt = this.context.createBiquadFilter();
        filt.type = "highpass";
        filt.frequency.value = filterFreq || 4200;
        const env = this.context.createGain();
        const now = this.context.currentTime;
        env.gain.setValueAtTime(Math.max(0.0002, volume), now);
        env.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        src.connect(filt);
        filt.connect(env);
        env.connect(dest || this.master);
        src.start(now);
        src.stop(now + duration + 0.01);
      } catch (_) {}
    }

    setMusicState(state, wave, isBoss) {
      this.musicState = state;
      this.musicWave = wave || 1;
      this.musicBoss = Boolean(isBoss);
    }

    syncGain(smooth) {
      if (!this.master || !this.context) return;
      const now = this.context.currentTime;
      const target = this.isMuted ? 0 : 0.72;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(this.master.gain.value, now);
      if (smooth) this.master.gain.linearRampToValueAtTime(target, now + 0.12);
      else this.master.gain.setTargetAtTime(target, now, 0.045);
      if (this.droneGain) {
        this.droneGain.gain.setTargetAtTime(this.musicEnabled ? 0.022 : 0.0001, now, 0.06);
      }
      if (this.musicGain) {
        this.musicGain.gain.setTargetAtTime(this.musicEnabled ? 0.55 : 0.0001, now, 0.08);
      }
    }

    setPlatformMuted(muted) {
      this.platformMuted = Boolean(muted);
      this.syncGain(true);
    }

    setAdMuted(muted) {
      this.adMuted = Boolean(muted);
      this.syncGain(true);
    }

    toggle() {
      this.userMuted = !this.userMuted;
      safeStorage.set(MUTE_KEY, this.userMuted);
      this.syncGain(true);
      if (!this.userMuted) this.unlock();
      return this.isMuted;
    }

    tone(frequency, duration, wave, volume, endFrequency) {
      if (!this.sfxEnabled || this.isMuted || !this.context || this.context.state !== "running") return;
      try {
        const now = this.context.currentTime;
        const oscillator = this.context.createOscillator();
        const envelope = this.context.createGain();
        oscillator.type = wave || "sine";
        oscillator.frequency.setValueAtTime(Math.max(25, frequency), now);
        if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(Math.max(25, endFrequency), now + duration);
        envelope.gain.setValueAtTime(0.0001, now);
        envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), now + 0.01);
        envelope.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        oscillator.connect(envelope);
        envelope.connect(this.master);
        oscillator.start(now);
        oscillator.stop(now + duration + 0.025);
        oscillator.onended = () => {
          oscillator.disconnect();
          envelope.disconnect();
        };
      } catch (_) {}
    }

    button() {
      this.tone(580, 0.065, "triangle", 0.04, 760);
    }

    // 3-layer satisfying pentatonic "glass bubble" energy pickup
    collect(combo, isBonus) {
      const idx = Math.min(this.scale.length - 1, Math.max(0, (combo - 1) % this.scale.length));
      const root = this.scale[idx];
      // Layer 1: snappy low sub-pop
      this.tone(195, 0.055, "sine", 0.07, 74);
      // Layer 2: warm glassy harmonic pluck
      this.tone(root, 0.22, "triangle", 0.088, root * 1.01);
      // Layer 3: quiet octave-up sparkle shimmer
      this.tone(root * 2, 0.28, "sine", 0.032, root * 2.02);
      if (isBonus) {
        // Crystal arpeggio cascade for Prism Bonus shards
        window.setTimeout(() => this.tone(root * 1.25, 0.22, "sine", 0.06), 45);
        window.setTimeout(() => this.tone(root * 1.5, 0.26, "triangle", 0.065), 95);
        window.setTimeout(() => this.tone(root * 2, 0.34, "sine", 0.055), 145);
      }
    }

    // Subtle rising shimmer when approaching an energy shard
    proximity(closeness) {
      if (!this.sfxEnabled || this.isMuted || !this.context || this.context.state !== "running") return;
      const nowMs = performance.now();
      if (nowMs - this.lastProxTime < 190) return;
      this.lastProxTime = nowMs;
      const pitch = 780 + clamp(closeness, 0, 1) * 520;
      this.tone(pitch, 0.07, "sine", 0.014 + closeness * 0.014, pitch * 1.18);
    }

    combo() {
      this.tone(659.25, 0.24, "triangle", 0.075);
      window.setTimeout(() => this.tone(987.77, 0.26, "sine", 0.06), 65);
      window.setTimeout(() => this.tone(1318.51, 0.32, "sine", 0.05), 130);
    }

    phase() {
      if (!this.sfxEnabled || this.isMuted || !this.context || this.context.state !== "running") return;
      try {
        const now = this.context.currentTime;
        const osc = this.context.createOscillator();
        const filt = this.context.createBiquadFilter();
        const env = this.context.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(840, now + 0.28);
        filt.type = "bandpass";
        filt.frequency.setValueAtTime(420, now);
        filt.frequency.exponentialRampToValueAtTime(2400, now + 0.28);
        filt.Q.value = 2.1;
        env.gain.setValueAtTime(0.0001, now);
        env.gain.exponentialRampToValueAtTime(0.095, now + 0.025);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
        osc.connect(filt);
        filt.connect(env);
        env.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.36);
        this.noiseBurst(0.22, 0.02, 1800, this.master);
      } catch (_) {}
    }

    collision() {
      this.tone(150, 0.48, "triangle", 0.14, 34);
      this.tone(92, 0.52, "sine", 0.12, 28);
      if (this.sfxEnabled && !this.isMuted) this.noiseBurst(0.18, 0.045, 700, this.master);
    }

    milestone() {
      // Coin-cascade double chime
      this.tone(880, 0.18, "triangle", 0.055, 920);
      window.setTimeout(() => this.tone(1174.66, 0.26, "sine", 0.06, 1220), 65);
    }

    graze() {
      this.tone(1180, 0.075, "sine", 0.036, 1520);
      if (this.sfxEnabled && !this.isMuted) this.noiseBurst(0.045, 0.012, 5200, this.master);
    }

    boss() {
      this.tone(73.42, 0.72, "sawtooth", 0.06, 55);
      this.tone(110, 0.68, "triangle", 0.05, 82.41);
      window.setTimeout(() => this.tone(146.83, 0.55, "triangle", 0.048, 110), 140);
    }

    bossClear() {
      // Triumphant rising major-7th chord swell
      const notes = [261.63, 329.63, 392.0, 493.88, 523.25];
      notes.forEach((f, i) => {
        window.setTimeout(() => this.tone(f, 0.46, i % 2 === 0 ? "triangle" : "sine", 0.06), i * 55);
      });
    }

    parry() {
      this.tone(145, 0.28, "sine", 0.14, 38);
      this.tone(523.25, 0.24, "triangle", 0.08, 783.99);
      window.setTimeout(() => this.tone(1046.5, 0.34, "sine", 0.075, 1318.51), 40);
    }
  }

  class UIManager {
    constructor(audio) {
      this.audio = audio;
      this.nodes = {
        hud: document.getElementById("hud"),
        menu: document.getElementById("menu-screen"),
        pause: document.getElementById("pause-screen"),
        over: document.getElementById("gameover-screen"),
        score: document.getElementById("score-value"),
        wave: document.getElementById("wave-value"),
        charge: document.getElementById("charge-label"),
        chargeFill: document.getElementById("charge-fill"),
        phaseButton: document.getElementById("phase-button"),
        combo: document.getElementById("combo-value"),
        menuBest: document.getElementById("menu-best"),
        finalScore: document.getElementById("final-score"),
        overBest: document.getElementById("over-best"),
        recordBanner: document.getElementById("record-banner"),
        toast: document.getElementById("toast"),
        restartButton: document.getElementById("restart-button"),
        restartLabel: document.getElementById("restart-label"),
        overMenuButton: document.getElementById("over-menu-button"),
        soundButton: document.getElementById("sound-button"),
        soundGlyph: document.getElementById("sound-glyph"),
        shop: document.getElementById("shop-screen"),
        coinValue: document.getElementById("coin-value"),
        coinPill: document.querySelector(".coin-pill"),
        menuCoins: document.getElementById("menu-coins"),
        overCoins: document.getElementById("over-coins"),
        doubleButton: document.getElementById("double-button"),
        doubleLabel: document.getElementById("double-label"),
        reviveButton: document.getElementById("revive-button"),
        reviveLabel: document.getElementById("revive-label"),
        dailyRewardButton: document.getElementById("daily-reward-button"),
        dailyRewardLabel: document.getElementById("daily-reward-label"),
        dailyRewardAmount: document.getElementById("daily-reward-amount"),
        dailyTaskPill: document.getElementById("daily-task-pill"),
        dailyTaskLabel: document.getElementById("daily-task-label"),
        dailyTaskAmount: document.getElementById("daily-task-amount"),
        overNudge: document.getElementById("over-nudge"),
        perkScreen: document.getElementById("perk-screen"),
        perkList: document.getElementById("perk-list"),
        perkWaveLabel: document.getElementById("perk-wave-label"),
        perkRerollButton: document.getElementById("perk-reroll-button"),
        perkRerollLabel: document.getElementById("perk-reroll-label"),
        perkStrip: document.getElementById("perk-strip"),
        settingsScreen: document.getElementById("settings-screen"),
        quickBuyButton: document.getElementById("quick-buy-button"),
        quickBuyLabel: document.getElementById("quick-buy-label"),
        quickBuyCost: document.getElementById("quick-buy-cost"),
        overTitle: document.getElementById("over-title"),
        helpScreen: document.getElementById("help-screen"),
        menuSkinBar: document.getElementById("menu-skin-bar"),
        dailyTrialButton: document.getElementById("daily-trial-button"),
        dailyTrialLabel: document.getElementById("daily-trial-label"),
        dailyTrialReward: document.getElementById("daily-trial-reward"),
        rankCrest: document.getElementById("rank-crest"),
        overShopButton: document.getElementById("over-shop-button")
      };
      this.lastCoins = 0;
      this.doubleAvailable = false;
      this.toastTimer = 0;
      this.renderSound();
    }

    setScreen(state) {
      this.nodes.menu.classList.toggle("is-hidden", state !== "menu");
      this.nodes.pause.classList.toggle("is-hidden", state !== "paused");
      this.nodes.over.classList.toggle("is-hidden", state !== "gameover");
      this.nodes.shop.classList.toggle("is-hidden", state !== "shop");
      this.nodes.perkScreen.classList.toggle("is-hidden", state !== "perk");
      this.nodes.settingsScreen.classList.toggle("is-hidden", state !== "settings");
      this.nodes.helpScreen.classList.toggle("is-hidden", state !== "help");
      this.nodes.hud.classList.toggle("is-hidden", state === "menu" || state === "shop" || state === "perk" || state === "settings" || state === "help");
    }

    updateHUD(score, best, wave, charge, multiplier, coins, modeLabel) {
      const coinCount = Math.floor(coins || 0);
      if (coinCount !== this.lastCoins) {
        if (coinCount > this.lastCoins) {
          this.nodes.coinPill.classList.remove("pop");
          void this.nodes.coinPill.offsetWidth;
          this.nodes.coinPill.classList.add("pop");
        }
        this.lastCoins = coinCount;
        this.nodes.coinValue.textContent = String(coinCount);
      }
      this.nodes.score.textContent = formatScore(score);
      this.nodes.wave.textContent = modeLabel || ("WAVE " + String(wave).padStart(2, "0"));
      const percent = Math.floor(charge);
      this.nodes.charge.textContent = percent >= 100 ? "READY" : percent + "%";
      this.nodes.chargeFill.style.width = percent + "%";
      const phaseReady = percent >= 100;
      this.nodes.phaseButton.disabled = !phaseReady;
      this.nodes.phaseButton.classList.toggle("is-ready", phaseReady);
      this.nodes.phaseButton.setAttribute("aria-label", phaseReady ? "Phase shift. Ready." : "Phase shift. Charge required.");
      this.nodes.combo.textContent = "×" + multiplier;
      this.nodes.menuBest.textContent = formatScore(best);
    }

    updateMenuCoins(total) {
      this.nodes.menuCoins.textContent = String(total);
    }

    updateDailyMenu(daily, task) {
      if (this.nodes.dailyRewardButton) {
        this.nodes.dailyRewardLabel.textContent = daily.claimedToday
          ? "STREAK · " + daily.streak + "D"
          : "DAILY · DAY " + daily.day;
        this.nodes.dailyRewardAmount.textContent = daily.claimedToday ? "✓" : "+" + daily.reward;
        this.nodes.dailyRewardButton.classList.toggle("is-ready", daily.canClaim);
        this.nodes.dailyRewardButton.classList.toggle("is-claimed", daily.claimedToday);
        this.nodes.dailyRewardButton.disabled = daily.claimedToday;
      }
      if (this.nodes.dailyTaskPill) {
        if (task.claimed) {
          this.nodes.dailyTaskLabel.textContent = "TASK DONE";
          this.nodes.dailyTaskAmount.textContent = "✓";
          this.nodes.dailyTaskPill.classList.remove("is-ready");
          this.nodes.dailyTaskPill.classList.add("is-claimed");
        } else if (task.ready) {
          this.nodes.dailyTaskLabel.textContent = "CLAIM TASK";
          this.nodes.dailyTaskAmount.textContent = "+" + task.reward;
          this.nodes.dailyTaskPill.classList.add("is-ready");
          this.nodes.dailyTaskPill.classList.remove("is-claimed");
        } else {
          this.nodes.dailyTaskLabel.textContent = "PLAY " + formatClock(task.remaining);
          this.nodes.dailyTaskAmount.textContent = "+" + task.reward;
          this.nodes.dailyTaskPill.classList.remove("is-ready", "is-claimed");
        }
      }
    }

    updatePerkStrip(perksSet, grazeNovaCount) {
      if (!this.nodes.perkStrip) return;
      this.nodes.perkStrip.textContent = "";
      for (const id of perksSet) {
        const badge = document.createElement("span");
        badge.className = "perk-badge";
        const label = PERK_SHORT[id] || id.toUpperCase();
        badge.textContent = id === "graze_nova" ? label + " " + grazeNovaCount + "/5" : label;
        this.nodes.perkStrip.appendChild(badge);
      }
    }

    updateQuickBuy(quickBuy) {
      if (!this.nodes.quickBuyButton) return;
      if (quickBuy) {
        this.nodes.quickBuyLabel.textContent = "BUY " + quickBuy.name + " LV." + quickBuy.level;
        this.nodes.quickBuyCost.textContent = String(quickBuy.cost);
        this.nodes.quickBuyButton.disabled = false;
        this.nodes.quickBuyButton.classList.remove("is-hidden-btn");
      } else {
        this.nodes.quickBuyButton.classList.add("is-hidden-btn");
      }
    }

    showGameOver(score, best, isRecord, coins, canRevive, alreadyDoubled, nudge, quickBuy, customTitle) {
      this.nodes.overCoins.textContent = "+" + (alreadyDoubled ? coins * 2 : coins);
      this.reviveAvailable = AD_REWARDS_ENABLED && Boolean(canRevive);
      this.nodes.reviveButton.classList.toggle("is-hidden-btn", !this.reviveAvailable);
      this.nodes.reviveButton.disabled = !this.reviveAvailable;
      this.nodes.reviveLabel.textContent = "WATCH AD · REVIVE";

      // Coin boost ad shown ONLY at 10,000 score and up
      const showBoost = AD_REWARDS_ENABLED && ((score >= 10000 && coins > 0) || Boolean(alreadyDoubled));
      this.nodes.doubleButton.classList.toggle("is-hidden-btn", !showBoost);
      this.doubleAvailable = AD_REWARDS_ENABLED && score >= 10000 && coins > 0 && !alreadyDoubled;
      this.nodes.doubleButton.disabled = !this.doubleAvailable;
      this.nodes.doubleLabel.textContent = alreadyDoubled
        ? "COINS DOUBLED  +" + coins
        : "WATCH AD · +" + coins + " MORE COINS";

      this.nodes.finalScore.textContent = formatScore(score);
      this.nodes.overBest.textContent = formatScore(best);
      this.nodes.recordBanner.classList.toggle("new-record", isRecord);
      if (this.nodes.overTitle) {
        this.nodes.overTitle.innerHTML = customTitle || "THE DARK<br><em>GOES QUIET</em>";
      }
      this.nodes.recordBanner.innerHTML = '<span class="overline-line"></span>' + (isRecord ? "NEW PERSONAL BEST" : (customTitle ? "BLITZ COMPLETE" : "SIGNAL LOST"));
      this.updateQuickBuy(quickBuy);
      if (this.nodes.overNudge) {
        if (nudge && nudge.text) {
          this.nodes.overNudge.textContent = nudge.text;
          this.nodes.overNudge.classList.toggle("is-ready", Boolean(nudge.ready));
          this.nodes.overNudge.classList.remove("is-hidden-btn");
        } else {
          this.nodes.overNudge.classList.add("is-hidden-btn");
        }
      }
      this.setScreen("gameover");
    }

    updateBest(best, bestWave) {
      this.nodes.menuBest.textContent = formatScore(best);
      if (this.nodes.rankCrest) {
        const rank = computeRank(best, bestWave || 1);
        this.nodes.rankCrest.textContent = rank.label;
        this.nodes.rankCrest.classList.toggle("is-gold", rank.tier === "gold");
        this.nodes.rankCrest.classList.toggle("is-violet", rank.tier === "violet");
      }
    }

    updateDailyTrialButton(trial, cleared) {
      if (!this.nodes.dailyTrialButton) return;
      this.nodes.dailyTrialLabel.textContent = cleared
        ? "TRIAL CLEARED  /  " + trial.name
        : "DAILY TRIAL  /  " + trial.name;
      this.nodes.dailyTrialReward.textContent = cleared ? "✓" : "+" + trial.reward;
      this.nodes.dailyTrialButton.classList.toggle("is-cleared", cleared);
      this.nodes.dailyTrialButton.title = trial.desc;
    }

    renderMenuSkins(save, onSelect) {
      if (!this.nodes.menuSkinBar) return;
      this.nodes.menuSkinBar.textContent = "";
      for (const skin of SKINS) {
        if (!save.owns(skin.id)) continue;
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = "mini-swatch" + (save.data.skin === skin.id ? " is-active" : "");
        dot.title = skin.name;
        dot.setAttribute("aria-label", "Equip " + skin.name);
        dot.style.background = skin.rainbow
          ? "conic-gradient(#ff5f8d, #ffd45f, #7dff72, #62f3ff, #8a7dff, #ff5f8d)"
          : "radial-gradient(circle at 35% 30%, " + skin.core + ", " + skin.mid + " 35%, " + skin.edge + " 80%)";
        dot.addEventListener("click", () => onSelect(skin));
        this.nodes.menuSkinBar.appendChild(dot);
      }
    }

    setAdWaiting(waiting, label, keepRestartLabel) {
      this.nodes.restartButton.disabled = waiting;
      this.nodes.overMenuButton.disabled = waiting;
      this.nodes.overShopButton.disabled = waiting;
      this.nodes.reviveButton.disabled = waiting || !this.reviveAvailable;
      this.nodes.doubleButton.disabled = waiting || !this.doubleAvailable;
      this.nodes.restartButton.setAttribute("aria-busy", String(waiting));
      this.nodes.restartLabel.textContent = (waiting && !keepRestartLabel) ? (label || "CHECKING AD...") : "RUN IT BACK";
    }

    renderSound() {
      const muted = this.audio.isMuted;
      this.nodes.soundButton.setAttribute("aria-pressed", String(muted));
      this.nodes.soundButton.setAttribute("aria-label", muted ? "Turn sound on" : "Turn sound off");
      this.nodes.soundGlyph.textContent = muted ? "◖×" : "◖))";
    }

    renderPerks(wave, choices, canReroll, onPick) {
      this.nodes.perkWaveLabel.textContent = "WAVE " + String(wave).padStart(2, "0");
      this.nodes.perkList.textContent = "";
      for (const perk of choices) {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "perk-option";
        card.style.setProperty("--perk-accent", perk.accent);
        const tag = document.createElement("span");
        tag.className = "perk-tag";
        tag.textContent = perk.tag;
        const title = document.createElement("strong");
        title.textContent = perk.name;
        const desc = document.createElement("span");
        desc.className = "perk-desc";
        desc.textContent = perk.desc;
        card.appendChild(tag);
        card.appendChild(title);
        card.appendChild(desc);
        card.addEventListener("click", () => onPick(perk));
        this.nodes.perkList.appendChild(card);
      }
      const showReroll = AD_REWARDS_ENABLED && canReroll;
      this.nodes.perkRerollButton.classList.toggle("is-hidden-btn", !showReroll);
      this.nodes.perkRerollButton.disabled = !showReroll;
      this.nodes.perkRerollLabel.textContent = "WATCH AD · REROLL PERKS";
    }

    flashToast(message, duration) {
      window.clearTimeout(this.toastTimer);
      this.nodes.toast.textContent = message;
      this.nodes.toast.classList.add("is-visible");
      this.toastTimer = window.setTimeout(() => this.nodes.toast.classList.remove("is-visible"), duration || 1900);
    }
  }

  class InputManager {
    constructor(canvas, engine) {
      this.canvas = canvas;
      this.engine = engine;
      this.keys = new Set();
      this.pointer = { x: 0, y: 0, active: false };
      this.pointerDown = false;
      this.bind();
    }

    bind() {
      this.canvas.addEventListener("pointermove", (event) => {
        const rect = this.canvas.getBoundingClientRect();
        this.pointer.x = event.clientX - rect.left;
        this.pointer.y = event.clientY - rect.top;
        this.pointer.active = true;
      }, { passive: true });

      this.canvas.addEventListener("pointerdown", (event) => {
        if (event.button !== undefined && event.button !== 0) return;
        this.pointerDown = true;
        const rect = this.canvas.getBoundingClientRect();
        this.pointer.x = event.clientX - rect.left;
        this.pointer.y = event.clientY - rect.top;
        this.pointer.active = true;
        if (this.engine.state === "menu" || this.engine.state === "gameover") {
          this.engine.startOrRestart();
        }
        if (this.canvas.setPointerCapture && event.pointerId !== undefined) {
          try { this.canvas.setPointerCapture(event.pointerId); } catch (_) {}
        }
      });

      this.canvas.addEventListener("pointerup", () => { this.pointerDown = false; });
      this.canvas.addEventListener("pointercancel", () => { this.pointerDown = false; });
      this.canvas.addEventListener("contextmenu", (event) => event.preventDefault());

      window.addEventListener("keydown", (event) => {
        const key = event.key.toLowerCase();
        if (["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "shift"].includes(key)) event.preventDefault();
        this.keys.add(key);
        if ((key === "p" || key === "escape") && !event.repeat) {
          if (this.engine.state === "playing") this.engine.pause();
          else if (this.engine.state === "paused") this.engine.resume();
        }
        if (key === "escape" && this.engine.state === "shop") this.engine.closeShop();
        if (key === "escape" && this.engine.state === "settings") this.engine.closeSettings();
        if (key === "escape" && this.engine.state === "help") this.engine.closeHelp();
        const fromButton = event.target && event.target.closest && event.target.closest("button");
        if ((key === " " || key === "shift") && !event.repeat) {
          if (this.engine.state === "menu" || this.engine.state === "gameover") {
            if (!(fromButton && key === " ")) this.engine.startOrRestart();
          }
          else if (this.engine.state === "playing") this.engine.activatePhase();
        }
        if ((key === "enter") && !fromButton && !event.repeat && (this.engine.state === "menu" || this.engine.state === "gameover")) this.engine.startOrRestart();
      });
      window.addEventListener("keyup", (event) => this.keys.delete(event.key.toLowerCase()));
      window.addEventListener("blur", () => this.keys.clear());
    }

    movementVector() {
      let x = 0;
      let y = 0;
      if (this.keys.has("a") || this.keys.has("arrowleft")) x -= 1;
      if (this.keys.has("d") || this.keys.has("arrowright")) x += 1;
      if (this.keys.has("w") || this.keys.has("arrowup")) y -= 1;
      if (this.keys.has("s") || this.keys.has("arrowdown")) y += 1;
      const length = Math.hypot(x, y);
      return length ? { x: x / length, y: y / length } : null;
    }

    resetPointer() {
      this.pointer.active = false;
      this.pointerDown = false;
    }
  }

  class Player {
    constructor() {
      this.x = 0;
      this.y = 0;
      this.radius = 13;
      this.speed = 430;
      this.charge = 0;
      this.phaseTime = 0;
      this.phaseMax = 0.78;
      this.phaseDuration = 0.78;
      this.chargeMult = 1;
      this.shields = 0;
      this.shieldTime = 0;
      this.trailColor = "#67eeff";
      this.trailClock = 0;
    }

    configure(options) {
      this.chargeMult = options.chargeMult;
      this.phaseDuration = options.phaseDuration;
      this.shields = options.shields;
    }

    reset(x, y, scale) {
      this.x = x;
      this.y = y;
      this.radius = 13 * scale;
      this.speed = 440 * scale;
      this.charge = 0;
      this.phaseTime = 0;
      this.shieldTime = 0;
      this.trailClock = 0;
    }

    update(dt, input, arena, particles, scale) {
      const move = input.movementVector();
      if (move) {
        this.x += move.x * this.speed * dt;
        this.y += move.y * this.speed * dt;
      } else if (input.pointer.active) {
        const offsetY = input.pointerDown && input.touchOffset ? -42 * scale : 0;
        const tx = clamp(input.pointer.x, arena.left + this.radius, arena.right - this.radius);
        const ty = clamp(input.pointer.y + offsetY, arena.top + this.radius, arena.bottom - this.radius);
        const smoothing = 1 - Math.exp(-12 * dt);
        this.x += (tx - this.x) * smoothing;
        this.y += (ty - this.y) * smoothing;
      }
      this.x = clamp(this.x, arena.left + this.radius, arena.right - this.radius);
      this.y = clamp(this.y, arena.top + this.radius, arena.bottom - this.radius);
      this.phaseTime = Math.max(0, this.phaseTime - dt);
      this.shieldTime = Math.max(0, this.shieldTime - dt);
      this.trailClock -= dt;
      if (this.trailClock <= 0) {
        this.trailClock = 0.035;
        particles.emit(this.x + random(-3, 3) * scale, this.y + random(-3, 3) * scale, {
          count: 1, color: this.phaseTime > 0 ? "#c1a5ff" : this.trailColor,
          speedMin: 10 * scale, speedMax: 42 * scale, lifeMin: 0.18, lifeMax: 0.42,
          sizeMin: 1.2 * scale, sizeMax: 2.8 * scale
        });
      }
    }

    addCharge(amount) {
      this.charge = clamp(this.charge + amount * this.chargeMult, 0, 100);
    }

    phase() {
      if (this.charge < 100) return false;
      this.charge = 0;
      this.phaseTime = this.phaseDuration;
      this.phaseMax = this.phaseDuration;
      return true;
    }
  }

  class ObstacleManager {
    constructor() {
      this.hazards = [];
      this.shards = [];
      this.spawnClock = 1.45;
      this.shardClock = 1.15;
      this.bonusClock = 20;
      this.sweepClock = 23;
      this.pulseClock = 16;
      this.laserClock = 18;
      this.boss = null;
      this.bossesDone = new Set();
      this.wave = 1;
    }

    reset() {
      this.hazards.length = 0;
      this.shards.length = 0;
      this.spawnClock = 1.45;
      this.shardClock = 1.15;
      this.bonusClock = 20;
      this.sweepClock = 23;
      this.pulseClock = 16;
      this.laserClock = 18;
      this.boss = null;
      this.bossesDone.clear();
      this.wave = 1;
    }

    spawnBoss(wave, arena, scale, onBossStart) {
      const isApex = wave >= 10;
      const duration = isApex ? 18 : 14;
      this.boss = {
        wave,
        name: isApex ? "OVERLORD MATRIX" : "NEXUS SENTINEL",
        x: (arena.left + arena.right) * 0.5,
        y: arena.top + 86 * scale,
        baseX: (arena.left + arena.right) * 0.5,
        radius: (isApex ? 38 : 32) * scale,
        timer: duration,
        duration,
        phase: 0,
        fireClock: 1.0,
        beamClock: isApex ? 3.2 : 4.6,
        color: isApex ? "#ff4f9a" : "#ffb85c",
        accent: isApex ? "#b27cff" : "#ff6b9d",
        rewardCoins: isApex ? 60 : 25,
        rewardScore: isApex ? 1200 : 500,
        chipCooldown: 0
      };
      if (onBossStart) onBossStart(this.boss);
    }

    update(dt, runTime, player, arena, scale, particles, onWave, onBonus, onBossStart, onBossClear) {
      const nextWave = 1 + Math.floor(runTime / 15);
      if (nextWave !== this.wave) {
        this.wave = nextWave;
        onWave(this.wave);
        if ((this.wave === 5 || this.wave === 10) && !this.boss && !this.bossesDone.has(this.wave)) {
          this.bossesDone.add(this.wave);
          this.spawnBoss(this.wave, arena, scale, onBossStart);
        }
      }

      this.spawnClock -= dt;
      if (this.spawnClock <= 0) {
        this.spawnOrb(player, arena, scale);
        this.spawnClock = Math.max(0.72, 2.05 - this.wave * 0.095) * random(0.84, 1.15);
        if (this.boss) this.spawnClock = Math.max(0.95, this.spawnClock * 1.35);
        else if (this.wave >= 4 && this.wave % 3 === 1 && Math.random() < 0.42) {
          this.spawnClock = Math.min(this.spawnClock, 0.34);
        }
      }

      this.shardClock -= dt;
      if (this.shardClock <= 0) {
        this.spawnShard(player, arena, scale);
        this.shardClock = random(3.1, 4.15) * Math.max(0.72, 1 - this.wave * 0.018);
      }

      this.bonusClock -= dt;
      if (this.bonusClock <= 0) {
        this.spawnShard(player, arena, scale, true);
        this.bonusClock = random(26, 33);
        onBonus();
      }

      this.sweepClock -= dt;
      if (this.sweepClock <= 0) {
        this.spawnSweep(player, arena, scale);
        this.sweepClock = random(22, 28) * Math.max(0.72, 1 - this.wave * 0.015);
      }

      // New hazard: expanding pulse ring starting Wave 4
      if (this.wave >= 4 && !this.boss) {
        this.pulseClock -= dt;
        if (this.pulseClock <= 0) {
          this.spawnPulseRing(player, arena, scale);
          this.pulseClock = random(11, 16) * Math.max(0.7, 1 - (this.wave - 4) * 0.03);
        }
      }

      // New hazard: cross-beam laser starting Wave 6
      if (this.wave >= 6 && !this.boss) {
        this.laserClock -= dt;
        if (this.laserClock <= 0) {
          this.spawnLaser(player, arena, scale);
          this.laserClock = random(8.5, 13) * Math.max(0.72, 1 - (this.wave - 6) * 0.03);
        }
      }

      // Active Boss update (Wave 5 & Wave 10)
      if (this.boss) {
        const b = this.boss;
        b.timer -= dt;
        b.phase += dt * (b.wave >= 10 ? 1.55 : 1.05);
        b.chipCooldown = Math.max(0, b.chipCooldown - dt);
        const sway = Math.min(200 * scale, (arena.right - arena.left) * 0.28);
        b.x = b.baseX + Math.sin(b.phase * 0.72) * sway;
        b.y = arena.top + (82 + Math.sin(b.phase * 1.4) * 14) * scale;

        b.fireClock -= dt;
        if (b.fireClock <= 0) {
          const isApex = b.wave >= 10;
          const count = isApex ? 6 : 5;
          const baseAngle = b.phase * 1.15;
          const speed = (isApex ? 190 : 160) * scale;
          for (let k = 0; k < count; k++) {
            const ang = baseAngle + (TAU * k) / count;
            this.hazards.push({
              type: "orb", kind: "bossOrb",
              x: b.x + Math.cos(ang) * b.radius * 0.85,
              y: b.y + Math.sin(ang) * b.radius * 0.85,
              vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
              speed, radius: 10 * scale, warning: 0.25, warnMax: 0.25,
              rotation: ang, spin: 2.2, color: isApex ? "#ff6ba9" : "#ffba61",
              nearMissed: false
            });
          }
          if (this.hazards.length > 56) this.hazards.splice(0, this.hazards.length - 56);
          b.fireClock = isApex ? 1.25 : 1.75;
        }

        b.beamClock -= dt;
        if (b.beamClock <= 0) {
          if (b.wave >= 10) {
            this.spawnLaser(player, arena, scale);
            this.spawnLaser(player, arena, scale, true);
            b.beamClock = 3.4;
          } else {
            this.spawnSweep(player, arena, scale);
            b.beamClock = 4.5;
          }
        }

        if (b.timer <= 0) {
          const cleared = this.boss;
          this.boss = null;
          // Clear boss projectiles gently for a dramatic finish
          for (let i = this.hazards.length - 1; i >= 0; i--) {
            const h = this.hazards[i];
            if (h.kind === "bossOrb" || h.type === "laser") this.hazards.splice(i, 1);
          }
          particles.emit(cleared.x, cleared.y, {
            count: 55, color: cleared.color, speedMin: 60 * scale, speedMax: 320 * scale,
            lifeMin: 0.35, lifeMax: 0.9, sizeMin: 1.8 * scale, sizeMax: 5 * scale
          });
          if (onBossClear) onBossClear(cleared);
        }
      }

      for (let i = this.hazards.length - 1; i >= 0; i--) {
        const hazard = this.hazards[i];
        if (hazard.warning > 0) {
          hazard.warning = Math.max(0, hazard.warning - dt);
          continue;
        }
        if (hazard.type === "orb") {
          if (hazard.kind === "seeker" && runTime > 20) {
            const dx = player.x - hazard.x;
            const dy = player.y - hazard.y;
            const len = Math.hypot(dx, dy) || 1;
            const steer = Math.min(0.75, dt * 0.72);
            const targetX = (dx / len) * hazard.speed;
            const targetY = (dy / len) * hazard.speed;
            hazard.vx += (targetX - hazard.vx) * steer;
            hazard.vy += (targetY - hazard.vy) * steer;
            const vlen = Math.hypot(hazard.vx, hazard.vy) || 1;
            hazard.vx = hazard.vx / vlen * hazard.speed;
            hazard.vy = hazard.vy / vlen * hazard.speed;
          }
          if (hazard.kind === "splitter") {
            hazard.splitTimer -= dt;
            if (hazard.splitTimer <= 0) {
              this.splitOrb(hazard, scale, particles);
              this.hazards.splice(i, 1);
              continue;
            }
          }
          hazard.x += hazard.vx * dt;
          hazard.y += hazard.vy * dt;
          hazard.rotation += dt * hazard.spin;
          if (Math.random() < dt * 15) {
            particles.emit(hazard.x, hazard.y, {
              count: 1, color: hazard.color, speedMin: 8 * scale, speedMax: 30 * scale,
              lifeMin: 0.12, lifeMax: 0.28, sizeMin: 1 * scale, sizeMax: 2.1 * scale
            });
          }
          if (hazard.x < arena.left - 70 * scale || hazard.x > arena.right + 70 * scale ||
              hazard.y < arena.top - 70 * scale || hazard.y > arena.bottom + 70 * scale) {
            this.hazards.splice(i, 1);
          }
        } else if (hazard.type === "pulse") {
          hazard.radius += hazard.expandSpeed * dt;
          if (hazard.radius >= hazard.maxRadius) this.hazards.splice(i, 1);
        } else if (hazard.type === "laser") {
          hazard.activeTime -= dt;
          if (hazard.activeTime <= 0) this.hazards.splice(i, 1);
        } else {
          hazard.y += hazard.speed * dt;
          if (hazard.y > arena.bottom + 30 * scale) this.hazards.splice(i, 1);
        }
      }

      for (let i = this.shards.length - 1; i >= 0; i--) {
        const shard = this.shards[i];
        shard.phase += dt * (shard.type === "bonus" ? 3.3 : 2.4);
        if (shard.expires !== null) {
          shard.expires -= dt;
          if (shard.expires <= 0) this.shards.splice(i, 1);
        }
      }
    }

    spawnOrb(player, arena, scale) {
      const radius = random(12, 18) * scale;
      let x = arena.left;
      let y = arena.top;
      let edge = Math.floor(Math.random() * 4);
      for (let attempt = 0; attempt < 5; attempt++) {
        edge = (edge + (attempt ? 1 : 0)) % 4;
        if (edge === 0 || edge === 2) {
          x = random(arena.left + 24 * scale, arena.right - 24 * scale);
          y = edge === 0 ? arena.top - radius - 5 * scale : arena.bottom + radius + 5 * scale;
        } else {
          x = edge === 1 ? arena.right + radius + 5 * scale : arena.left - radius - 5 * scale;
          y = random(arena.top + 24 * scale, arena.bottom - 24 * scale);
        }
        if (distanceSquared(x, y, player.x, player.y) > (180 * scale) ** 2) break;
      }
      const dx = player.x - x;
      const dy = player.y - y;
      const length = Math.hypot(dx, dy) || 1;
      let vx;
      let vy;
      if (edge === 0) {
        vx = random(-0.34, 0.34);
        vy = 1;
      } else if (edge === 1) {
        vx = -1;
        vy = random(-0.34, 0.34);
      } else if (edge === 2) {
        vx = random(-0.34, 0.34);
        vy = -1;
      } else {
        vx = 1;
        vy = random(-0.34, 0.34);
      }
      vx += dx / length * 0.24;
      vy += dy / length * 0.24;
      const vlen = Math.hypot(vx, vy) || 1;
      const speed = random(150, 194) * scale * (1 + Math.min(this.wave - 1, 14) * 0.045);
      let kind = "drifter";
      const roll = Math.random();
      if (this.wave >= 3 && roll < Math.min(0.32, 0.1 + this.wave * 0.015)) kind = "seeker";
      else if (this.wave >= 2 && roll > 0.80) kind = "splitter";
      const warnMax = kind === "seeker" ? 1.02 : (kind === "splitter" ? 0.85 : 0.74);
      const color = kind === "seeker" ? "#f16cff"
        : (kind === "splitter" ? "#ffad55" : (Math.random() < 0.34 ? "#b179ff" : "#ff6ba9"));
      this.hazards.push({
        type: "orb", kind, x, y, vx: vx / vlen * speed, vy: vy / vlen * speed,
        speed: speed * random(0.96, 1.04), radius: kind === "splitter" ? radius * 1.08 : radius,
        warning: warnMax, warnMax,
        splitTimer: kind === "splitter" ? random(2.1, 2.8) : 0,
        rotation: random(0, TAU), spin: kind === "splitter" ? 2.4 : random(-1.5, 1.5),
        color, nearMissed: false
      });
      if (this.hazards.length > 52) this.hazards.splice(0, this.hazards.length - 52);
    }

    splitOrb(orb, scale, particles) {
      particles.emit(orb.x, orb.y, {
        count: 14, color: "#ffad55", speedMin: 35 * scale, speedMax: 150 * scale,
        lifeMin: 0.18, lifeMax: 0.42, sizeMin: 1.2 * scale, sizeMax: 3 * scale
      });
      const baseAngle = Math.atan2(orb.vy, orb.vx);
      const childSpeed = orb.speed * 1.15;
      for (let k = -1; k <= 1; k++) {
        const ang = baseAngle + k * 0.85;
        this.hazards.push({
          type: "orb", kind: "drifter",
          x: orb.x, y: orb.y,
          vx: Math.cos(ang) * childSpeed, vy: Math.sin(ang) * childSpeed,
          speed: childSpeed, radius: 9 * scale, warning: 0, warnMax: 0.2,
          rotation: ang, spin: random(-2.5, 2.5), color: "#ffd07a", nearMissed: false
        });
      }
      if (this.hazards.length > 56) this.hazards.splice(0, this.hazards.length - 56);
    }

    spawnPulseRing(player, arena, scale) {
      let x = (arena.left + arena.right) * 0.5;
      let y = (arena.top + arena.bottom) * 0.5;
      for (let i = 0; i < 10; i++) {
        x = random(arena.left + 80 * scale, arena.right - 80 * scale);
        y = random(arena.top + 80 * scale, arena.bottom - 80 * scale);
        if (distanceSquared(x, y, player.x, player.y) > (130 * scale) ** 2) break;
      }
      this.hazards.push({
        type: "pulse",
        x, y,
        radius: 10 * scale,
        maxRadius: 155 * scale,
        expandSpeed: (135 + Math.min(this.wave, 12) * 5) * scale,
        band: 7 * scale,
        warning: 0.9,
        warnMax: 0.9,
        color: "#ff5cb8"
      });
    }

    spawnLaser(player, arena, scale, forceVertical) {
      const vertical = forceVertical !== undefined ? forceVertical : Math.random() < 0.5;
      const pos = vertical
        ? clamp(player.x + random(-55, 55) * scale, arena.left + 32 * scale, arena.right - 32 * scale)
        : clamp(player.y + random(-55, 55) * scale, arena.top + 32 * scale, arena.bottom - 32 * scale);
      this.hazards.push({
        type: "laser",
        vertical,
        pos,
        thickness: 11 * scale,
        warning: 1.25,
        warnMax: 1.25,
        activeTime: 0.55,
        color: "#ff548e"
      });
    }

    spawnShard(player, arena, scale, bonus = false) {
      let x = (arena.left + arena.right) * 0.5;
      let y = (arena.top + arena.bottom) * 0.5;
      for (let attempt = 0; attempt < 12; attempt++) {
        x = random(arena.left + 35 * scale, arena.right - 35 * scale);
        y = random(arena.top + 35 * scale, arena.bottom - 35 * scale);
        if (distanceSquared(x, y, player.x, player.y) > (125 * scale) ** 2) break;
      }
      this.shards.push({
        x, y, radius: (bonus ? 13 : 10) * scale, phase: random(0, TAU), spin: random(-0.8, 0.8),
        type: bonus ? "bonus" : "energy", expires: bonus ? 13 : null
      });
      if (this.shards.length > 6) this.shards.shift();
    }

    spawnSweep(player, arena, scale) {
      const gapWidth = Math.min(156 * scale, (arena.right - arena.left) * 0.34);
      const gapX = clamp(player.x + random(-190, 190) * scale, arena.left + gapWidth * 0.6, arena.right - gapWidth * 0.6);
      this.hazards.push({
        type: "sweep",
        y: arena.top - 4 * scale,
        speed: (154 + Math.min(this.wave, 12) * 9) * scale,
        thickness: 10 * scale,
        gapX,
        gapWidth,
        warning: 1.35,
        color: "#bf83ff"
      });
      if (this.hazards.length > 48) this.hazards.splice(0, this.hazards.length - 48);
    }
  }

  class ParticleSystem {
    constructor() {
      this.items = [];
      this.pool = [];
      this.maxParticles = 260;
      this.lowFx = false;
    }

    emit(x, y, options) {
      const rawCount = options.count || 1;
      const count = this.lowFx ? Math.max(1, Math.round(rawCount * 0.4)) : rawCount;
      const cap = this.lowFx ? 90 : this.maxParticles;
      for (let i = 0; i < count; i++) {
        if (this.items.length >= cap) return;
        if (this.items.length >= this.maxParticles) return;
        const particle = this.pool.pop() || {};
        const angle = random(0, TAU);
        const speed = random(options.speedMin || 10, options.speedMax || 70);
        particle.x = x;
        particle.y = y;
        particle.vx = Math.cos(angle) * speed;
        particle.vy = Math.sin(angle) * speed;
        particle.life = random(options.lifeMin || 0.22, options.lifeMax || 0.6);
        particle.maxLife = particle.life;
        particle.size = random(options.sizeMin || 1, options.sizeMax || 3);
        particle.color = options.color || "#73efff";
        this.items.push(particle);
      }
    }

    update(dt) {
      for (let i = this.items.length - 1; i >= 0; i--) {
        const item = this.items[i];
        item.life -= dt;
        if (item.life <= 0) {
          this.pool.push(item);
          this.items.splice(i, 1);
          continue;
        }
        item.x += item.vx * dt;
        item.y += item.vy * dt;
        item.vx *= Math.exp(-2.5 * dt);
        item.vy *= Math.exp(-2.5 * dt);
      }
    }

    draw(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const item of this.items) {
        ctx.globalAlpha = clamp(item.life / item.maxLife, 0, 1) * 0.78;
        ctx.fillStyle = item.color;
        ctx.beginPath();
        ctx.arc(item.x, item.y, item.size * (0.55 + item.life / item.maxLife * 0.55), 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  class ScoreManager {
    constructor() {
      this.score = 0;
      this.combo = 0;
      this.lastCollect = -Infinity;
      this.elapsed = 0;
    }

    reset() {
      this.score = 0;
      this.combo = 0;
      this.lastCollect = -Infinity;
      this.elapsed = 0;
    }

    update(dt, wave) {
      this.elapsed += dt;
      if (this.combo > 0 && this.elapsed - this.lastCollect > 7) this.combo = 0;
      this.score += dt * (9 + wave * 1.65) * this.multiplier;
    }

    collect(isBonus) {
      this.combo += 1;
      this.lastCollect = this.elapsed;
      const points = (isBonus ? 240 : 70) * this.multiplier;
      this.score += points;
      return { points, combo: this.combo, multiplier: this.multiplier };
    }

    get multiplier() {
      return Math.min(5, 1 + Math.floor(this.combo / 3));
    }
  }

  class CollisionSystem {
    static circle(a, b) {
      const radius = a.radius + b.radius;
      return distanceSquared(a.x, a.y, b.x, b.y) <= radius * radius;
    }

    static hitsSweep(player, hazard) {
      const half = hazard.thickness * 0.5 + player.radius * 0.72;
      if (Math.abs(player.y - hazard.y) > half) return false;
      const leftLimit = hazard.gapX - hazard.gapWidth * 0.5 - player.radius;
      const rightLimit = hazard.gapX + hazard.gapWidth * 0.5 + player.radius;
      return player.x < leftLimit || player.x > rightLimit;
    }

    static hitsPulse(player, hazard) {
      const dist = Math.hypot(player.x - hazard.x, player.y - hazard.y);
      return Math.abs(dist - hazard.radius) <= hazard.band + player.radius * 0.55;
    }

    static hitsLaser(player, hazard) {
      const half = hazard.thickness * 0.5 + player.radius * 0.6;
      return hazard.vertical
        ? Math.abs(player.x - hazard.pos) <= half
        : Math.abs(player.y - hazard.pos) <= half;
    }
  }

  class GameEngine {
    constructor() {
      this.canvas = document.getElementById("game-canvas");
      this.ctx = this.canvas.getContext("2d", { alpha: false, desynchronized: true });
      this.width = 0;
      this.height = 0;
      this.dpr = 1;
      this.scale = 1;
      this.arena = { left: 36, top: 116, right: 1244, bottom: 680 };
      this.state = "menu";
      this.adPending = false;
      this.runTime = 0;
      this.clock = 0;
      this.frameStamp = 0;
      this.uiClock = 0;
      this.flash = 0;
      this.shake = 0;
      this.waveMilestones = new Set();
      this.recordCelebrated = false;
      const storedBest = Number(safeStorage.get(BEST_KEY, "0"));
      this.best = Number.isFinite(storedBest) ? Math.max(0, Math.floor(storedBest)) : 0;
      this.player = new Player();
      this.particles = new ParticleSystem();
      this.obstacles = new ObstacleManager();
      this.score = new ScoreManager();
      this.audio = new AudioManager();
      this.ui = new UIManager(this.audio);
      this.save = new SaveData();
      this.missions = new MissionManager(this.save, (label, reward) => {
        this.ui.flashToast("GOAL COMPLETE  /  +" + reward + " COINS", 2200);
        this.audio.milestone();
      });
      this.shop = new ShopManager(
        this.save, this.missions, this.audio,
        () => {
          this.ui.updateMenuCoins(this.save.data.coins);
          this.ui.updateDailyMenu(this.save.dailyStatus(), this.save.dailyTaskStatus());
        },
        (skin) => this.watchSkinAd(skin),
        (msg) => this.ui.flashToast(msg, 2200)
      );
      this.runCoins = 0;
      this.coinMult = 1;
      this.runActive = false;
      this.lastRunCoins = 0;
      this.reviveBankedCoins = 0;
      this.revived = false;
      this.doubled = false;
      this.shopReturn = "menu";
      this.popups = [];
      this.nearMissStreak = 0;
      this.nearMissTimer = 0;
      this.dailySaveClock = 0;
      this.dailyTaskNotified = this.save.dailyTaskStatus().ready || this.save.dailyTaskStatus().claimed;
      this.hitstop = 0;
      this.currentZone = ZONES[0].name;
      this.perks = new Set();
      this.perkScoreMult = 1;
      this.perkCoinMult = 1;
      this.perkSpeedMult = 1;
      this.perkWaveDone = new Set();
      this.perkChoices = [];
      this.perkRerolled = false;
      this.grazeNovaCount = 0;
      this.phaseShatters = 0;
      this.wasPhasing = false;
      this.wakeNodes = [];
      this.wakeClock = 0;
      this.mode = "classic"; // classic | rush | bossrush
      this.rushTimer = 60;
      this.settingsReturn = "menu";
      this.quickBuyTarget = null;
      this.bossRushTier = 0;
      this.activeTrial = null;
      this.trialClearedThisRun = false;
      this.demoOrbs = [];
      this.demoShards = [];
      this.demoClock = 0;
      this.demoBot = { x: 0, y: 0, initialized: false };
      this.applySettings();
      this.sdk = new CrazyGamesSDKAdapter((muted) => {
        this.audio.setPlatformMuted(muted);
        this.ui.renderSound();
      });
      this.input = new InputManager(this.canvas, this);
      this.stars = [];
      this.bindUI();
      this.resize();
      this.refreshMenuChrome();
      this.ui.setScreen("menu");
      this.frame = this.frame.bind(this);
      window.requestAnimationFrame(this.frame);
    }

    bindUI() {
      const byId = (id) => document.getElementById(id);
      byId("start-button").addEventListener("click", () => {
        this.audio.unlock();
        this.beginRun();
      });
      byId("pause-button").addEventListener("click", () => {
        this.audio.unlock();
        this.audio.button();
        this.pause();
      });
      byId("resume-button").addEventListener("click", () => {
        this.audio.unlock();
        this.audio.button();
        this.resume();
      });
      byId("restart-button").addEventListener("click", () => {
        this.audio.unlock();
        this.restartAfterDeath();
      });
      byId("pause-restart-button").addEventListener("click", () => {
        this.audio.unlock();
        this.audio.button();
        this.sdk.gameplayStop();
        this.bankRun();
        this.state = "paused";
        this.beginRun();
      });
      byId("pause-menu-button").addEventListener("click", () => {
        this.audio.unlock();
        this.audio.button();
        this.returnToMenu();
      });
      byId("over-menu-button").addEventListener("click", () => {
        this.audio.unlock();
        this.audio.button();
        this.returnToMenu();
      });
      byId("sound-button").addEventListener("click", () => {
        this.audio.unlock();
        this.audio.toggle();
        this.audio.button();
        this.ui.renderSound();
      });
      byId("phase-button").addEventListener("click", () => {
        this.audio.unlock();
        this.activatePhase();
      });
      byId("menu-shop-button").addEventListener("click", () => this.openShop());
      byId("over-shop-button").addEventListener("click", () => this.openShop());
      byId("shop-back-button").addEventListener("click", () => this.closeShop());
      byId("double-button").addEventListener("click", () => {
        this.audio.unlock();
        this.doubleCoins();
      });
      byId("revive-button").addEventListener("click", () => {
        this.audio.unlock();
        this.reviveRun();
      });
      byId("perk-reroll-button").addEventListener("click", () => {
        this.audio.unlock();
        this.rerollPerks();
      });
      document.querySelectorAll(".mode-pill").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.audio.unlock();
          this.audio.button();
          this.mode = btn.dataset.mode || "classic";
          document.querySelectorAll(".mode-pill").forEach((el) => {
            const active = el === btn;
            el.classList.toggle("is-active", active);
            el.setAttribute("aria-pressed", String(active));
          });
        });
      });
      byId("settings-button").addEventListener("click", () => this.openSettings());
      byId("menu-settings-button").addEventListener("click", () => this.openSettings());
      byId("menu-help-button").addEventListener("click", () => this.openHelp());
      byId("help-close-button").addEventListener("click", () => this.closeHelp());
      byId("fullscreen-button").addEventListener("click", () => this.toggleFullscreen());
      byId("daily-trial-button").addEventListener("click", () => this.startDailyTrial());
      byId("settings-close-button").addEventListener("click", () => this.closeSettings());
      byId("opt-music").addEventListener("click", () => this.toggleSetting("music"));
      byId("opt-sfx").addEventListener("click", () => this.toggleSetting("sfx"));
      byId("opt-shake").addEventListener("click", () => this.toggleSetting("shake"));
      byId("opt-offset").addEventListener("click", () => this.toggleSetting("touchOffset"));
      byId("opt-fx").addEventListener("click", () => this.toggleSetting("lowFx"));
      byId("quick-buy-button").addEventListener("click", () => this.performQuickBuy());
      byId("daily-reward-button").addEventListener("click", () => {
        this.audio.unlock();
        const res = this.save.claimDaily();
        if (res) {
          this.audio.milestone();
          this.ui.updateMenuCoins(this.save.data.coins);
          this.ui.updateDailyMenu(this.save.dailyStatus(), this.save.dailyTaskStatus());
          this.ui.flashToast("DAY " + res.day + " REWARD  /  +" + res.reward + " COINS", 2200);
        }
      });
      byId("daily-task-pill").addEventListener("click", () => {
        this.audio.unlock();
        const status = this.save.dailyTaskStatus();
        if (status.ready) {
          const reward = this.save.claimDailyTask();
          if (reward > 0) {
            this.audio.milestone();
            this.ui.updateMenuCoins(this.save.data.coins);
            this.ui.updateDailyMenu(this.save.dailyStatus(), this.save.dailyTaskStatus());
            this.ui.flashToast("DAILY TASK COMPLETE  /  +" + reward + " COINS", 2200);
            return;
          }
        }
        this.shop.tab = "goals";
        this.openShop();
      });
      document.getElementById("menu-screen").addEventListener("pointerdown", (event) => {
        if (event.target && event.target.closest && event.target.closest("button")) return;
        if (this.state === "menu") {
          this.audio.unlock();
          this.beginRun();
        }
      });
      document.addEventListener("pointerdown", () => this.audio.unlock(), { once: true, passive: true });
      document.addEventListener("touchend", () => this.audio.unlock(), { passive: true });
      document.addEventListener("visibilitychange", () => {
        // The platform owns focus lifecycle events; reset frame timing to avoid a catch-up step.
        this.frameStamp = performance.now();
      });
      window.addEventListener("resize", () => this.resize(), { passive: true });
      if ("ResizeObserver" in window) {
        this.resizeObserver = new ResizeObserver(() => this.resize());
        this.resizeObserver.observe(this.canvas);
      }
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const width = Math.max(1, rect.width || window.innerWidth);
      const height = Math.max(1, rect.height || window.innerHeight);
      const previousScale = this.scale;
      this.dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
      this.canvas.width = Math.round(width * this.dpr);
      this.canvas.height = Math.round(height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.width = width;
      this.height = height;
      this.scale = clamp(Math.min(width / 1280, height / 720), 0.72, 1.12);
      if (previousScale > 0 && this.player.x !== 0) {
        const scaleRatio = this.scale / previousScale;
        this.player.radius *= scaleRatio;
        this.player.speed *= scaleRatio;
      }
      const marginX = Math.max(22, width * 0.047);
      const topInset = Math.max(108, height * 0.145);
      const bottomInset = Math.max(42, height * 0.055);
      this.arena = {
        left: marginX,
        top: Math.min(height - 130, topInset),
        right: width - marginX,
        bottom: Math.max(topInset + 180, height - bottomInset)
      };
      if (this.arena.bottom > height - 14) this.arena.bottom = height - 14;
      if (this.player.x === 0 && this.player.y === 0) {
        this.player.reset(width * 0.5, (this.arena.top + this.arena.bottom) * 0.5, this.scale);
      }
      this.stars = Array.from({ length: Math.floor(width * height / 14500) + 30 }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        size: random(0.45, 1.45),
        phase: random(0, TAU),
        speed: random(0.45, 1.35)
      }));
    }

    beginRun(isTrial) {
      if (this.state === "playing") return;
      this.audio.unlock();
      this.audio.button();
      this.adPending = false;
      this.audio.setAdMuted(false);
      this.ui.setAdWaiting(false);
      this.state = "playing";
      this.runTime = 0;
      this.uiClock = 0;
      this.flash = 0;
      this.shake = 0;
      this.waveMilestones.clear();
      this.recordCelebrated = false;
      this.score.reset();
      this.obstacles.reset();
      this.particles.items.length = 0;
      this.input.resetPointer();
      this.player.reset(this.width * 0.5, this.arena.top + (this.arena.bottom - this.arena.top) * 0.68, this.scale);
      if (!isTrial) this.activeTrial = null;
      this.trialClearedThisRun = false;
      const trial = this.activeTrial;
      this.player.configure({
        chargeMult: 1 + 0.15 * this.save.level("charge"),
        phaseDuration: 0.78 + 0.12 * this.save.level("phase"),
        shields: (trial && trial.noShield) ? 0 : this.save.level("shield")
      });
      this.coinMult = (1 + 0.2 * this.save.level("coin")) * (trial ? trial.coinMult : 1);
      this.perkScoreMult = trial ? trial.scoreMult : 1;
      this.perkSpeedMult = trial ? trial.speedMult : 1;
      if (trial) this.player.speed = 440 * this.scale * this.perkSpeedMult;
      this.runCoins = 0;
      this.runActive = true;
      this.revived = false;
      this.reviveBankedCoins = 0;
      this.doubled = false;
      this.lastRunCoins = 0;
      this.popups.length = 0;
      this.nearMissStreak = 0;
      this.nearMissTimer = 0;
      this.dailySaveClock = 0;
      this.hitstop = 0;
      this.currentZone = ZONES[0].name;
      this.perks.clear();
      this.perkScoreMult = this.activeTrial ? this.activeTrial.scoreMult : 1;
      this.perkCoinMult = 1;
      this.perkSpeedMult = this.activeTrial ? this.activeTrial.speedMult : 1;
      this.perkWaveDone.clear();
      this.perkChoices = [];
      this.perkRerolled = false;
      this.grazeNovaCount = 0;
      this.phaseShatters = 0;
      this.wasPhasing = false;
      this.wakeNodes.length = 0;
      this.wakeClock = 0;
      this.rushTimer = 60;
      this.bossRushTier = 0;
      this.quickBuyTarget = null;
      this.input.touchOffset = this.save.data.settings.touchOffset;
      if (this.activeTrial) {
        this.obstacles.wave = this.activeTrial.startWave;
        this.obstacles.spawnClock = 0.85;
      } else if (this.mode === "rush") {
        this.obstacles.wave = 3;
        this.obstacles.spawnClock = 0.7;
        this.obstacles.shardClock = 1.6;
      } else if (this.mode === "bossrush") {
        this.obstacles.wave = 5;
        this.bossRushTier = 1;
        this.obstacles.bossesDone.add(5);
        this.obstacles.spawnBoss(5, this.arena, this.scale, (b) => this.onBossStart(b));
      }
      this.ui.updatePerkStrip(this.perks, this.grazeNovaCount);
      this.ui.setScreen("playing");
      this.ui.updateHUD(0, this.best, this.obstacles.wave, 0, 1, 0,
        this.mode === "rush" ? "RUSH 60S" : (this.mode === "bossrush" ? "BOSS 01" : null));
      this.sdk.gameplayStart();
    }

    startOrRestart() {
      if (this.state === "gameover") this.restartAfterDeath();
      else this.beginRun();
    }

    restartAfterDeath() {
      if (this.state !== "gameover" || this.adPending) return;
      if (!AD_REWARDS_ENABLED) {
        this.beginRun();
        return;
      }
      let completed = false;
      const finish = () => {
        if (completed) return;
        completed = true;
        this.adPending = false;
        this.audio.setAdMuted(false);
        this.ui.setAdWaiting(false);
        this.beginRun();
      };
      this.adPending = true;
      this.ui.setAdWaiting(true, "CHECKING AD...");
      const requested = this.sdk.requestMidgameAd({
        adStarted: () => {
          if (!completed) {
            this.audio.setAdMuted(true);
            this.ui.setAdWaiting(true, "AD PLAYING...");
          }
        },
        adFinished: finish,
        adError: finish
      });
      if (!requested) finish();
    }

    pause() {
      if (this.state !== "playing") return;
      this.state = "paused";
      this.sdk.gameplayStop();
      this.ui.setScreen(this.state);
    }

    resume() {
      if (this.state !== "paused") return;
      this.audio.unlock();
      this.state = "playing";
      this.frameStamp = performance.now();
      this.sdk.gameplayStart();
      this.ui.setScreen(this.state);
    }

    bankRun() {
      if (!this.runActive) return 0;
      this.runActive = false;
      const earned = Math.floor(this.runCoins);
      this.runCoins = 0;
      if (earned > 0) this.save.addCoins(earned);
      this.save.save();
      this.ui.updateMenuCoins(this.save.data.coins);
      return earned;
    }

    applySettings() {
      const s = this.save.data.settings;
      this.audio.musicEnabled = s.music;
      this.audio.sfxEnabled = s.sfx;
      this.audio.syncGain(true);
      this.particles.lowFx = s.lowFx;
      if (this.input) this.input.touchOffset = s.touchOffset;
      const setPill = (id, on, onLabel, offLabel) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.classList.toggle("is-on", on);
        el.textContent = on ? (onLabel || "ON") : (offLabel || "OFF");
      };
      setPill("opt-music", s.music);
      setPill("opt-sfx", s.sfx);
      setPill("opt-shake", s.shake);
      setPill("opt-offset", s.touchOffset);
      setPill("opt-fx", !s.lowFx, "HIGH", "LOW");
    }

    toggleSetting(key) {
      this.audio.unlock();
      this.save.data.settings[key] = !this.save.data.settings[key];
      this.save.save();
      this.applySettings();
      this.audio.button();
    }

    openSettings() {
      if (this.adPending || (this.state !== "menu" && this.state !== "playing" && this.state !== "paused")) return;
      this.audio.unlock();
      this.audio.button();
      this.settingsReturn = this.state === "playing" ? "paused" : this.state;
      if (this.state === "playing") this.sdk.gameplayStop();
      this.applySettings();
      this.state = "settings";
      this.ui.setScreen("settings");
    }

    closeSettings() {
      if (this.state !== "settings") return;
      this.audio.button();
      this.state = this.settingsReturn;
      this.ui.setScreen(this.state);
    }

    findQuickBuy() {
      const coins = this.save.data.coins;
      let best = null;
      let minCost = Infinity;
      for (const u of UPGRADES) {
        const c = this.save.cost(u.id);
        if (c !== null && coins >= c && c < minCost) {
          minCost = c;
          best = { id: u.id, name: u.name, level: this.save.level(u.id) + 1, cost: c };
        }
      }
      return best;
    }

    performQuickBuy() {
      if (this.state !== "gameover" || !this.quickBuyTarget || this.adPending) return;
      const target = this.quickBuyTarget;
      if (this.save.buyUpgrade(target.id)) {
        this.audio.unlock();
        this.audio.milestone();
        this.ui.updateMenuCoins(this.save.data.coins);
        this.ui.flashToast("UPGRADED  /  " + target.name + " LV." + target.level, 2000);
        this.quickBuyTarget = this.findQuickBuy();
        this.ui.updateQuickBuy(this.quickBuyTarget);
        const nudge = this.computeNudge(Math.floor(this.score.score), false);
        if (this.ui.nodes.overNudge) {
          if (nudge) {
            this.ui.nodes.overNudge.textContent = nudge.text;
            this.ui.nodes.overNudge.classList.toggle("is-ready", Boolean(nudge.ready));
            this.ui.nodes.overNudge.classList.remove("is-hidden-btn");
          } else {
            this.ui.nodes.overNudge.classList.add("is-hidden-btn");
          }
        }
      }
    }

    refreshMenuChrome() {
      this.ui.updateBest(this.best, this.save.data.stats.bestWave);
      this.ui.updateMenuCoins(this.save.data.coins);
      this.ui.updateDailyMenu(this.save.dailyStatus(), this.save.dailyTaskStatus());
      this.ui.updateDailyTrialButton(todayTrial(), this.save.dailyTrialCleared());
      this.ui.renderMenuSkins(this.save, (skin) => {
        this.audio.unlock();
        this.audio.button();
        this.save.equipSkin(skin.id);
        this.ui.renderMenuSkins(this.save, (s) => this.equipFromMenu(s));
        this.ui.flashToast("ORB EQUIPPED  /  " + skin.name, 1300);
      });
    }

    equipFromMenu(skin) {
      this.audio.unlock();
      this.audio.button();
      this.save.equipSkin(skin.id);
      this.ui.renderMenuSkins(this.save, (s) => this.equipFromMenu(s));
      this.ui.flashToast("ORB EQUIPPED  /  " + skin.name, 1300);
    }

    openHelp() {
      if (this.adPending || this.state !== "menu") return;
      this.audio.unlock();
      this.audio.button();
      this.state = "help";
      this.ui.setScreen("help");
    }

    closeHelp() {
      if (this.state !== "help") return;
      this.audio.button();
      this.state = "menu";
      this.ui.setScreen("menu");
    }

    toggleFullscreen() {
      this.audio.unlock();
      this.audio.button();
      try {
        if (!document.fullscreenElement) {
          const el = document.documentElement;
          if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
        } else if (document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        }
      } catch (_) {}
    }

    startDailyTrial() {
      if (this.adPending) return;
      this.audio.unlock();
      const trial = todayTrial();
      this.activeTrial = trial;
      this.trialClearedThisRun = false;
      this.mode = "classic";
      this.beginRun(true);
      this.ui.flashToast("DAILY TRIAL  /  " + trial.name + " (" + trial.desc + ")", 2600);
    }

    updateAttract(dt) {
      const a = this.arena;
      const w = a.right - a.left;
      const h = a.bottom - a.top;
      if (w <= 40 || h <= 40) return;
      if (!this.demoBot.initialized) {
        this.demoBot = { x: this.width * 0.72, y: (a.top + a.bottom) * 0.52, initialized: true };
      }
      this.demoClock -= dt;
      if (this.demoClock <= 0) {
        this.demoClock = 0.9;
        if (this.demoOrbs.length < 7) {
          const edge = Math.floor(Math.random() * 4);
          let x = a.left, y = a.top;
          if (edge === 0) { x = random(a.left, a.right); y = a.top - 18; }
          else if (edge === 1) { x = a.right + 18; y = random(a.top, a.bottom); }
          else if (edge === 2) { x = random(a.left, a.right); y = a.bottom + 18; }
          else { x = a.left - 18; y = random(a.top, a.bottom); }
          const ang = Math.atan2(this.demoBot.y - y, this.demoBot.x - x) + random(-0.5, 0.5);
          const spd = random(110, 170) * this.scale;
          this.demoOrbs.push({
            x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
            radius: random(10, 15) * this.scale,
            color: Math.random() < 0.4 ? "#b179ff" : "#ff6ba9"
          });
        }
        if (this.demoShards.length < 3) {
          this.demoShards.push({
            x: random(a.left + 40, a.right - 40),
            y: random(a.top + 40, a.bottom - 40),
            radius: 9 * this.scale, phase: random(0, TAU), spin: 0, type: "energy"
          });
        }
      }
      // Simple AI steering: move toward nearest shard while repelling from nearby orbs
      let tx = this.width * 0.72 + Math.sin(this.clock * 0.55) * 90 * this.scale;
      let ty = (a.top + a.bottom) * 0.5 + Math.cos(this.clock * 0.45) * 60 * this.scale;
      if (this.demoShards.length) {
        tx = this.demoShards[0].x;
        ty = this.demoShards[0].y;
      }
      let fx = tx - this.demoBot.x;
      let fy = ty - this.demoBot.y;
      const fl = Math.hypot(fx, fy) || 1;
      fx = (fx / fl) * 230 * this.scale;
      fy = (fy / fl) * 230 * this.scale;
      for (const o of this.demoOrbs) {
        const dx = this.demoBot.x - o.x;
        const dy = this.demoBot.y - o.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 130 * this.scale) {
          const push = (1 - d / (130 * this.scale)) * 460 * this.scale;
          fx += (dx / d) * push;
          fy += (dy / d) * push;
        }
      }
      this.demoBot.x = clamp(this.demoBot.x + fx * dt, a.left + 20, a.right - 20);
      this.demoBot.y = clamp(this.demoBot.y + fy * dt, a.top + 20, a.bottom - 20);

      for (let i = this.demoOrbs.length - 1; i >= 0; i--) {
        const o = this.demoOrbs[i];
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        if (o.x < a.left - 45 || o.x > a.right + 45 || o.y < a.top - 45 || o.y > a.bottom + 45) {
          this.demoOrbs.splice(i, 1);
        }
      }
      for (let i = this.demoShards.length - 1; i >= 0; i--) {
        const s = this.demoShards[i];
        s.phase += dt * 2.6;
        if (distanceSquared(this.demoBot.x, this.demoBot.y, s.x, s.y) < (24 * this.scale) ** 2) {
          this.particles.emit(s.x, s.y, {
            count: 10, color: "#65f5ff", speedMin: 30 * this.scale, speedMax: 130 * this.scale,
            lifeMin: 0.2, lifeMax: 0.48, sizeMin: 1.2 * this.scale, sizeMax: 2.8 * this.scale
          });
          this.demoShards.splice(i, 1);
        }
      }
      if (Math.random() < dt * 16) {
        this.particles.emit(this.demoBot.x, this.demoBot.y, {
          count: 1, color: this.skinColors().glow, speedMin: 8 * this.scale, speedMax: 32 * this.scale,
          lifeMin: 0.16, lifeMax: 0.38, sizeMin: 1.2 * this.scale, sizeMax: 2.6 * this.scale
        });
      }
    }

    openShop() {
      if (this.adPending || (this.state !== "menu" && this.state !== "gameover")) return;
      this.audio.unlock();
      this.audio.button();
      this.shopReturn = this.state;
      this.state = "shop";
      this.shop.render();
      this.ui.setScreen("shop");
    }

    closeShop() {
      if (this.state !== "shop" || this.adPending) return;
      this.audio.button();
      this.state = this.shopReturn;
      this.ui.setScreen(this.state);
      this.refreshMenuChrome();
    }

    watchSkinAd(skin) {
      if (this.adPending || !skin || !skin.adUnlocks || this.save.owns(skin.id)) return;
      let completed = false;
      const settle = (granted) => {
        if (completed) return;
        completed = true;
        this.adPending = false;
        this.shop.adBusy = false;
        this.audio.setAdMuted(false);
        if (granted) {
          const res = this.save.addSkinAdProgress(skin.id);
          if (res.unlocked) {
            this.audio.milestone();
            this.ui.flashToast("SKIN UNLOCKED  /  " + skin.name, 2200);
          } else {
            this.audio.button();
            this.ui.flashToast("PROGRESS  " + res.count + " / " + res.needed + " ADS", 1700);
          }
          this.shop.render();
          this.ui.updateMenuCoins(this.save.data.coins);
        } else {
          this.shop.render();
          this.ui.flashToast("NO AD AVAILABLE RIGHT NOW", 2000);
        }
      };
      this.adPending = true;
      this.shop.adBusy = true;
      this.shop.render();
      const requested = this.sdk.requestRewardedAd({
        adStarted: () => { if (!completed) this.audio.setAdMuted(true); },
        adFinished: () => settle(true),
        adError: () => settle(false)
      });
      if (!requested) settle(false);
    }

    reviveRun() {
      if (this.state !== "gameover" || this.adPending || this.revived) return;
      let completed = false;
      const settle = (granted) => {
        if (completed) return;
        completed = true;
        this.adPending = false;
        this.audio.setAdMuted(false);
        this.ui.setAdWaiting(false);
        if (granted) {
          this.revived = true;
          this.state = "playing";
          this.runActive = true;
          this.frameStamp = performance.now();
          this.player.shieldTime = 2.8;
          // Clear hazards near the player for a fair continue
          const safeDistSq = (200 * this.scale) ** 2;
          for (let i = this.obstacles.hazards.length - 1; i >= 0; i--) {
            const h = this.obstacles.hazards[i];
            if (h.type === "orb") {
              if (distanceSquared(h.x, h.y, this.player.x, this.player.y) < safeDistSq) {
                this.obstacles.hazards.splice(i, 1);
              }
            } else if (h.type === "laser" || h.type === "sweep" || h.type === "pulse") {
              this.obstacles.hazards.splice(i, 1);
            }
          }
          this.particles.emit(this.player.x, this.player.y, {
            count: 42, color: "#65f5ff", speedMin: 70 * this.scale, speedMax: 290 * this.scale,
            lifeMin: 0.3, lifeMax: 0.72, sizeMin: 1.6 * this.scale, sizeMax: 4.2 * this.scale
          });
          this.shake = Math.max(this.shake, 5 * this.scale);
          this.audio.phase();
          this.ui.setScreen("playing");
          this.ui.flashToast("SIGNAL RESTORED — CONTINUE", 1900);
          this.sdk.gameplayStart();
        } else {
          this.ui.flashToast("NO AD AVAILABLE RIGHT NOW", 2000);
        }
      };
      this.adPending = true;
      this.ui.setAdWaiting(true, "CHECKING AD...", true);
      this.ui.nodes.reviveLabel.textContent = "CHECKING AD...";
      const requested = this.sdk.requestRewardedAd({
        adStarted: () => {
          if (!completed) {
            this.audio.setAdMuted(true);
            this.ui.nodes.reviveLabel.textContent = "AD PLAYING...";
          }
        },
        adFinished: () => settle(true),
        adError: () => settle(false)
      });
      if (!requested) settle(false);
    }

    doubleCoins() {
      if (this.state !== "gameover" || this.adPending || this.doubled || this.lastRunCoins <= 0 || Math.floor(this.score.score) < 10000) return;
      let completed = false;
      const settle = (granted) => {
        if (completed) return;
        completed = true;
        this.adPending = false;
        this.audio.setAdMuted(false);
        this.ui.setAdWaiting(false);
        if (granted) {
          this.doubled = true;
          this.save.addCoins(this.lastRunCoins);
          this.save.save();
          this.ui.updateMenuCoins(this.save.data.coins);
          this.ui.doubleAvailable = false;
          this.ui.nodes.doubleButton.disabled = true;
          this.ui.nodes.doubleLabel.textContent = "COINS DOUBLED  +" + this.lastRunCoins;
          this.ui.nodes.overCoins.textContent = "+" + (this.lastRunCoins * 2);
          this.audio.milestone();
        } else {
          this.ui.flashToast("NO AD AVAILABLE RIGHT NOW", 2000);
        }
      };
      this.adPending = true;
      this.ui.setAdWaiting(true, "CHECKING AD...", true);
      this.ui.nodes.doubleLabel.textContent = "CHECKING AD...";
      const requested = this.sdk.requestRewardedAd({
        adStarted: () => { if (!completed) this.audio.setAdMuted(true); },
        adFinished: () => settle(true),
        adError: () => settle(false)
      });
      if (!requested) settle(false);
    }

    returnToMenu() {
      if (this.state === "playing") this.sdk.gameplayStop();
      this.bankRun();
      this.state = "menu";
      this.ui.setScreen(this.state);
      this.refreshMenuChrome();
    }

    activatePhase() {
      if (this.state !== "playing") return;
      const p = this.player;
      let isParry = false;
      if (p.charge >= 100) {
        for (const h of this.obstacles.hazards) {
          if (h.warning > 0) continue;
          if (h.type === "orb") {
            const d = Math.hypot(p.x - h.x, p.y - h.y);
            if (d <= p.radius + h.radius + 36 * this.scale) { isParry = true; break; }
          } else if (h.type === "sweep") {
            const left = h.gapX - h.gapWidth * 0.5 - p.radius;
            const right = h.gapX + h.gapWidth * 0.5 + p.radius;
            if ((p.x < left || p.x > right) && Math.abs(p.y - h.y) <= h.thickness * 0.5 + 38 * this.scale) {
              isParry = true; break;
            }
          } else if (h.type === "laser") {
            const dist = h.vertical ? Math.abs(p.x - h.pos) : Math.abs(p.y - h.pos);
            if (dist <= h.thickness * 0.5 + 36 * this.scale) { isParry = true; break; }
          } else if (h.type === "pulse") {
            const dist = Math.hypot(p.x - h.x, p.y - h.y);
            if (Math.abs(dist - h.radius) <= h.band + 32 * this.scale) { isParry = true; break; }
          }
        }
      }
      if (!p.phase()) return;
      this.phaseShatters = 0;
      this.wasPhasing = true;
      this.missions.report("phase", 1);

      if (isParry) {
        this.save.data.stats.totalParries += 1;
        this.audio.parry();
        this.hitstop = 0.055;
        this.flash = Math.max(this.flash, 0.45);
        this.shake = Math.max(this.shake, 9 * this.scale);
        p.addCharge(30);
        const parryPts = 120 * this.score.multiplier;
        this.score.score += parryPts;
        const blastSq = (160 * this.scale) ** 2;
        for (let i = this.obstacles.hazards.length - 1; i >= 0; i--) {
          const h = this.obstacles.hazards[i];
          if (h.type === "orb" && distanceSquared(p.x, p.y, h.x, h.y) <= blastSq) {
            this.particles.emit(h.x, h.y, {
              count: 10, color: "#9af7ff", speedMin: 50 * this.scale, speedMax: 210 * this.scale,
              lifeMin: 0.2, lifeMax: 0.48, sizeMin: 1.4 * this.scale, sizeMax: 3.4 * this.scale
            });
            this.score.score += 30 * this.score.multiplier;
            this.runCoins += this.coinMult * this.perkCoinMult;
            this.obstacles.hazards.splice(i, 1);
          }
        }
        this.particles.emit(p.x, p.y, {
          count: 48, color: "#7df8ff", speedMin: 110 * this.scale, speedMax: 340 * this.scale,
          lifeMin: 0.28, lifeMax: 0.65, sizeMin: 1.8 * this.scale, sizeMax: 4.8 * this.scale
        });
        this.spawnPopup(p.x, p.y - 26 * this.scale, "PERFECT PARRY +" + parryPts, "#9df8ff");
        this.ui.flashToast("PERFECT PARRY  /  +30% CHARGE", 1500);
      } else {
        this.audio.phase();
        this.shake = Math.max(this.shake, 4.5 * this.scale);
        this.particles.emit(p.x, p.y, {
          count: 36, color: "#b794ff", speedMin: 80 * this.scale, speedMax: 270 * this.scale,
          lifeMin: 0.25, lifeMax: 0.65, sizeMin: 1.5 * this.scale, sizeMax: 4.2 * this.scale
        });
        this.ui.flashToast("PHASE SHIFT — INVULNERABLE", 1200);
      }
    }

    openPerkChoice(wave) {
      if (this.state !== "playing") return;
      this.perkWaveDone.add(wave);
      this.perkRerolled = false;
      this.perkChoices = this.rollPerks();
      this.state = "perk";
      this.sdk.gameplayStop();
      this.audio.combo();
      this.ui.renderPerks(wave, this.perkChoices, true, (perk) => this.selectPerk(perk));
      this.ui.setScreen("perk");
    }

    rollPerks() {
      const pool = PERKS.slice();
      const picks = [];
      while (picks.length < 3 && pool.length > 0) {
        const idx = Math.floor(Math.random() * pool.length);
        picks.push(pool.splice(idx, 1)[0]);
      }
      return picks;
    }

    rerollPerks() {
      if (this.state !== "perk" || this.adPending || this.perkRerolled) return;
      let completed = false;
      const settle = (granted) => {
        if (completed) return;
        completed = true;
        this.adPending = false;
        this.audio.setAdMuted(false);
        if (granted) {
          this.perkRerolled = true;
          this.perkChoices = this.rollPerks();
          this.ui.renderPerks(this.obstacles.wave, this.perkChoices, false, (perk) => this.selectPerk(perk));
          this.audio.milestone();
        } else {
          this.ui.nodes.perkRerollButton.disabled = false;
          this.ui.nodes.perkRerollLabel.textContent = "WATCH AD · REROLL PERKS";
          this.ui.flashToast("NO AD AVAILABLE RIGHT NOW", 2000);
        }
      };
      this.adPending = true;
      this.ui.nodes.perkRerollButton.disabled = true;
      this.ui.nodes.perkRerollLabel.textContent = "CHECKING AD...";
      const requested = this.sdk.requestRewardedAd({
        adStarted: () => {
          if (!completed) {
            this.audio.setAdMuted(true);
            this.ui.nodes.perkRerollLabel.textContent = "AD PLAYING...";
          }
        },
        adFinished: () => settle(true),
        adError: () => settle(false)
      });
      if (!requested) settle(false);
    }

    selectPerk(perk) {
      if (this.state !== "perk" || this.adPending) return;
      this.perks.add(perk.id);
      if (perk.id === "overclock") {
        this.perkScoreMult *= 1.5;
        this.perkCoinMult *= 1.35;
        this.perkSpeedMult *= 1.12;
        this.player.speed = 440 * this.scale * this.perkSpeedMult;
      } else if (perk.id === "aegis_patch") {
        this.player.shields += 1;
      }
      this.audio.milestone();
      this.state = "playing";
      this.frameStamp = performance.now();
      this.player.shieldTime = Math.max(this.player.shieldTime, 1.4);
      this.ui.updatePerkStrip(this.perks, this.grazeNovaCount);
      if (this.mode === "bossrush" && !this.obstacles.boss) {
        this.bossRushTier += 1;
        const nextWave = this.bossRushTier % 2 === 0 ? 10 : 5;
        this.obstacles.wave = Math.max(this.obstacles.wave + 2, nextWave);
        this.obstacles.spawnBoss(nextWave, this.arena, this.scale, (b) => this.onBossStart(b));
      }
      this.ui.setScreen("playing");
      this.ui.flashToast("PERK ACTIVE  /  " + perk.name, 1900);
      this.sdk.gameplayStart();
    }

    computeNudge(finalScore, isRecord) {
      const coins = this.save.data.coins;
      let bestUpgrade = null;
      let minCost = Infinity;
      for (const u of UPGRADES) {
        const c = this.save.cost(u.id);
        if (c !== null && c < minCost) {
          minCost = c;
          bestUpgrade = { name: u.name, level: this.save.level(u.id) + 1, cost: c };
        }
      }
      if (bestUpgrade && coins >= bestUpgrade.cost) {
        return { text: "UNLOCK READY  /  " + bestUpgrade.name + " LV." + bestUpgrade.level + " IN SHOP", ready: true };
      }
      const gapScore = !isRecord && this.best > finalScore ? this.best - finalScore : Infinity;
      const gapCoins = bestUpgrade ? bestUpgrade.cost - coins : Infinity;
      if (gapScore > 0 && gapScore <= Math.max(450, this.best * 0.25)) {
        return { text: formatScore(gapScore) + " PTS FROM PERSONAL BEST", ready: false };
      }
      if (bestUpgrade) {
        return { text: gapCoins + " COINS FROM " + bestUpgrade.name + " LV." + bestUpgrade.level, ready: false };
      }
      return null;
    }

    onWave(wave) {
      const z = zoneForWave(wave);
      if (z.name !== this.currentZone) {
        this.currentZone = z.name;
        this.ui.flashToast("ZONE SHIFT  /  " + z.name, 1900);
      } else {
        this.ui.flashToast("SIGNAL INTENSITY  /  WAVE " + String(wave).padStart(2, "0"), 1450);
      }
      this.audio.milestone();
      if (this.activeTrial && !this.trialClearedThisRun && wave >= 4) {
        this.trialClearedThisRun = true;
        if (this.save.markDailyTrialCleared(this.activeTrial.reward)) {
          this.ui.flashToast("TRIAL CLEARED  /  +" + this.activeTrial.reward + " COINS!", 2600);
          this.sdk.happytime();
        }
      }
      if ((wave === 3 || wave === 8 || (wave >= 13 && (wave - 3) % 5 === 0)) && !this.perkWaveDone.has(wave)) {
        window.setTimeout(() => {
          if (this.state === "playing" && !this.obstacles.boss) this.openPerkChoice(wave);
        }, 420);
      }
    }

    onBonus() {
      this.ui.flashToast("PRISM SIGNAL  /  BONUS FRAGMENT", 1500);
      this.audio.milestone();
    }

    onBossStart(boss) {
      this.audio.boss();
      this.shake = Math.max(this.shake, 7 * this.scale);
      this.ui.flashToast("⚠  " + boss.name + "  /  SURVIVE!", 2400);
    }

    onBossClear(boss) {
      const coinBonus = Math.round(boss.rewardCoins * this.coinMult);
      this.score.score += boss.rewardScore;
      this.runCoins += coinBonus;
      this.audio.bossClear();
      this.shake = Math.max(this.shake, 9 * this.scale);
      this.spawnPopup(boss.x, boss.y, boss.name + " +" + coinBonus, "#ffd27a");
      this.save.data.stats.bossesCleared += 1;
      this.hitstop = 0.065;
      this.ui.flashToast(boss.name + " CLEARED  /  +" + coinBonus + " COINS", 2400);
      this.sdk.happytime();
      if (this.mode === "bossrush") {
        window.setTimeout(() => {
          if (this.state === "playing") this.openPerkChoice(boss.wave);
        }, 550);
      } else if (!this.perkWaveDone.has(boss.wave)) {
        window.setTimeout(() => {
          if (this.state === "playing") this.openPerkChoice(boss.wave);
        }, 700);
      }
    }

    spawnPopup(x, y, text, color) {
      this.popups.push({ x, y, text, color: color || "#9af7ff", life: 0.9, maxLife: 0.9 });
      if (this.popups.length > 18) this.popups.shift();
    }

    collectShard(index) {
      const shard = this.obstacles.shards[index];
      if (!shard) return;
      this.obstacles.shards.splice(index, 1);
      const isBonus = shard.type === "bonus";
      const result = this.score.collect(isBonus);
      this.runCoins += (isBonus ? 5 : 1) * this.coinMult * this.perkCoinMult;
      this.missions.report("shards", 1);
      const shardChargeBonus = this.perks.has("magnet_boost") ? 1.2 : 1;
      this.player.addCharge((isBonus ? 48 : 27) * shardChargeBonus);
      this.audio.collect(result.combo, isBonus);
      this.particles.emit(shard.x, shard.y, {
        count: isBonus ? 26 : 16, color: isBonus ? "#ffd27a" : "#65f5ff",
        speedMin: 35 * this.scale, speedMax: (isBonus ? 220 : 170) * this.scale,
        lifeMin: 0.24, lifeMax: 0.62, sizeMin: 1.4 * this.scale, sizeMax: 3.6 * this.scale
      });
      if (result.combo % 3 === 0) {
        this.audio.combo();
        this.ui.flashToast("FLUX CHAIN  ×" + result.multiplier, 1200);
      } else if (isBonus) {
        this.ui.flashToast("PRISM BONUS  /  +" + result.points, 1450);
      }
    }

    checkMilestones() {
      const thresholds = [1000, 2500, 5000, 10000];
      for (const threshold of thresholds) {
        if (this.score.score >= threshold && !this.waveMilestones.has(threshold)) {
          this.waveMilestones.add(threshold);
          this.ui.flashToast("SIGNAL MILESTONE  /  " + formatScore(threshold), 1700);
          if (!this.recordCelebrated && threshold === 1000) {
            this.recordCelebrated = true;
            this.sdk.happytime();
          }
        }
      }
    }

    gameOver(customTitle) {
      if (this.state !== "playing") return;
      this.state = "gameover";
      this.sdk.gameplayStop();
      this.audio.collision();
      const finalScore = Math.floor(this.score.score);
      this.flash = 0.72;
      this.shake = 8 * this.scale;
      this.particles.emit(this.player.x, this.player.y, {
        count: 42, color: "#ff7cc5", speedMin: 40 * this.scale, speedMax: 260 * this.scale,
        lifeMin: 0.3, lifeMax: 0.85, sizeMin: 1.5 * this.scale, sizeMax: 4.5 * this.scale
      });
      const isRecord = finalScore > this.best;
      if (isRecord) {
        this.best = finalScore;
        safeStorage.set(BEST_KEY, this.best);
      }
      const newlyEarned = this.bankRun();
      this.reviveBankedCoins += newlyEarned;
      this.lastRunCoins = this.reviveBankedCoins;
      const stats = this.save.data.stats;
      stats.runs += 1;
      if (this.obstacles.wave > stats.bestWave) stats.bestWave = this.obstacles.wave;
      if (this.mode === "rush" && finalScore > stats.bestRush) stats.bestRush = finalScore;
      this.save.save();
      this.quickBuyTarget = this.findQuickBuy();
      const nudge = this.computeNudge(finalScore, isRecord);
      this.ui.showGameOver(finalScore, this.best, isRecord, this.lastRunCoins, !this.revived && !customTitle, this.doubled, nudge, this.quickBuyTarget, customTitle);
      this.ui.updateBest(this.best);
      this.ui.updateDailyMenu(this.save.dailyStatus(), this.save.dailyTaskStatus());
      if (isRecord && !this.recordCelebrated) this.sdk.happytime();
    }

    update(dt) {
      this.clock += dt;
      this.flash = Math.max(0, this.flash - dt);
      this.shake = Math.max(0, this.shake - 25 * dt);
      this.particles.update(dt);
      if (this.state !== "playing") {
        for (let i = this.popups.length - 1; i >= 0; i--) {
          this.popups[i].life -= dt;
          if (this.popups[i].life <= 0) this.popups.splice(i, 1);
        }
        if (this.state === "menu" || this.state === "help" || (this.state === "shop" && this.shopReturn === "menu")) {
          this.updateAttract(dt);
        }
        return;
      }

      if (this.hitstop > 0) {
        this.hitstop = Math.max(0, this.hitstop - dt);
        return;
      }
      this.runTime += dt;
      if (this.mode === "rush") {
        this.rushTimer = Math.max(0, this.rushTimer - dt);
        if (this.rushTimer <= 0) {
          this.runCoins += 30 * this.coinMult * this.perkCoinMult;
          this.gameOver("BLITZ<br><em>COMPLETE</em>");
          return;
        }
      }
      // Track daily playtime mission (4:30 for +60 coins)
      const taskJustFinished = this.save.addDailyPlaytime(dt);
      if (taskJustFinished && !this.dailyTaskNotified) {
        this.dailyTaskNotified = true;
        this.save.save();
        this.audio.milestone();
        this.ui.flashToast("DAILY TASK READY  /  CLAIM +60 COINS", 2500);
      }
      this.dailySaveClock += dt;
      if (this.dailySaveClock >= 5) {
        this.dailySaveClock = 0;
        this.save.save();
      }
      if (this.nearMissTimer > 0) {
        this.nearMissTimer -= dt;
        if (this.nearMissTimer <= 0) this.nearMissStreak = 0;
      }
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const p = this.popups[i];
        p.life -= dt;
        p.y -= 36 * this.scale * dt;
        if (p.life <= 0) this.popups.splice(i, 1);
      }

      this.obstacles.update(
        dt, this.runTime, this.player, this.arena, this.scale, this.particles,
        (wave) => this.onWave(wave), () => this.onBonus(),
        (boss) => this.onBossStart(boss), (boss) => this.onBossClear(boss)
      );
      this.player.trailColor = this.skinColors().glow;
      this.player.update(dt, this.input, this.arena, this.particles, this.scale);
      const prevScore = this.score.score;
      this.score.update(dt, this.obstacles.wave);
      if (this.perkScoreMult > 1) {
        this.score.score += (this.score.score - prevScore) * (this.perkScoreMult - 1);
      }
      this.runCoins += dt * 0.125 * this.coinMult * this.perkCoinMult;
      this.applyMagnet(dt);
      this.checkMilestones();

      const player = this.player;
      const phasing = player.phaseTime > 0;
      const shielded = player.shieldTime > 0;
      if (!phasing) {
        const proxDist = 115 * this.scale;
        for (let i = this.obstacles.shards.length - 1; i >= 0; i--) {
          const shard = this.obstacles.shards[i];
          if (CollisionSystem.circle(player, shard)) {
            this.collectShard(i);
          } else {
            const d = Math.hypot(player.x - shard.x, player.y - shard.y);
            if (d < proxDist) this.audio.proximity(1 - d / proxDist);
          }
        }
      }
      if (!phasing && !shielded) {
        let hit = false;
        for (let i = 0; i < this.obstacles.hazards.length; i++) {
          const hazard = this.obstacles.hazards[i];
          if (hazard.warning > 0) continue;
          let collision = false;
          if (hazard.type === "sweep") collision = CollisionSystem.hitsSweep(player, hazard);
          else if (hazard.type === "pulse") collision = CollisionSystem.hitsPulse(player, hazard);
          else if (hazard.type === "laser") collision = CollisionSystem.hitsLaser(player, hazard);
          else collision = CollisionSystem.circle(player, hazard);

          if (collision) {
            hit = true;
            if (player.shields > 0) this.breakShield(i);
            else this.gameOver();
            break;
          }

          // Near-miss graze bonus for orbs
          if (hazard.type === "orb" && !hazard.nearMissed) {
            const hitDist = player.radius + hazard.radius;
            const grazeDist = hitDist + 24 * this.scale;
            const distSq = distanceSquared(player.x, player.y, hazard.x, hazard.y);
            if (distSq > hitDist * hitDist && distSq <= grazeDist * grazeDist) {
              hazard.nearMissed = true;
              this.nearMissStreak = Math.min(5, this.nearMissStreak + 1);
              this.nearMissTimer = 3.5;
              this.save.data.stats.totalGrazes += 1;
              if (this.nearMissStreak > this.save.data.stats.maxGrazeStreak) {
                this.save.data.stats.maxGrazeStreak = this.nearMissStreak;
              }
              const pts = 35 * this.score.multiplier;
              this.score.score += pts;
              this.player.addCharge(4);
              this.audio.graze();
              this.missions.report("nearmiss", 1);
              this.particles.emit((player.x + hazard.x) * 0.5, (player.y + hazard.y) * 0.5, {
                count: 6, color: "#9af7ff", speedMin: 25 * this.scale, speedMax: 110 * this.scale,
                lifeMin: 0.14, lifeMax: 0.3, sizeMin: 1 * this.scale, sizeMax: 2.3 * this.scale
              });
              this.spawnPopup(player.x, player.y - 22 * this.scale,
                this.nearMissStreak > 1 ? "GRAZE ×" + this.nearMissStreak + " +" + pts : "GRAZE +" + pts, "#8df7ff");
              if (this.perks.has("graze_nova")) {
                this.grazeNovaCount += 1;
                if (this.grazeNovaCount >= 5) {
                  this.grazeNovaCount = 0;
                  const novaSq = (190 * this.scale) ** 2;
                  for (let j = this.obstacles.hazards.length - 1; j >= 0; j--) {
                    const o = this.obstacles.hazards[j];
                    if (o.type === "orb" && distanceSquared(player.x, player.y, o.x, o.y) <= novaSq) {
                      this.particles.emit(o.x, o.y, { count: 8, color: "#65f5ff", speedMin: 40 * this.scale, speedMax: 160 * this.scale, lifeMin: 0.18, lifeMax: 0.4, sizeMin: 1.2 * this.scale, sizeMax: 3 * this.scale });
                      this.obstacles.hazards.splice(j, 1);
                    }
                  }
                  this.audio.phase();
                  this.shake = Math.max(this.shake, 6 * this.scale);
                  this.spawnPopup(player.x, player.y - 38 * this.scale, "GRAZE NOVA!", "#65f5ff");
                }
              }
            }
          }
        }
        // Check boss core collision
        if (!hit && this.obstacles.boss && CollisionSystem.circle(player, this.obstacles.boss)) {
          if (player.shields > 0) this.breakShield(-1);
          else this.gameOver();
        }
      } else {
        for (let i = this.obstacles.hazards.length - 1; i >= 0; i--) {
          const hazard = this.obstacles.hazards[i];
          if (hazard.warning > 0 || hazard.type !== "orb") continue;
          if (CollisionSystem.circle(player, hazard)) {
            this.obstacles.hazards.splice(i, 1);
            this.particles.emit(hazard.x, hazard.y, {
              count: 10, color: "#c2a5ff", speedMin: 30 * this.scale, speedMax: 150 * this.scale,
              lifeMin: 0.2, lifeMax: 0.5, sizeMin: 1 * this.scale, sizeMax: 3 * this.scale
            });
            this.score.score += 24 * this.score.multiplier;
            if (phasing) {
              this.phaseShatters += 1;
              this.runCoins += this.coinMult * this.perkCoinMult;
              this.missions.report("shatter", 1);
            }
          }
        }
        if (phasing && this.obstacles.boss && this.obstacles.boss.chipCooldown <= 0 &&
            CollisionSystem.circle(player, this.obstacles.boss)) {
          const b = this.obstacles.boss;
          b.chipCooldown = 0.28;
          b.timer = Math.max(0.1, b.timer - 0.65);
          const pts = 40 * this.score.multiplier;
          this.score.score += pts;
          this.spawnPopup(b.x, b.y + b.radius, "CHIP +" + pts, "#c9a8ff");
          this.particles.emit(b.x, b.y, {
            count: 10, color: "#c9a8ff", speedMin: 40 * this.scale, speedMax: 180 * this.scale,
            lifeMin: 0.18, lifeMax: 0.42, sizeMin: 1.2 * this.scale, sizeMax: 3 * this.scale
          });
        }
      }

      if (phasing && this.perks.has("plasma_wake")) {
        this.wakeClock -= dt;
        if (this.wakeClock <= 0) {
          this.wakeClock = 0.08;
          this.wakeNodes.push({ x: player.x, y: player.y, radius: 18 * this.scale, life: 0.9, maxLife: 0.9 });
        }
      }
      for (let i = this.wakeNodes.length - 1; i >= 0; i--) {
        const w = this.wakeNodes[i];
        w.life -= dt;
        if (w.life <= 0) { this.wakeNodes.splice(i, 1); continue; }
        for (let j = this.obstacles.hazards.length - 1; j >= 0; j--) {
          const h = this.obstacles.hazards[j];
          if (h.type === "orb" && h.warning <= 0 && CollisionSystem.circle(w, h)) {
            this.particles.emit(h.x, h.y, { count: 8, color: "#b89aff", speedMin: 30 * this.scale, speedMax: 140 * this.scale, lifeMin: 0.16, lifeMax: 0.36, sizeMin: 1.2 * this.scale, sizeMax: 2.8 * this.scale });
            this.score.score += 20 * this.score.multiplier * this.perkScoreMult;
            this.obstacles.hazards.splice(j, 1);
          }
        }
      }
      if (this.wasPhasing && !phasing) {
        this.wasPhasing = false;
        if (this.perks.has("phase_refund") && this.phaseShatters >= 2) {
          player.addCharge(35);
          this.spawnPopup(player.x, player.y - 24 * this.scale, "+35% REFUND", "#7dffb3");
        }
      }

      this.uiClock -= dt;
      if (this.uiClock <= 0 && this.state === "playing") {
        this.uiClock = 0.09;
        const modeLabel = this.activeTrial
          ? "TRIAL · W" + String(this.obstacles.wave).padStart(2, "0")
          : (this.mode === "rush"
            ? "RUSH " + String(Math.ceil(this.rushTimer)).padStart(2, "0") + "S"
            : (this.mode === "bossrush" ? "BOSS " + String(this.bossRushTier).padStart(2, "0") : null));
        this.ui.updateHUD(this.score.score, this.best, this.obstacles.wave, this.player.charge, this.score.multiplier, this.runCoins, modeLabel);
        this.ui.updatePerkStrip(this.perks, this.grazeNovaCount);
        this.missions.report("survive", this.runTime);
        this.missions.report("wave", this.obstacles.wave);
        this.missions.report("score", this.score.score);
      }
    }

    skinColors() {
      const skin = this.save.skin();
      if (skin.rainbow) {
        const hue = Math.floor((this.clock * 70) % 360);
        return {
          core: "#ffffff", mid: "hsl(" + hue + ",100%,82%)", edge: "hsl(" + hue + ",100%,60%)",
          glow: "hsl(" + hue + ",100%,65%)", fade: "hsla(" + hue + ",100%,60%,.12)"
        };
      }
      return skin;
    }

    applyMagnet(dt) {
      const level = this.save.level("magnet");
      const bonusRange = this.perks.has("magnet_boost") ? 110 : 0;
      if (!level && !bonusRange) return;
      const range = (70 + level * 35 + bonusRange) * this.scale;
      const player = this.player;
      for (const shard of this.obstacles.shards) {
        const dx = player.x - shard.x;
        const dy = player.y - shard.y;
        const dist = Math.hypot(dx, dy);
        if (dist > range || dist < 1) continue;
        const pull = (130 + (1 - dist / range) * 380) * this.scale * dt;
        const step = Math.min(pull, dist);
        shard.x += dx / dist * step;
        shard.y += dy / dist * step;
      }
    }

    breakShield(index) {
      const player = this.player;
      const hazard = this.obstacles.hazards[index];
      player.shields -= 1;
      player.shieldTime = 1.3;
      if (hazard && hazard.type === "orb") this.obstacles.hazards.splice(index, 1);
      this.audio.phase();
      this.hitstop = 0.045;
      this.shake = Math.max(this.shake, 6 * this.scale);
      this.flash = Math.max(this.flash, 0.3);
      this.particles.emit(player.x, player.y, {
        count: 30, color: "#ffffff", speedMin: 70 * this.scale, speedMax: 240 * this.scale,
        lifeMin: 0.25, lifeMax: 0.6, sizeMin: 1.4 * this.scale, sizeMax: 3.8 * this.scale
      });
      this.ui.flashToast(player.shields > 0 ? "SHIELD BROKEN  /  " + player.shields + " LEFT" : "SHIELD BROKEN", 1400);
    }

    drawBackground(ctx) {
      const z = this.state === "menu" ? ZONES[0] : zoneForWave(this.obstacles.wave);
      const gradient = ctx.createRadialGradient(this.width * 0.52, this.height * 0.47, 0, this.width * 0.52, this.height * 0.47, Math.max(this.width, this.height) * 0.74);
      gradient.addColorStop(0, z.top);
      gradient.addColorStop(0.54, z.mid);
      gradient.addColorStop(1, z.bot);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, this.width, this.height);

      const grid = 46 * this.scale;
      const speedMult = this.state === "menu" ? 1 : (1 + Math.min(this.obstacles.wave, 12) * 0.08);
      const offset = (this.clock * 7 * speedMult * this.scale) % grid;
      ctx.save();
      ctx.strokeStyle = z.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = -grid + offset; x < this.width + grid; x += grid) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, this.height);
      }
      for (let y = -grid + offset; y < this.height + grid; y += grid) {
        ctx.moveTo(0, y);
        ctx.lineTo(this.width, y);
      }
      ctx.stroke();
      for (const star of this.stars) {
        const alpha = 0.18 + (Math.sin(this.clock * star.speed + star.phase) + 1) * 0.15;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = "#b4d6ff";
        ctx.fillRect(star.x, star.y, star.size, star.size);
      }
      ctx.restore();
    }

    drawArena(ctx) {
      const a = this.arena;
      const radius = 15 * this.scale;
      ctx.save();
      roundedPath(ctx, a.left, a.top, a.right - a.left, a.bottom - a.top, radius);
      ctx.fillStyle = "rgba(10, 17, 34, .37)";
      ctx.fill();
      ctx.strokeStyle = "rgba(122, 189, 224, .15)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.save();
      roundedPath(ctx, a.left + 7, a.top + 7, a.right - a.left - 14, a.bottom - a.top - 14, radius - 5);
      ctx.clip();
      const glow = ctx.createRadialGradient(this.width * 0.5, this.height * 0.6, 0, this.width * 0.5, this.height * 0.6, Math.max(this.width, this.height) * 0.56);
      const z = this.state === "menu" ? ZONES[0] : zoneForWave(this.obstacles.wave);
      glow.addColorStop(0, z.glow);
      glow.addColorStop(1, "rgba(52, 68, 142, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(a.left, a.top, a.right - a.left, a.bottom - a.top);
      ctx.restore();

      ctx.strokeStyle = z.corner;
      ctx.lineWidth = 1.5 * this.scale;
      const mark = 19 * this.scale;
      for (const [x, y, sx, sy] of [
        [a.left, a.top, 1, 1], [a.right, a.top, -1, 1],
        [a.left, a.bottom, 1, -1], [a.right, a.bottom, -1, -1]
      ]) {
        ctx.beginPath();
        ctx.moveTo(x + sx * 5, y + sy * mark);
        ctx.lineTo(x + sx * 5, y + sy * 5);
        ctx.lineTo(x + sx * mark, y + sy * 5);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawShard(ctx, shard) {
      const pulse = 0.82 + Math.sin(shard.phase) * 0.15;
      const size = shard.radius * pulse;
      const isBonus = shard.type === "bonus";
      const accent = isBonus ? "#ffd27a" : "#62f2ff";
      ctx.save();
      ctx.translate(shard.x, shard.y);
      ctx.rotate(shard.phase * 0.34 + shard.spin);
      ctx.shadowColor = accent;
      ctx.shadowBlur = 19 * this.scale;
      ctx.fillStyle = isBonus ? "rgba(255, 201, 102, .24)" : "rgba(76, 237, 255, .22)";
      ctx.beginPath();
      ctx.moveTo(0, -size * 1.55);
      ctx.lineTo(size * 0.86, 0);
      ctx.lineTo(0, size * 1.55);
      ctx.lineTo(-size * 0.86, 0);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = isBonus ? "rgba(255, 225, 155, .98)" : "rgba(135, 249, 255, .94)";
      ctx.lineWidth = 1.4 * this.scale;
      ctx.stroke();
      ctx.fillStyle = isBonus ? "#fff4ce" : "#e1ffff";
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.22, 0, TAU);
      ctx.fill();
      if (isBonus) {
        ctx.strokeStyle = "rgba(255, 239, 195, .9)";
        ctx.lineWidth = 1 * this.scale;
        ctx.beginPath();
        ctx.arc(0, 0, size * 1.85, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawOrb(ctx, hazard) {
      const radius = hazard.radius;
      ctx.save();
      ctx.translate(hazard.x, hazard.y);
      ctx.rotate(hazard.rotation);
      ctx.shadowColor = hazard.color;
      ctx.shadowBlur = 19 * this.scale;
      const gradient = ctx.createRadialGradient(-radius * 0.3, -radius * 0.35, 0, 0, 0, radius * 1.25);
      gradient.addColorStop(0, "#fff3ff");
      gradient.addColorStop(0.16, hazard.color);
      gradient.addColorStop(0.56, "rgba(38, 27, 73, .92)");
      gradient.addColorStop(1, "rgba(21, 17, 40, .15)");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = hazard.color;
      ctx.globalAlpha = 0.75;
      ctx.lineWidth = 1.1 * this.scale;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.82, 0.3, 2.2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      if (hazard.kind === "splitter") {
        ctx.strokeStyle = "#fff0c8";
        ctx.lineWidth = 1.4 * this.scale;
        ctx.beginPath();
        ctx.moveTo(0, -radius * 0.55);
        ctx.lineTo(radius * 0.55, 0);
        ctx.lineTo(0, radius * 0.55);
        ctx.lineTo(-radius * 0.55, 0);
        ctx.closePath();
        ctx.stroke();
      } else {
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(-radius * 0.19, -radius * 0.21, Math.max(1, radius * 0.12), 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    drawPulse(ctx, hazard) {
      if (hazard.warning > 0) {
        const pulse = 0.45 + Math.sin(this.clock * 18) * 0.25;
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.strokeStyle = hazard.color;
        ctx.lineWidth = 1.6 * this.scale;
        ctx.setLineDash([4 * this.scale, 5 * this.scale]);
        ctx.beginPath();
        ctx.arc(hazard.x, hazard.y, 18 * this.scale, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        return;
      }
      const fade = clamp(1 - hazard.radius / hazard.maxRadius, 0.08, 1);
      ctx.save();
      ctx.globalAlpha = 0.35 + fade * 0.65;
      ctx.strokeStyle = hazard.color;
      ctx.shadowColor = hazard.color;
      ctx.shadowBlur = 16 * this.scale;
      ctx.lineWidth = hazard.band * 1.4;
      ctx.beginPath();
      ctx.arc(hazard.x, hazard.y, hazard.radius, 0, TAU);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(255, 226, 245, .9)";
      ctx.lineWidth = 1.8 * this.scale;
      ctx.beginPath();
      ctx.arc(hazard.x, hazard.y, hazard.radius, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    drawLaser(ctx, hazard) {
      const a = this.arena;
      const x1 = hazard.vertical ? hazard.pos : a.left + 4;
      const y1 = hazard.vertical ? a.top + 4 : hazard.pos;
      const x2 = hazard.vertical ? hazard.pos : a.right - 4;
      const y2 = hazard.vertical ? a.bottom - 4 : hazard.pos;
      if (hazard.warning > 0) {
        const alpha = 0.28 + Math.sin(this.clock * 22) * 0.2;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = hazard.color;
        ctx.lineWidth = 2 * this.scale;
        ctx.setLineDash([8 * this.scale, 7 * this.scale]);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        return;
      }
      ctx.save();
      ctx.shadowColor = hazard.color;
      ctx.shadowBlur = 22 * this.scale;
      ctx.strokeStyle = "rgba(255, 84, 142, .82)";
      ctx.lineWidth = hazard.thickness;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#ffe8f1";
      ctx.lineWidth = 2.6 * this.scale;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    }

    drawBoss(ctx) {
      const b = this.obstacles.boss;
      if (!b) return;
      const pct = clamp(b.timer / b.duration, 0, 1);
      ctx.save();
      ctx.translate(b.x, b.y);

      // Outer countdown arc
      ctx.strokeStyle = "rgba(255, 255, 255, .14)";
      ctx.lineWidth = 3 * this.scale;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius + 14 * this.scale, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = b.color;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 14 * this.scale;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius + 14 * this.scale, -Math.PI * 0.5, -Math.PI * 0.5 + TAU * pct);
      ctx.stroke();

      // Rotating geometric ring
      ctx.save();
      ctx.rotate(b.phase);
      ctx.strokeStyle = b.accent;
      ctx.lineWidth = 2 * this.scale;
      const s = b.radius * 1.15;
      ctx.strokeRect(-s * 0.72, -s * 0.72, s * 1.44, s * 1.44);
      ctx.restore();

      // Core gradient
      const g = ctx.createRadialGradient(-b.radius * 0.2, -b.radius * 0.25, 0, 0, 0, b.radius);
      g.addColorStop(0, "#fff8f0");
      g.addColorStop(0.28, b.color);
      g.addColorStop(0.7, "rgba(38, 18, 52, .92)");
      g.addColorStop(1, "rgba(18, 10, 28, .2)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius, 0, TAU);
      ctx.fill();

      // Label
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#fff4eb";
      ctx.font = "800 " + Math.round(9 * this.scale) + "px 'Chakra Petch', Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(b.name + "  " + Math.ceil(b.timer) + "S", 0, -b.radius - 23 * this.scale);
      ctx.restore();
    }

    drawPopups(ctx) {
      if (!this.popups.length) return;
      ctx.save();
      ctx.textAlign = "center";
      ctx.font = "850 " + Math.round(11 * this.scale) + "px 'Chakra Petch', Inter, sans-serif";
      for (const p of this.popups) {
        const alpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 10 * this.scale;
        ctx.fillText(p.text, p.x, p.y);
      }
      ctx.restore();
    }

    drawSweep(ctx, hazard) {
      const a = this.arena;
      if (hazard.warning > 0) {
        const alpha = 0.35 + Math.sin(this.clock * 16) * 0.18;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = hazard.color;
        ctx.lineWidth = 1.5 * this.scale;
        ctx.setLineDash([7 * this.scale, 8 * this.scale]);
        ctx.beginPath();
        ctx.moveTo(a.left + 8, hazard.y);
        ctx.lineTo(a.right - 8, hazard.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        return;
      }
      ctx.save();
      ctx.shadowColor = hazard.color;
      ctx.shadowBlur = 15 * this.scale;
      ctx.strokeStyle = "rgba(194, 137, 255, .72)";
      ctx.lineWidth = hazard.thickness;
      ctx.beginPath();
      ctx.moveTo(a.left + 4, hazard.y);
      ctx.lineTo(hazard.gapX - hazard.gapWidth * 0.5, hazard.y);
      ctx.moveTo(hazard.gapX + hazard.gapWidth * 0.5, hazard.y);
      ctx.lineTo(a.right - 4, hazard.y);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(241, 226, 255, .9)";
      ctx.lineWidth = 2 * this.scale;
      ctx.beginPath();
      ctx.moveTo(a.left + 4, hazard.y);
      ctx.lineTo(hazard.gapX - hazard.gapWidth * 0.5, hazard.y);
      ctx.moveTo(hazard.gapX + hazard.gapWidth * 0.5, hazard.y);
      ctx.lineTo(a.right - 4, hazard.y);
      ctx.stroke();
      ctx.restore();
    }

    drawWarning(ctx, hazard) {
      if (hazard.type === "sweep") {
        this.drawSweep(ctx, hazard);
        return;
      }
      if (hazard.type === "pulse") {
        this.drawPulse(ctx, hazard);
        return;
      }
      if (hazard.type === "laser") {
        this.drawLaser(ctx, hazard);
        return;
      }
      const progress = 1 - hazard.warning / (hazard.warnMax || (hazard.kind === "seeker" ? 1.02 : 0.74));
      const pulse = 0.5 + Math.sin(this.clock * 17) * 0.16;
      ctx.save();
      ctx.globalAlpha = 0.3 + progress * 0.5;
      ctx.strokeStyle = hazard.color;
      ctx.lineWidth = 1.3 * this.scale;
      ctx.setLineDash([3 * this.scale, 5 * this.scale]);
      ctx.beginPath();
      ctx.arc(hazard.x, hazard.y, hazard.radius + (8 + pulse * 8) * this.scale, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    drawPlayer(ctx) {
      const player = this.player;
      const colors = this.skinColors();
      const pulse = player.phaseTime > 0;
      ctx.save();
      if (pulse) {
        const ringProgress = 1 - player.phaseTime / (player.phaseMax || 0.78);
        ctx.globalAlpha = Math.max(0.1, 1 - ringProgress);
        ctx.strokeStyle = "#c1a4ff";
        ctx.lineWidth = 2 * this.scale;
        ctx.shadowColor = "#a780ff";
        ctx.shadowBlur = 18 * this.scale;
        ctx.beginPath();
        ctx.arc(player.x, player.y, player.radius * (2.1 + ringProgress * 2.7), 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.shadowColor = pulse ? "#c5aaff" : colors.glow;
      ctx.shadowBlur = (pulse ? 27 : 23) * this.scale;
      const gradient = ctx.createRadialGradient(
        player.x - player.radius * 0.28, player.y - player.radius * 0.32, 0,
        player.x, player.y, player.radius * 1.45
      );
      gradient.addColorStop(0, "#ffffff");
      gradient.addColorStop(0.28, pulse ? "#ddccff" : colors.mid);
      gradient.addColorStop(0.62, pulse ? "#a77cff" : colors.edge);
      gradient.addColorStop(1, colors.fade);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.radius, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(236, 255, 255, .72)";
      ctx.lineWidth = 1 * this.scale;
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.radius * 0.69, 0, TAU);
      ctx.stroke();
      if (this.state === "playing" && player.shields > 0) {
        const blink = player.shieldTime > 0 && Math.sin(this.clock * 40) > 0;
        ctx.strokeStyle = colors.glow;
        ctx.shadowColor = colors.glow;
        ctx.shadowBlur = 10 * this.scale;
        ctx.lineWidth = 1.6 * this.scale;
        ctx.globalAlpha = blink ? 0.25 : 0.7;
        for (let i = 0; i < player.shields; i++) {
          ctx.beginPath();
          ctx.arc(player.x, player.y, player.radius * (1.55 + i * 0.4), 0, TAU);
          ctx.stroke();
        }
      } else if (player.shieldTime > 0 && Math.sin(this.clock * 40) > 0) {
        ctx.strokeStyle = "#ffffff";
        ctx.globalAlpha = 0.4;
        ctx.lineWidth = 1.4 * this.scale;
        ctx.beginPath();
        ctx.arc(player.x, player.y, player.radius * 1.55, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    }

    render() {
      const ctx = this.ctx;
      if (!ctx) return;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.drawBackground(ctx);
      const shakeAllowed = this.save.data.settings.shake;
      const offsetX = (shakeAllowed && this.shake > 0) ? random(-this.shake, this.shake) : 0;
      const offsetY = (shakeAllowed && this.shake > 0) ? random(-this.shake, this.shake) : 0;
      ctx.save();
      ctx.translate(offsetX, offsetY);
      this.drawArena(ctx);

      for (const hazard of this.obstacles.hazards) {
        if (hazard.warning > 0) this.drawWarning(ctx, hazard);
        else if (hazard.type === "sweep") this.drawSweep(ctx, hazard);
        else if (hazard.type === "pulse") this.drawPulse(ctx, hazard);
        else if (hazard.type === "laser") this.drawLaser(ctx, hazard);
        else this.drawOrb(ctx, hazard);
      }
      for (const shard of this.obstacles.shards) this.drawShard(ctx, shard);
      if (this.wakeNodes.length) {
        ctx.save();
        for (const w of this.wakeNodes) {
          const alpha = clamp(w.life / w.maxLife, 0, 1);
          ctx.globalAlpha = alpha * 0.5;
          ctx.strokeStyle = "#b89aff";
          ctx.lineWidth = 2 * this.scale;
          ctx.beginPath();
          ctx.arc(w.x, w.y, w.radius * (0.7 + (1 - alpha) * 0.45), 0, TAU);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (this.state === "playing" || this.state === "perk") this.drawBoss(ctx);
      this.particles.draw(ctx);
      this.drawPopups(ctx);

      if (this.state === "menu" || this.state === "help" || (this.state === "shop" && this.shopReturn === "menu")) {
        ctx.save();
        ctx.globalAlpha = 0.62;
        for (const o of this.demoOrbs) {
          this.drawOrb(ctx, { ...o, rotation: this.clock * 1.4, kind: "drifter" });
        }
        for (const s of this.demoShards) this.drawShard(ctx, s);
        ctx.restore();
        this.player.x = this.demoBot.initialized ? this.demoBot.x : this.width * 0.74;
        this.player.y = this.demoBot.initialized ? this.demoBot.y : this.height * 0.53;
        this.drawPlayer(ctx);
      } else {
        this.drawPlayer(ctx);
      }
      ctx.restore();

      if (this.flash > 0) {
        ctx.save();
        ctx.globalAlpha = this.flash * 0.18;
        ctx.fillStyle = "#ff67ae";
        ctx.fillRect(0, 0, this.width, this.height);
        ctx.restore();
      }
    }

    frame(timestamp) {
      const dt = this.frameStamp ? Math.min(0.05, Math.max(0, (timestamp - this.frameStamp) / 1000)) : 0;
      this.frameStamp = timestamp;
      this.sdk.tick();
      this.audio.setMusicState(this.state, this.obstacles.wave, Boolean(this.obstacles.boss));
      if (!document.hidden) this.update(dt);
      this.render();
      window.requestAnimationFrame(this.frame);
    }
  }

  function roundedPath(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width * 0.5, height * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  new GameEngine();
})();
