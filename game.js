/* game.js — Multi-game engine: Catch, Dodge, Paint, Memory */

class GestureGameEngine {
  constructor({ canvas, scoreEl, livesEl, stateEl, levelEl }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.scoreEl = scoreEl;
    this.livesEl = livesEl;
    this.stateEl = stateEl;
    this.levelEl = levelEl || null;

    this.currentGame = "catch";
    this.running = false;
    this.pointerX = 0.5;
    this.highscores = { catch: 0, dodge: 0, paint: 0, memory: 0 };

    this.games = {
      catch: new CatchGame(this),
      dodge: new DodgeGame(this),
      paint: new PaintGame(this),
      memory: new MemoryGame(this),
    };

    this.loop = this.loop.bind(this);
    this.updateUI();
    this.render();
  }

  get W() { return this.canvas.width; }
  get H() { return this.canvas.height; }
  get active() { return this.games[this.currentGame]; }

  setPointerX(x) {
    this.pointerX = Math.max(0, Math.min(1, x));
    if (this.running) this.active.onPointerMove(this.pointerX);
  }

  switchGame(name) {
    const wasRunning = this.running;
    this.stop();
    this.currentGame = name;
    this.active.reset();
    this.updateUI();
    this.render();
    if (wasRunning) this.start();
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.stateEl.textContent = "Running";
    requestAnimationFrame(this.loop);
  }

  stop() {
    this.running = false;
    this.stateEl.textContent = "Stopped";
    this.render();
  }

  restart() {
    this.active.reset();
    this.updateUI();
    this.render();
    if (!this.running) {
      this.running = true;
      this.stateEl.textContent = "Running";
      requestAnimationFrame(this.loop);
    }
  }

  onScore(score) {
    this.scoreEl.textContent = String(score);
    const game = this.currentGame;
    if (score > this.highscores[game]) {
      this.highscores[game] = score;
      const el = document.getElementById("hs" + game.charAt(0).toUpperCase() + game.slice(1));
      if (el) el.textContent = String(score);
    }
  }

  onLives(lives) {
    this.livesEl.textContent = String(lives);
    if (lives <= 0) this.gameOver();
  }

  onLevel(lv) {
    if (this.levelEl) this.levelEl.textContent = String(lv);
  }

  updateUI() {
    this.scoreEl.textContent = "0";
    this.livesEl.textContent = String(this.active.maxLives || 3);
    if (this.levelEl) this.levelEl.textContent = "1";
  }

  gameOver() {
    this.running = false;
    this.stateEl.textContent = "Game Over";
    this.render();
  }

  loop(ts) {
    if (!this.running) { this.render(); return; }
    this.active.update(ts);
    this.render();
    if (this.running) requestAnimationFrame(this.loop);
  }

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.W, this.H);
    this.active.draw(ctx, this.W, this.H);
    if (!this.running) this.drawOverlay(ctx);
  }

  drawOverlay(ctx) {
    const label = this.stateEl.textContent === "Game Over" ? "GAME OVER" : "PRESS START";
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(0, 0, this.W, this.H);
    ctx.font = `bold 42px Syne, sans-serif`;
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.textAlign = "center";
    ctx.fillText(label, this.W / 2, this.H / 2 - 10);
    if (this.stateEl.textContent === "Game Over") {
      ctx.font = "18px Outfit, sans-serif";
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      ctx.fillText("Restart дарж дахин эхлүүл", this.W / 2, this.H / 2 + 34);
    }
    ctx.textAlign = "left";
  }
}

/* ════════════════════════════════════════
   GAME 1: CATCH
   Falling balls — catch green, dodge red
   ════════════════════════════════════════ */
class CatchGame {
  constructor(engine) {
    this.engine = engine;
    this.maxLives = 3;
    this.reset();
  }

  reset() {
    this.score = 0;
    this.lives = this.maxLives;
    this.level = 1;
    this.objects = [];
    this.lastSpawn = 0;
    this.spawnInterval = 800;
    this.paddleX = 0.5;
    this.paddleW = 130;
    this.paddleH = 16;
    this.particles = [];

    const W = this.engine?.W || this.engine?.canvas?.width || 900;
    const H = this.engine?.H || this.engine?.canvas?.height || 520;
    this.px = Math.max(0, Math.min(W - this.paddleW, this.paddleX * W - this.paddleW / 2));
    this.py = H - 44;
  }

