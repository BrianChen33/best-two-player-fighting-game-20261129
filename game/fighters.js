// Neon Rooftop Rumble — fighters.
// One Fighter holds everything about a combatant: position, health, meter,
// and a small state machine (idle / walk / jump / block / attack / hit /
// down / ko). The engine in main.js drives it; the renderer only reads it.
//
// States and what they mean:
//   idle/walk/jump — free, can act. block — crouched guard, halves pushback
//   and takes no damage. attack — startup/active/recovery frames of a move.
//   hit — hitstun, cannot act. down — knocked down, then rises. ko — out.
import { GROUND_Y, GRAVITY, JUMP_V, FIGHTER, METER_MAX, MIN_GAP, WALL_PAD, VIEW } from './config.js';
import { MOVES, HITSTOP, BLOCK_HITSTOP } from './moves.js';

export const FIGHTER_DEFS = {
  volt: {
    id: 'volt', name: 'VOLT', title: 'the Static Striker',
    color: '#37e6ff', dark: '#0e7fa8', skin: '#f2c79b',
    walk: 3.4, jumpV: JUMP_V, build: 'slim',
  },
  ember: {
    id: 'ember', name: 'EMBER', title: 'the Furnace Brawler',
    color: '#ff7a2e', dark: '#a83c0e', skin: '#e8b083',
    walk: 2.9, jumpV: JUMP_V, build: 'heavy',
  },
};

export class Fighter {
  constructor(def, x, facing) {
    this.def = def;
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing; // 1 = faces right, -1 = faces left
    this.hp = 100;
    this.meter = 0;
    this.rounds = 0;
    this.state = 'idle';
    this.stateT = 0; // frames spent in the current state
    this.move = null; // active move key, while attacking
    this.moveT = 0; // frames into the active move
    this.moveHit = false; // this swing already connected once
    this.air = false;
    this.walkPhase = 0;
    this.flash = 0; // white flash frames after being hit
    this.ko = false;
  }

  get grounded() { return !this.air; }
  get blocking() { return this.state === 'block'; }

  // --- per-frame update: intent is {move, jump, block, attack} from input.js
  update(intent, foe, fx) {
    this.stateT++;
    if (this.flash > 0) this.flash--;
    if (this.state === 'ko' || this.state === 'down') {
      this.advanceDown();
      return;
    }
    if (this.state === 'hit') {
      if (this.stateT >= this.hitstun) this.setState('idle');
      this.applyPhysics();
      return;
    }
    if (this.state === 'attack') {
      this.advanceAttack(foe, fx);
      this.applyPhysics();
      return;
    }
    // Free states: idle / walk / jump / block.
    if (intent.attack) {
      const m = MOVES[intent.attack];
      if (intent.attack === 'bolt' && this.meter < 50) {
        fx.denied(this); // not enough meter: buzz, no move
      } else {
        if (intent.attack === 'bolt') this.meter -= 50;
        this.startAttack(intent.attack, fx);
      }
      this.applyPhysics();
      return;
    }
    if (intent.jump && this.grounded) {
      this.vy = this.def.jumpV;
      this.air = true;
      this.setState('jump');
      fx.jump(this);
    } else if (intent.block && this.grounded) {
      if (this.state !== 'block') this.setState('block');
      this.vx = 0;
    } else if (intent.move !== 0 && this.grounded) {
      this.vx = intent.move * this.def.walk;
      this.x += this.vx;
      this.setState('walk');
      this.walkPhase += 0.18;
    } else if (this.grounded) {
      this.vx = 0;
      if (this.state !== 'idle') this.setState('idle');
    }
    this.applyPhysics();
  }

  applyPhysics() {
    if (this.air) {
      this.vy += GRAVITY;
      this.y += this.vy;
      if (this.y >= GROUND_Y) {
        this.y = GROUND_Y;
        this.vy = 0;
        this.air = false;
        if (this.state === 'jump') this.setState('idle');
      }
    }
    this.x = Math.max(WALL_PAD, Math.min(VIEW.W - WALL_PAD, this.x));
  }

  setState(s) {
    if (this.state === s) return;
    this.state = s;
    this.stateT = 0;
  }

  startAttack(key, fx) {
    this.move = key;
    this.moveT = 0;
    this.moveHit = false;
    this.setState('attack');
    fx.swing(this, key);
  }

  advanceAttack(foe, fx) {
    const m = MOVES[this.move];
    const startup = m.startup[this.def.id];
    const recovery = m.recovery[this.def.id];
    this.moveT++;
    const inActive = this.moveT > startup && this.moveT <= startup + m.active;
    if (inActive && !this.moveHit) {
      if (this.move === 'bolt') {
        fx.spawnBolt(this);
        this.moveHit = true;
      } else if (this.tryHit(foe, m, fx)) {
        this.moveHit = true;
      }
    }
    if (this.moveT >= startup + m.active + recovery) {
      this.move = null;
      this.setState('idle');
    }
  }

  // Melee connect check: range + vertical overlap + facing the foe.
  tryHit(foe, m, fx) {
    const gap = Math.abs(foe.x - this.x);
    const reach = m.range + FIGHTER.W / 2;
    const facingFoe = Math.sign(foe.x - this.x) === this.facing || gap < 10;
    if (gap > reach || !facingFoe || foe.ko) return false;
    foe.takeHit(m, this, fx, false);
    return true;
  }

  takeHit(m, attacker, fx, isBolt) {
    if (this.ko) return;
    const blocked = this.blocking && this.facing === -attacker.facing;
    const dmg = m.damage[attacker.def.id]; // the attacker's tuning, not the victim's
    if (blocked) {
      this.setState('hit');
      this.hitstun = m.blockstun;
      this.x += attacker.facing * m.pushback * 0.4;
      fx.blockSpark(this, attacker);
      fx.hitstop(BLOCK_HITSTOP);
      return;
    }
    this.hp = Math.max(0, this.hp - dmg);
    attacker.meter = Math.min(METER_MAX, attacker.meter + m.meter);
    this.meter = Math.min(METER_MAX, this.meter + Math.floor(m.meter / 2));
    this.flash = 4;
    this.x += attacker.facing * m.pushback;
    fx.hitSpark(this, attacker, m);
    fx.hitstop(HITSTOP[isBolt ? 'bolt' : attacker.move] ?? 5);
    if (this.hp <= 0) {
      this.knockOut(fx);
    } else if (m === MOVES.kick && !isBolt) {
      this.setState('down');
    } else {
      this.setState('hit');
      this.hitstun = m.hitstun;
    }
  }

  knockOut(fx) {
    this.hp = 0;
    this.ko = true;
    this.setState('ko');
    fx.ko(this);
  }

  // Down state: lie on the ground briefly, then rise (unless KO'd).
  advanceDown() {
    if (this.ko) return;
    if (this.stateT >= 55) this.setState('idle');
  }

  resetRound(x, facing) {
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0; this.vy = 0;
    this.facing = facing;
    this.hp = 100;
    this.meter = Math.min(this.meter, METER_MAX);
    this.state = 'idle';
    this.stateT = 0;
    this.move = null;
    this.ko = false;
    this.air = false;
    this.flash = 0;
  }

  // Keep the two bodies from overlapping.
  separate(foe) {
    const gap = foe.x - this.x;
    if (Math.abs(gap) < MIN_GAP && !this.air && !foe.air) {
      const push = (MIN_GAP - Math.abs(gap)) / 2;
      const dir = gap >= 0 ? 1 : -1;
      this.x -= dir * push;
      foe.x += dir * push;
    }
  }
}
