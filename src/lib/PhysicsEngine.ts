import { countries } from './countryData';
import { audioManager } from './audioManager';

export class PhysicsBody {
  id: string;
  code: string;
  name: string;
  x: number = 50;
  y: number = 50;
  vx: number = 0;
  vy: number = 0;
  radius: number = 3.5; 
  element: HTMLDivElement | null = null;
  baseAngle: number = 0;
  eliminated: boolean = false;
  stateTimer: number = 0;
  distance: number = 0;
  bodyRotation: number = 0;

  constructor(id: string, code: string, name: string) {
    this.id = id;
    this.code = code;
    this.name = name;
  }
}

export class CustomPhysicsEngine {
  bodies: PhysicsBody[] = [];
  mode: string = 'fast_chaos';
  activeModeReal: string = 'fast_chaos';
  rotation: number = 0;
  onEliminate: (body: PhysicsBody) => void = () => {};
  timer: number = 0;
  obstacles: {x: number, y: number, r: number}[] = [];

  init(mode: string, flagCount: number, onEliminate: (b: PhysicsBody) => void) {
    this.mode = mode;
    this.activeModeReal = mode === 'auto_random' ? 'fast_chaos' : mode;
    this.bodies = [];
    this.onEliminate = onEliminate;
    this.rotation = 0;
    this.timer = 0;
    this.obstacles = [];

    if (this.activeModeReal === 'drop_mode') {
      for (let i = 0; i < 70; i++) {
        this.obstacles.push({
          x: 5 + Math.random() * 90,
          y: 20 + Math.random() * 65, // distribute vertically
          r: 1.5 + Math.random() * 2.5
        });
      }
    }

    const shuffled = [...countries].sort(() => 0.5 - Math.random());
    const selected = shuffled.slice(0, Math.min(flagCount, countries.length));

    selected.forEach((country, index) => {
      const body = new PhysicsBody(`${country.code}-${index}`, country.code, country.name);
      body.radius = 3.8; // slightly larger for visibility
      body.distance = 0;
      
      if (this.activeModeReal === 'drop_mode') {
        body.x = 10 + Math.random() * 80;
        body.y = -10 - Math.random() * 50; // spawn above screen
        body.vx = (Math.random() - 0.5) * 1.5;
        body.vy = Math.random() * 0.5 + 0.5;
      } else {
        // Start randomly inside circle
        const r = Math.random() * 30;
        const th = Math.random() * Math.PI * 2;
        body.x = 50 + Math.cos(th) * r;
        body.y = 50 + Math.sin(th) * r;
        
        // Super Fast Start Speed
        const speed = 1.0 + Math.random() * 1.5;
        const ang = Math.random() * Math.PI * 2;
        body.vx = Math.cos(ang) * speed;
        body.vy = Math.sin(ang) * speed;
      }
      
      this.bodies.push(body);
    });
  }