  onPointerMove(x) { this.paddleX = x; }

  update(ts) {
    const W = this.engine.W, H = this.engine.H;

    // Difficulty scaling
    this.level = 1 + Math.floor(this.score / 8);
    this.spawnInterval = Math.max(350, 800 - (this.level - 1) * 50);
    const speedBonus = (this.level - 1) * 0.4;

    // Spawn
    if (ts - this.lastSpawn > this.spawnInterval) {
      const r = 13 + Math.random() * 10;
      const isBad = Math.random() < 0.22 + this.level * 0.02;
      this.objects.push({
        x: r + Math.random() * (W - r * 2),
        y: -20, r,
        speed: 2.5 + Math.random() * 2.5 + speedBonus,
        type: isBad ? "bad" : "good",
        trail: [],
      });
      this.lastSpawn = ts;
    }

    // Move paddle
    const pw = this.paddleW;
    const px = this.paddleX * W - pw / 2;
    this.px = Math.max(0, Math.min(W - pw, px));
    this.py = H - 44;

    // Update objects
    for (let i = this.objects.length - 1; i >= 0; i--) {
      const o = this.objects[i];
      o.trail.push({ x: o.x, y: o.y });
      if (o.trail.length > 6) o.trail.shift();
      o.y += o.speed;

      const inX = o.x >= this.px && o.x <= this.px + pw;
      const inY = o.y + o.r >= this.py && o.y - o.r <= this.py + this.paddleH;
      if (inX && inY) {
        this.spawnParticles(o.x, o.y, o.type === "good" ? "#3dffa8" : "#ff4d6b");
        if (o.type === "good") {
          this.score += this.level > 3 ? 2 : 1;
        } else {
          this.lives = Math.max(0, this.lives - 1);
        }
        this.objects.splice(i, 1);
        this.engine.onScore(this.score);
        this.engine.onLives(this.lives);
        this.engine.onLevel(this.level);
        continue;
      }

      if (o.y - o.r > H) {
        if (o.type === "good") {
          this.lives = Math.max(0, this.lives - 1);
          this.engine.onLives(this.lives);
        }
        this.objects.splice(i, 1);
      }
    }

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx; p.y += p.vy; p.life--;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  spawnParticles(x, y, color) {
    for (let i = 0; i < 10; i++) {
      const angle = (Math.PI * 2 * i) / 10;
      this.particles.push({ x, y, vx: Math.cos(angle) * 3, vy: Math.sin(angle) * 3, life: 20, color });
    }
  }

  draw(ctx, W, H) {
    if (!Number.isFinite(this.px) || !Number.isFinite(this.py)) {
      this.px = Math.max(0, Math.min(W - this.paddleW, this.paddleX * W - this.paddleW / 2));
      this.py = H - 44;
    }

    // Stars bg
    ctx.fillStyle = "rgba(0,0,0,0)";
    for (let i = 0; i < 40; i++) {
      ctx.beginPath();
      ctx.arc((i * 73 + 11) % W, (i * 97 + 7) % H, 1.2, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${0.1 + (i % 3) * 0.08})`;
      ctx.fill();
    }

    // Particles
    for (const p of this.particles) {
      ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = p.color + Math.floor((p.life / 20) * 255).toString(16).padStart(2, "0");
      ctx.fill();
    }

    // Objects
    for (const o of this.objects) {
      // Trail
      for (let t = 0; t < o.trail.length; t++) {
        const alpha = (t / o.trail.length) * 0.4;
        ctx.beginPath();
        ctx.arc(o.trail[t].x, o.trail[t].y, o.r * 0.6 * (t / o.trail.length), 0, Math.PI * 2);
        ctx.fillStyle = (o.type === "good" ? `rgba(61,255,168,${alpha})` : `rgba(255,77,107,${alpha})`);
        ctx.fill();
      }
      // Ball
      ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
      const grd = ctx.createRadialGradient(o.x - o.r * 0.3, o.y - o.r * 0.3, 1, o.x, o.y, o.r);
      if (o.type === "good") {
        grd.addColorStop(0, "#80ffcc"); grd.addColorStop(1, "#1dd68a");
      } else {
        grd.addColorStop(0, "#ff8fa0"); grd.addColorStop(1, "#e02040");
      }
      ctx.fillStyle = grd; ctx.fill();
    }

    // Paddle
    const pwHalf = this.paddleW / 2;
    const cx = this.px + pwHalf;
    const grad = ctx.createLinearGradient(this.px, 0, this.px + this.paddleW, 0);
    grad.addColorStop(0, "rgba(77,159,255,0.5)");
    grad.addColorStop(0.5, "rgba(61,255,168,0.9)");
    grad.addColorStop(1, "rgba(77,159,255,0.5)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(this.px, this.py, this.paddleW, this.paddleH, 8);
    ctx.fill();

    // Glow line on paddle
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(this.px + 4, this.py + 3);
    ctx.lineTo(this.px + this.paddleW - 4, this.py + 3);
    ctx.stroke();

    // HUD
    ctx.font = "bold 16px Syne, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.fillText(`LV ${this.level}`, 20, 30);

    if (this.lives <= 0) {
      this.engine.gameOver();
    }
  }
}

/* ════════════════════════════════════════
   GAME 2: DODGE
   Survive the falling rocks
   ════════════════════════════════════════ */
class DodgeGame {
  constructor(engine) {
    this.engine = engine;
    this.maxLives = 3;
    this.reset();
  }

  reset() {
    this.score = 0;
    this.lives = this.maxLives;
    this.level = 1;
    this.rocks = [];
    this.playerX = 0.5;
    this.playerR = 20;
    this.lastSpawn = 0;
    this.elapsed = 0;
    this.lastTs = 0;
    this.invincible = 0;
    this.particles = [];
    this.scoreTimer = 0;
  }

  onPointerMove(x) { this.playerX = x; }

  update(ts) {
    const W = this.engine.W, H = this.engine.H;
    const dt = this.lastTs ? Math.min(ts - this.lastTs, 50) : 16;
    this.lastTs = ts;
    this.elapsed += dt;
    this.scoreTimer += dt;

    this.level = 1 + Math.floor(this.elapsed / 8000);
    const spawnInt = Math.max(300, 700 - this.level * 50);
    const speedBase = 2.5 + this.level * 0.4;

    // Score by time
    if (this.scoreTimer > 500) {
      this.score++;
      this.scoreTimer = 0;
      this.engine.onScore(this.score);
      this.engine.onLevel(this.level);
    }

    // Spawn
    if (ts - this.lastSpawn > spawnInt) {
      const r = 14 + Math.random() * 18;
      this.rocks.push({
        x: r + Math.random() * (W - r * 2), y: -r,
        r, speed: speedBase + Math.random() * 2,
        rot: 0, rotSpeed: (Math.random() - 0.5) * 0.1,
        color: `hsl(${200 + Math.random() * 60}, 60%, 55%)`,
      });
      this.lastSpawn = ts;
    }

    // Player position
    const px = this.playerX * W;
    const py = H - 60;

    if (this.invincible > 0) this.invincible -= dt;

    // Update rocks
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const r = this.rocks[i];
      r.y += r.speed;
      r.rot += r.rotSpeed;

      // Collision
      if (this.invincible <= 0) {
        const dist = Math.hypot(r.x - px, r.y - py);
        if (dist < r.r + this.playerR - 6) {
          this.lives = Math.max(0, this.lives - 1);
          this.engine.onLives(this.lives);
          this.invincible = 1500;
          for (let p = 0; p < 14; p++) {
            const angle = (Math.PI * 2 * p) / 14;
            this.particles.push({ x: px, y: py, vx: Math.cos(angle) * 4, vy: Math.sin(angle) * 4, life: 25, color: "#ff4d6b" });
          }
          this.rocks.splice(i, 1);
          continue;
        }
      }

      if (r.y - r.r > H) this.rocks.splice(i, 1);
    }

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx; p.y += p.vy; p.life--;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    if (this.lives <= 0) this.engine.gameOver();
  }

  draw(ctx, W, H) {
    // Grid lines
    ctx.strokeStyle = "rgba(77,159,255,0.05)";
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 60) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }

    // Particles
    for (const p of this.particles) {
      ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = p.color + Math.floor((p.life / 25) * 200).toString(16).padStart(2, "0");
      ctx.fill();
    }

    // Rocks
    for (const r of this.rocks) {
      ctx.save();
      ctx.translate(r.x, r.y); ctx.rotate(r.rot);
      ctx.beginPath();
      for (let a = 0; a < 7; a++) {
        const ang = (a * Math.PI * 2) / 7;
        const rad = r.r * (0.75 + (a % 2 === 0 ? 0.25 : 0));
        if (a === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      }
      ctx.closePath();
      ctx.fillStyle = r.color;
      ctx.shadowBlur = 10; ctx.shadowColor = r.color;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.restore();
    }

    // Player (spaceship-like)
    const px = this.playerX * W, py = H - 60;
    const blink = this.invincible > 0 && Math.floor(this.invincible / 150) % 2 === 0;
    if (!blink) {
      ctx.save();
      ctx.translate(px, py);
      // Body
      ctx.beginPath();
      ctx.moveTo(0, -this.playerR);
      ctx.lineTo(this.playerR * 0.7, this.playerR * 0.5);
      ctx.lineTo(-this.playerR * 0.7, this.playerR * 0.5);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, -this.playerR, 0, this.playerR);
      g.addColorStop(0, "#80d8ff"); g.addColorStop(1, "#4d9fff");
      ctx.fillStyle = g;
      ctx.shadowBlur = 20; ctx.shadowColor = "#4d9fff";
      ctx.fill();
      ctx.shadowBlur = 0;
      // Engine glow
      ctx.beginPath(); ctx.arc(0, this.playerR * 0.5, 5, 0, Math.PI * 2);
      ctx.fillStyle = "#3dffa8";
      ctx.shadowBlur = 12; ctx.shadowColor = "#3dffa8"; ctx.fill();
      ctx.shadowBlur = 0;
      ctx.restore();
    }

    // HUD
    ctx.font = "bold 15px DM Mono, monospace";
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.fillText(`TIME: ${(this.elapsed / 1000).toFixed(1)}s`, 16, 28);
    ctx.fillText(`LV ${this.level}`, W - 70, 28);
  }
}

/* ════════════════════════════════════════
   GAME 3: PAINT
   Draw trails with your finger
   ════════════════════════════════════════ */
class PaintGame {
  constructor(engine) {
    this.engine = engine;
    this.maxLives = 1;
    this.reset();
  }

  reset() {
    this.score = 0;
    this.lives = 1;
    this.level = 1;
    this.path = [];
    this.colorTargets = [];
    this.lastSpawn = 0;
    this.hue = 180;
    this.totalLength = 0;
  }

  onPointerMove(x) {
    // Will be updated each frame from engine pointer
  }

  update(ts) {
    const W = this.engine.W, H = this.engine.H;
    const px = this.engine.pointerX * W;
    const py = H * 0.65; // Fixed Y or you can make it vertical too

    // Add point
    const last = this.path[this.path.length - 1];
    if (!last || Math.hypot(px - last.x, py - last.y) > 4) {
      this.hue = (this.hue + 1) % 360;
      this.path.push({ x: px, y: py, hue: this.hue, ts });
      if (last) this.totalLength += Math.hypot(px - last.x, py - last.y);
    }

    // Keep path max 300 points
    if (this.path.length > 300) this.path.shift();

    // Score by path length
    this.score = Math.floor(this.totalLength / 20);
    this.engine.onScore(this.score);

    // Spawn color orbs targets
    if (ts - this.lastSpawn > 1800) {
      this.colorTargets.push({
        x: 50 + Math.random() * (W - 100),
        y: 50 + Math.random() * (H - 100),
        r: 18, hue: Math.random() * 360, life: 200,
      });
      this.lastSpawn = ts;
      if (this.colorTargets.length > 8) this.colorTargets.shift();
    }

    // Collect orbs
    for (let i = this.colorTargets.length - 1; i >= 0; i--) {
      const orb = this.colorTargets[i];
      orb.life--;
      if (Math.hypot(px - orb.x, py - orb.y) < orb.r + 12) {
        this.totalLength += 150;
        this.colorTargets.splice(i, 1);
        continue;
      }
      if (orb.life <= 0) this.colorTargets.splice(i, 1);
    }
  }

  draw(ctx, W, H) {
    // Dark canvas
    ctx.fillStyle = "rgba(4,8,20,0.25)";
    ctx.fillRect(0, 0, W, H);

    // Orb targets
    for (const o of this.colorTargets) {
      const alpha = o.life / 200;
      ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
      ctx.strokeStyle = `hsla(${o.hue}, 90%, 65%, ${alpha})`;
      ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = `hsla(${o.hue}, 90%, 65%, ${alpha * 0.2})`;
      ctx.fill();
    }

    // Paint trail
    if (this.path.length > 1) {
      for (let i = 1; i < this.path.length; i++) {
        const a = this.path[i - 1], b = this.path[i];
        const age = (this.path.length - i) / this.path.length;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = `hsla(${b.hue}, 90%, 65%, ${0.2 + age * 0.8})`;
        ctx.lineWidth = 2 + age * 5;
        ctx.lineCap = "round";
        ctx.shadowBlur = 8 + age * 12;
        ctx.shadowColor = `hsl(${b.hue}, 90%, 65%)`;
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
    }

    // Cursor dot
    const cx = this.engine.pointerX * W, cy = H * 0.65;
    ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fillStyle = `hsl(${this.hue}, 90%, 70%)`;
    ctx.shadowBlur = 20; ctx.shadowColor = `hsl(${this.hue}, 90%, 70%)`;
    ctx.fill(); ctx.shadowBlur = 0;

    // HUD
    ctx.font = "13px DM Mono, monospace";
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.fillText("Collect glowing orbs + draw to score", 16, 28);
  }
}

/* ════════════════════════════════════════
   GAME 4: MEMORY
   Simon-says with X position zones
   ════════════════════════════════════════ */
class MemoryGame {
  constructor(engine) {
    this.engine = engine;
    this.maxLives = 3;
    this.reset();
  }

  reset() {
    this.score = 0;
    this.lives = this.maxLives;
    this.level = 1;
    this.sequence = [];
    this.playerInput = [];
    this.phase = "show"; // show | input | wait
    this.showIndex = 0;
    this.showTimer = 0;
    this.showInterval = 800;
    this.waitTimer = 0;
    this.zones = 4; // 4 zones
    this.feedback = null; // {zone, correct, t}
    this.zoneHit = -1;
    this.lastPointer = 0.5;
    this.addToSequence();
  }

  onPointerMove(x) { this.lastPointer = x; }

  addToSequence() {
    this.sequence.push(Math.floor(Math.random() * this.zones));
    this.phase = "show";
    this.showIndex = 0;
    this.showTimer = performance.now();
    this.playerInput = [];
  }

  zoneOfX(x) { return Math.min(this.zones - 1, Math.floor(x * this.zones)); }

  update(ts) {
    const W = this.engine.W;

    if (this.phase === "show") {
      if (ts - this.showTimer > this.showInterval) {
        this.showIndex++;
        this.showTimer = ts;
        if (this.showIndex >= this.sequence.length) {
          this.phase = "input";
          this.waitTimer = ts;
        }
      }
    }

    if (this.phase === "input") {
      const zone = this.zoneOfX(this.lastPointer);
      // Detect zone change as input
      if (this.zoneHit !== zone) {
        const prevZone = this.zoneHit;
        this.zoneHit = zone;
        if (prevZone !== -1) {
          const expected = this.sequence[this.playerInput.length];
          const correct = zone === expected;
          this.feedback = { zone, correct, t: ts };
          if (correct) {
            this.playerInput.push(zone);
            if (this.playerInput.length === this.sequence.length) {
              this.score += this.sequence.length;
              this.level++;
              this.engine.onScore(this.score);
              this.engine.onLevel(this.level);
              this.phase = "wait";
              this.waitTimer = ts;
            }
          } else {
            this.lives = Math.max(0, this.lives - 1);
            this.engine.onLives(this.lives);
            if (this.lives <= 0) { this.engine.gameOver(); return; }
            this.phase = "wait";
            this.waitTimer = ts;
          }
        }
      }
    }

    if (this.phase === "wait" && ts - this.waitTimer > 1200) {
      this.addToSequence();
    }

    // Clear feedback after 600ms
    if (this.feedback && ts - this.feedback.t > 600) this.feedback = null;
  }

  draw(ctx, W, H) {
    const zW = W / this.zones;
    const colors = ["#4d9fff", "#3dffa8", "#ffd84d", "#b47dff"];

    // Draw zones
    for (let z = 0; z < this.zones; z++) {
      const x = z * zW;
      const isShowing = this.phase === "show" && this.showIndex < this.sequence.length && this.sequence[this.showIndex] === z;
      const isCurrent = this.zoneOfX(this.lastPointer) === z;
      const isFeedback = this.feedback && this.feedback.zone === z;

      let alpha = 0.05;
      if (isShowing) alpha = 0.55;
      else if (isCurrent && this.phase === "input") alpha = 0.18;
      if (isFeedback) alpha = this.feedback.correct ? 0.6 : 0.4;

      ctx.fillStyle = (isFeedback && !this.feedback.correct) ? `rgba(255,77,107,${alpha})` : `${colors[z]}${Math.floor(alpha * 255).toString(16).padStart(2, "0")}`;
      ctx.fillRect(x + 2, H * 0.2, zW - 4, H * 0.6);

      // Zone label
      ctx.font = "bold 20px Syne, sans-serif";
      ctx.fillStyle = colors[z] + "bb";
      ctx.textAlign = "center";
      ctx.fillText(["←", "↙", "↘", "→"][z], x + zW / 2, H * 0.55);
      ctx.textAlign = "left";

      // Zone number
      ctx.font = "bold 28px Syne, sans-serif";
      ctx.fillStyle = colors[z] + (isShowing ? "ff" : "55");
      ctx.textAlign = "center";
      ctx.fillText(z + 1, x + zW / 2, H * 0.45);
      ctx.textAlign = "left";
    }

    // Sequence display
    ctx.font = "bold 14px DM Mono, monospace";
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    const seqStr = this.sequence.map((s, i) => {
      if (this.phase === "show" && i < this.showIndex) return "●";
      if (this.phase === "show" && i === this.showIndex) return "○";
      if (this.phase !== "show" && i < this.playerInput.length) return "✓";
      return "—";
    }).join("  ");
    ctx.textAlign = "center";
    ctx.fillText(seqStr, W / 2, H * 0.14);

    // Phase label
    const phaseLabel = this.phase === "show" ? "ХАРНА УУ..." : this.phase === "input" ? "ДАВТ!" : "БЭЛТГЭЖ БАЙ...";
    ctx.font = "bold 16px Syne, sans-serif";
    ctx.fillStyle = this.phase === "input" ? "#3dffa8" : "rgba(255,255,255,0.6)";
    ctx.fillText(phaseLabel, W / 2, H * 0.08);
    ctx.textAlign = "left";

    // Pointer indicator
    const px = this.lastPointer * W;
    ctx.beginPath(); ctx.arc(px, H * 0.85, 10, 0, Math.PI * 2);
    ctx.fillStyle = "#4d9fff";
    ctx.shadowBlur = 16; ctx.shadowColor = "#4d9fff"; ctx.fill(); ctx.shadowBlur = 0;

    // Guide
    ctx.font = "13px Outfit, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillText("Гараа дөрвөн бүсийн аль нэгд хөдөлгөж дарааллыг давт", 16, H - 14);
  }
}

export { GestureGameEngine };
