// ── Scroll-driven Reveal ───────────────────────────────────────
// Hero: always fully visible, no scroll effect
document.querySelectorAll('#top .reveal').forEach(el => {
    el.classList.remove('reveal');
});

const reveals = document.querySelectorAll('.reveal');

// Each element fades in as it enters the bottom of the viewport
// and fades out as it exits the top. No CSS transitions — driven
// purely by scroll position so it tracks the user's finger/wheel.
function updateReveals() {
    const vh = window.innerHeight;
    reveals.forEach(el => {
        const rect = el.getBoundingClientRect();

        // --- Fade IN: element entering from bottom ---
        // 0 when top == vh (just entering), 1 when top == vh * 0.6
        const enterStart = vh;
        const enterEnd   = vh * 0.65;
        const enterT     = Math.min(1, Math.max(0, (enterStart - rect.top) / (enterStart - enterEnd)));

        // --- Fade OUT: element leaving through top ---
        // 1 when bottom == vh * 0.35, 0 when bottom == 0
        const exitStart = vh * 0.05;
        const exitEnd   = 0;
        const exitT     = Math.min(1, Math.max(0, (rect.bottom - exitEnd) / (exitStart - exitEnd)));

        const progress  = Math.min(enterT, exitT);
        const opacity   = progress;
        const translateY = (1 - progress) * 10; // max 10px shift

        el.style.opacity   = opacity;
        el.style.transform = `translateY(${translateY}px)`;
    });
}

window.addEventListener('scroll', updateReveals, { passive: true });
updateReveals();

// ── Particle Background ────────────────────────────────────────
const canvas = document.getElementById('bgCanvas');
const ctx = canvas.getContext('2d');
let W, H, particles = [];

function resize() {
    W = canvas.width = canvas.offsetWidth;
    H = canvas.height = canvas.offsetHeight;
}

function makeParticle() {
    return {
        x: Math.random() * W,
        y: Math.random() * H,
        r: Math.random() * 1.8 + 0.5,
        vx: (Math.random() - 0.5) * 0.18,
        vy: (Math.random() - 0.5) * 0.18,
        opacity: Math.random() * 0.5 + 0.2,
    };
}

function init() {
    resize();
    particles = Array.from({ length: 90 }, makeParticle);
}

function tick() {
    ctx.clearRect(0, 0, W, H);

    // Radial glow
    const grd = ctx.createRadialGradient(W * 0.15, H * 0.1, 0, W * 0.15, H * 0.1, W * 0.55);
    grd.addColorStop(0, 'rgba(109,154,255,0.08)');
    grd.addColorStop(1, 'rgba(109,154,255,0)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, W, H);

    // Connections
    const MAX = 150;
    for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
            const dx = particles[i].x - particles[j].x;
            const dy = particles[i].y - particles[j].y;
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d < MAX) {
                ctx.beginPath();
                ctx.strokeStyle = `rgba(109,154,255,${(1 - d / MAX) * 0.18})`;
                ctx.lineWidth = 0.8;
                ctx.moveTo(particles[i].x, particles[i].y);
                ctx.lineTo(particles[j].x, particles[j].y);
                ctx.stroke();
            }
        }
    }

    // Dots
    for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0) p.x = W;
        if (p.x > W) p.x = 0;
        if (p.y < 0) p.y = H;
        if (p.y > H) p.y = 0;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(109,154,255,${p.opacity})`;
        ctx.fill();
    }

    requestAnimationFrame(tick);
}

window.addEventListener('resize', resize);
init();
tick();