  update() {
    this.rotation += 1;
    this.timer++;

    if (this.mode === 'auto_random' && this.timer % 300 === 0) {
       const modes = ['fast_chaos', 'jump_chaos', 'spin_scatter', 'drop_mode', 'gap_exit', 'mixed_ultra'];
       this.activeModeReal = modes[Math.floor(Math.random() * modes.length)];
    }

    const aliveBodies = this.bodies.filter(b => !b.eliminated);
    const arenaRadius = 45; // 45% of container

    aliveBodies.forEach((b, i) => {
      // 1. Move and Apply Forces
      b.x += b.vx;
      b.y += b.vy;
      b.bodyRotation += b.vx * 0.15 + (b.vy * 0.05);

      const speed = Math.sqrt(b.vx*b.vx + b.vy*b.vy);
      if (this.activeModeReal !== 'drop_mode') {
         // Enforce SUPER FAST bounds across all circle modes
         if (speed < 1.5 && speed > 0.01) {
           b.vx *= 1.1; b.vy *= 1.1; // accelerate heavily if slow
         } else if (speed > 3.0) {
           // Strict clamp to prevent phasing
           b.vx = (b.vx / speed) * 3.0;
           b.vy = (b.vy / speed) * 3.0;
         }
      }

      if (this.mode === 'fast_chaos' || this.mode === 'mixed_ultra' || this.mode === 'gap_exit') {
        // Random massive force every ~1.5 seconds to ensure chaos
        if (Math.random() < 0.01) {
           const ang = Math.random() * Math.PI * 2;
           b.vx += Math.cos(ang) * 2.5;
           b.vy += Math.sin(ang) * 2.5;
        }
      }

      if (this.mode === 'jump_chaos' || this.mode === 'mixed_ultra') {
        b.vy += 0.06; // higher gravity
        if (Math.random() < 0.015) {
          b.vy -= 1.5 + Math.random() * 1.5; // huge jump impulse
        }
        
        // Turbines fixed positions
        const cx = 50, cy = 50;
        const rx1 = 25;
        const ry1 = cy;
        const rx2 = 75;
        const ry2 = cy;
        const tr = 13; // turbine blade sweeping radius (150% of 20% width / 2)

        [ {x: rx1, y: ry1, r: tr}, {x: rx2, y: ry2, r: tr} ].forEach(obs => {
            let dx = b.x - obs.x;
            let dy = b.y - obs.y;
            let dist = Math.sqrt(dx*dx + dy*dy);
            if (dist === 0) {
              dx = 1; dy = 0; dist = 1;
            }
            let minDist = b.radius + obs.r;
            if (dist < minDist) {
               let nx = dx / dist;
               let ny = dy / dist;
               let overlap = minDist - dist;
               b.x += nx * overlap;
               b.y += ny * overlap;
               let dot = b.vx * nx + b.vy * ny;
               b.vx -= 1.8 * dot * nx; // big bounce
               b.vy -= 1.8 * dot * ny;
               // add turbine velocity impact from the blades "hitting" the flag
               b.vx += (Math.random()-0.5)*4 + nx * 2;
               b.vy += (Math.random()-0.5)*4 + ny * 2;
               
               // Cap immediate bounce velocity to prevent phasing next frame
               const curSpeed = Math.sqrt(b.vx*b.vx + b.vy*b.vy);
               if (curSpeed > 4.5) {
                 b.vx = (b.vx / curSpeed) * 4.5;
                 b.vy = (b.vy / curSpeed) * 4.5;
               }

               audioManager.playBounce();
            }
         });
      }

      if (this.mode === 'spin_scatter' || this.mode === 'mixed_ultra') {
        b.stateTimer++;
        if (b.stateTimer > 200) { // explode more frequently
          b.stateTimer = 0;
          const dx = b.x - 50; const dy = b.y - 50;
          const dist = Math.sqrt(dx*dx + dy*dy) || 1;
          b.vx += (dx/dist) * 4.0; // powerful explosion
          b.vy += (dy/dist) * 4.0;
        }
        // rotational pull when not exploding
        if (b.stateTimer < 140) {
           const dx = b.x - 50; const dy = b.y - 50;
           b.vx += -dy * 0.003; b.vy += dx * 0.003;
           b.vx *= 0.98; b.vy *= 0.98; // friction stabilizing circle
        }
      }

      if (this.activeModeReal === 'drop_mode') {
         b.vy += 0.004; // Very slow gravity

         // Simulate hitting invisible obstacles (Plinko style)
         this.obstacles.forEach(obs => {
            let dx = b.x - obs.x;
            let dy = b.y - obs.y;
            let dist = Math.sqrt(dx*dx + dy*dy);
            if (dist === 0) {
               dx = 1; dy = 0; dist = 1;
            }
            let minDist = b.radius + obs.r;
            if (dist < minDist) {
               let nx = dx / dist;
               let ny = dy / dist;
               let overlap = minDist - dist;
               b.x += nx * overlap;
               b.y += ny * overlap;
               let dot = b.vx * nx + b.vy * ny;
               b.vx -= 1.3 * dot * nx; // extra bounce damping
               b.vy -= 1.3 * dot * ny;
               b.vx += (Math.random() - 0.5) * 0.1; // jitter
               b.vy += (Math.random() - 0.5) * 0.1;
               audioManager.playBounce();
            }
         });

         // Friction
         b.vx *= 0.96;
         b.vy *= 0.98;

         // Speed cap
         if (b.vy > 0.15) b.vy = 0.15;

         // Wrap visually as falling down infinite shaft -> No, user said first to bottom wins
         
         if (b.y > 90 - b.radius) {
            b.y = 90 - b.radius;
            // The first to hit y=90 wins, eliminate all others
            aliveBodies.forEach(other => {
               if (other.id !== b.id && !other.eliminated) {
                  other.eliminated = true;
                  this.onEliminate(other);
               }
            });
         }

         // Hard boundary horizontally
         if (b.x < b.radius) { b.x = b.radius; b.vx *= -0.8; audioManager.playBounce(); }
         if (b.x > 100 - b.radius) { b.x = 100 - b.radius; b.vx *= -0.8; audioManager.playBounce(); }
      } else {
        // Standard Circle Boundaries
        const dx = b.x - 50;
        const dy = b.y - 50;
        const dist = Math.sqrt(dx*dx + dy*dy);

        if (dist + b.radius >= arenaRadius) {
          const angle = Math.atan2(dy, dx);
          let isGapAngle = false;
          
          if (this.mode === 'gap_exit' || this.mode === 'mixed_ultra' || this.mode === 'jump_chaos') {
            const gapAngleStart = -Math.PI / 16; // much narrower gap
            const gapAngleEnd = Math.PI / 16;
            let normRot = (this.rotation * 0.03) % (Math.PI * 2); // gap rotates slightly faster
            if (normRot > Math.PI) normRot -= Math.PI * 2;
            
            let relAngle = angle - normRot;
            while (relAngle > Math.PI) relAngle -= Math.PI * 2;
            while (relAngle < -Math.PI) relAngle += Math.PI * 2;
            
            if (relAngle > gapAngleStart && relAngle < gapAngleEnd) {
               isGapAngle = true;
            }
          }

          if (isGapAngle) {
            // Must be completely outside to be eliminated
            if (dist > arenaRadius + b.radius * 2) {
              b.eliminated = true;
              this.onEliminate(b);
            }
          } else {
            // Circle Boundary Bounce check for spin_scatter blast elimination
            if (this.activeModeReal === 'spin_scatter' && b.stateTimer > 200 && aliveBodies.length > 1) {
                b.eliminated = true;
                this.onEliminate(b);
                return;
            }

            // Circle Boundary Bounce (Hard Constraint to prevent high-speed phasing)
            const nx = dx / dist;
            const ny = dy / dist;
            
            // Strictly push it back inside
            b.x = 50 + nx * (arenaRadius - b.radius);
            b.y = 50 + ny * (arenaRadius - b.radius);
            
            // Jitter on bounce to prevent edge-sticking
            const dot = b.vx * nx + b.vy * ny;
            b.vx -= 2 * dot * nx;
            b.vy -= 2 * dot * ny;
            b.vx += (Math.random()-0.5)*1.0;
            b.vy += (Math.random()-0.5)*1.0;
            
            // Limit velocity after bounce
            const boundSpeed = Math.sqrt(b.vx*b.vx + b.vy*b.vy);
            if (boundSpeed > 4.5) {
              b.vx = (b.vx / boundSpeed) * 4.5;
              b.vy = (b.vy / boundSpeed) * 4.5;
            }

            audioManager.playBounce();
          }
        }
      }

      // 2. Resolve Collisions - Disabled per user request (ekti flag onno flag er upor diye jete parbe)
      // for (let j = i + 1; j < aliveBodies.length; j++) {
      //    this.resolveCollision(b, aliveBodies[j]);
      // }
    });

    // 3. Apply coordinates to DOM directly
    this.bodies.forEach(b => {
      if (b.element) {
        b.element.style.transform = `translate(-50%, -50%) rotate(${b.bodyRotation}rad)`;
        b.element.style.left = `${b.x}%`;
        b.element.style.top = `${b.y}%`;
        
        // Use precision hiding
        if (b.eliminated && b.element.style.opacity !== '0') {
           b.element.style.opacity = '0';
           b.element.style.pointerEvents = 'none';
        }
      }
    });
  }

  resolveCollision(b: PhysicsBody, b2: PhysicsBody, elasticity = 0.95) {
    let dx = b2.x - b.x;
    let dy = b2.y - b.y;
    let dist = Math.sqrt(dx * dx + dy * dy);
    let minDist = b.radius + b2.radius;
    
    if (dist < minDist && dist > 0) {
      let nx = dx / dist;
      let ny = dy / dist;
      let p = elasticity * (b.vx * nx + b.vy * ny - b2.vx * nx - b2.vy * ny) / 2;
      
      b.vx -= p * nx;
      b.vy -= p * ny;
      b2.vx += p * nx;
      b2.vy += p * ny;
      
      let overlap = 0.5 * (minDist - dist);
      
      // anti-stick jitter
      if (dist < 0.001) { b.x += (Math.random()-0.5)*0.5; }
      
      b.x -= nx * overlap; b.y -= ny * overlap;
      b2.x += nx * overlap; b2.y += ny * overlap;
      
      audioManager.playBounce();
    }
  }
}
