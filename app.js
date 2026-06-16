// Initialize GSAP & ScrollTrigger
gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

// --- 1. Three.js Particle System Setup ---
const canvasContainer = document.getElementById('canvas-container');
const scene = new THREE.Scene();

// Camera setup
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.z = 8;

// Renderer setup (transparent background)
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
canvasContainer.appendChild(renderer.domElement);


// Window resizing is handled below after particleMesh initialization


// --- Shape Position Generators ---
const particleCount = 5000;

function generateSpherePositions(count, radius) {
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const u = Math.random();
    const v = Math.random();
    const theta = u * 2.0 * Math.PI;
    const phi = Math.acos(2.0 * v - 1.0);
    const x = radius * Math.sin(phi) * Math.cos(theta);
    const y = radius * Math.sin(phi) * Math.sin(theta);
    const z = radius * Math.cos(phi);
    arr[i * 3] = x;
    arr[i * 3 + 1] = y;
    arr[i * 3 + 2] = z;
  }
  return arr;
}

function generateCubePositions(count, size) {
  const arr = new Float32Array(count * 3);
  const half = size / 2;
  for (let i = 0; i < count; i++) {
    const face = Math.floor(Math.random() * 6);
    let x = (Math.random() - 0.5) * size;
    let y = (Math.random() - 0.5) * size;
    let z = (Math.random() - 0.5) * size;
    if (face === 0) x = half;
    else if (face === 1) x = -half;
    else if (face === 2) y = half;
    else if (face === 3) y = -half;
    else if (face === 4) z = half;
    else if (face === 5) z = -half;
    arr[i * 3] = x;
    arr[i * 3 + 1] = y;
    arr[i * 3 + 2] = z;
  }
  return arr;
}

function generateTorusPositions(count, radius, tube) {
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const u = Math.random() * 2 * Math.PI;
    const v = Math.random() * 2 * Math.PI;
    const x = (radius + tube * Math.cos(v)) * Math.cos(u);
    const y = (radius + tube * Math.cos(v)) * Math.sin(u);
    const z = tube * Math.sin(v);
    arr[i * 3] = x;
    arr[i * 3 + 1] = y;
    arr[i * 3 + 2] = z;
  }
  return arr;
}

function generateExplodedPositions(count, size) {
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const u = Math.random();
    const v = Math.random();
    const theta = u * 2.0 * Math.PI;
    const phi = Math.acos(2.0 * v - 1.0);
    const r = size * (0.35 + 0.65 * Math.random());
    let x = r * Math.sin(phi) * Math.cos(theta);
    let y = r * Math.sin(phi) * Math.sin(theta);
    let z = r * Math.cos(phi);
    
    // Create node clusters/connections
    const cluster = Math.floor(Math.random() * 5);
    if (cluster === 0) { x += 1.8; y += 1.8; z += 1.8; }
    else if (cluster === 1) { x -= 1.8; y -= 1.8; z -= 1.8; }
    else if (cluster === 2) { x += 1.8; y -= 1.8; z += 1.4; }
    else if (cluster === 3) { x -= 1.8; y += 1.8; z -= 1.4; }
    
    arr[i * 3] = x;
    arr[i * 3 + 1] = y;
    arr[i * 3 + 2] = z;
  }
  return arr;
}

// Generate pre-calculated geometries
const spherePositions = generateSpherePositions(particleCount, 3.4);
const cubePositions = generateCubePositions(particleCount, 5.0);
const torusPositions = generateTorusPositions(particleCount, 3.8, 1.1);
const explodedPositions = generateExplodedPositions(particleCount, 4.5);

// Create Active Buffer Geometry
const particleGeometry = new THREE.BufferGeometry();
const activePositions = new Float32Array(particleCount * 3);
const activeColors = new Float32Array(particleCount * 3);

// Copy initial sphere coords
for (let i = 0; i < particleCount * 3; i++) {
  activePositions[i] = spherePositions[i];
  
  // Color blending gradient (light neon blue to deep indigo)
  if (i % 3 === 0) {
    activeColors[i] = 0.48 + Math.random() * 0.1; // R
    activeColors[i + 1] = 0.61 + Math.random() * 0.1; // G
    activeColors[i + 2] = 1.0; // B
  }
}

particleGeometry.setAttribute('position', new THREE.BufferAttribute(activePositions, 3));
particleGeometry.setAttribute('color', new THREE.BufferAttribute(activeColors, 3));

// Particle Material
const particleMaterial = new THREE.PointsMaterial({
  size: 0.055,
  vertexColors: true,
  transparent: true,
  opacity: 0.85,
  blending: THREE.AdditiveBlending,
  depthWrite: false
});

const particleMesh = new THREE.Points(particleGeometry, particleMaterial);
scene.add(particleMesh);

// Adjust layout dynamically based on screen width (shift right on desktop)
function adjustLayout() {
  if (window.innerWidth > 1024) {
    particleMesh.position.x = 2.2;
    particleMesh.position.y = -0.2;
  } else {
    particleMesh.position.x = 0;
    particleMesh.position.y = 0;
  }
}
adjustLayout();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  adjustLayout();
});


// --- Morph Mechanism ---
const morphState = { progress: 0 };
let currentTargetPositions = spherePositions;

function morphTo(targetPositions) {
  currentTargetPositions = targetPositions;
  const sourcePositions = new Float32Array(particleGeometry.attributes.position.array);
  
  gsap.killTweensOf(morphState);
  morphState.progress = 0;
  
  gsap.to(morphState, {
    progress: 1,
    duration: 1.6,
    ease: "power3.inOut",
    onUpdate: () => {
      const posAttr = particleGeometry.attributes.position;
      const arr = posAttr.array;
      const progress = morphState.progress;
      for (let i = 0; i < arr.length; i++) {
        arr[i] = sourcePositions[i] + (targetPositions[i] - sourcePositions[i]) * progress;
      }
      posAttr.needsUpdate = true;
    }
  });
}

// --- Mouse Interaction ---
let mouseX = 0;
let mouseY = 0;
let targetX = 0;
let targetY = 0;

window.addEventListener('mousemove', (e) => {
  mouseX = (e.clientX / window.innerWidth) - 0.5;
  mouseY = (e.clientY / window.innerHeight) - 0.5;
});

// Render/Animate loop
function animate() {
  requestAnimationFrame(animate);
  
  // Inertia smoothing for mouse coordinates
  targetX += (mouseX - targetX) * 0.05;
  targetY += (mouseY - targetY) * 0.05;
  
  const time = Date.now() * 0.0003;
  
  // Rotate mesh gently with base time rotation + mouse offset
  particleMesh.rotation.y = time + targetX * 0.6;
  particleMesh.rotation.x = time * 0.4 + targetY * 0.6;
  
  renderer.render(scene, camera);
}
animate();


// --- 2. GSAP Animations & Interactions ---

// Glow Point Floating & Parallax
const glows = document.querySelectorAll(".glow-point");
glows.forEach((glow) => {
  // Float randomly
  gsap.to(glow, {
    x: "random(-100, 100)",
    y: "random(-100, 100)",
    duration: "random(6, 10)",
    repeat: -1,
    yoyo: true,
    ease: "sine.inOut"
  });
  
  // Scroll parallax
  gsap.to(glow, {
    y: "+=200",
    scrollTrigger: {
      trigger: glow.closest("section"),
      start: "top bottom",
      end: "bottom top",
      scrub: 1
    }
  });
});

// Pinned Services Showcase Timeline
const servicesSection = document.querySelector(".services-section");
const wrapper = document.querySelector(".services-wrapper");
const totalScroll = wrapper.scrollWidth - window.innerWidth;

const mainTl = gsap.timeline({
  scrollTrigger: {
    trigger: servicesSection,
    start: "top top",
    end: () => `+=${totalScroll}`,
    pin: true,
    scrub: 1,
    invalidateOnRefresh: true,
    onUpdate: (self) => {
      // Morph shape based on timeline progress
      const progress = self.progress;
      if (progress < 0.2) {
        if (currentTargetPositions !== spherePositions) {
          morphTo(spherePositions);
        }
      } else if (progress >= 0.2 && progress < 0.45) {
        if (currentTargetPositions !== cubePositions) {
          morphTo(cubePositions);
        }
      } else if (progress >= 0.45 && progress < 0.75) {
        if (currentTargetPositions !== torusPositions) {
          morphTo(torusPositions);
        }
      } else if (progress >= 0.75) {
        if (currentTargetPositions !== explodedPositions) {
          morphTo(explodedPositions);
        }
      }
    }
  }
});

// Scroll horizontally
mainTl.to(wrapper, {
  x: -totalScroll,
  ease: "none"
});

// Fade out Three.js canvas BEFOREServices Section unpins
// We animate opacity, scale, and blur on the canvas container in the final 10% scroll of the pinned timeline
mainTl.to("#canvas-container", {
  opacity: 0,
  scale: 0.75,
  filter: "blur(20px)",
  duration: 0.15
}, "-=0.15");


// Why Us card stagger fade-in
gsap.from(".why-us-card", {
  y: 100,
  opacity: 0,
  duration: 1.2,
  stagger: 0.25,
  ease: "power4.out",
  clearProps: "all",
  scrollTrigger: {
    trigger: ".why-us-grid",
    start: "top 85%"
  }
});

// Logo wall stagger
gsap.from(".client-logo", {
  opacity: 0,
  scale: 0.8,
  duration: 0.8,
  stagger: 0.15,
  ease: "power2.out",
  clearProps: "all",
  scrollTrigger: {
    trigger: ".logo-wall",
    start: "top 90%"
  }
});

// Contact section parallax
gsap.to(".parallax-bg", {
  y: "25%",
  ease: "none",
  scrollTrigger: {
    trigger: ".contact-section",
    start: "top bottom",
    end: "bottom top",
    scrub: true
  }
});

// Contact content & form reveal stagger
gsap.from(".contact-left h2, .contact-left p, .form-group, .submit-btn", {
  y: 50,
  opacity: 0,
  duration: 1,
  stagger: 0.15,
  ease: "power3.out",
  clearProps: "all",
  scrollTrigger: {
    trigger: ".contact-container",
    start: "top 80%"
  }
});

// Smooth scroll navigation with ScrollToPlugin
document.querySelectorAll('header nav a, footer .footer-links a, .logo, .cta-button').forEach(anchor => {
  anchor.addEventListener('click', function(e) {
    const href = this.getAttribute('href');
    if (href && href.startsWith('#')) {
      e.preventDefault();
      const target = document.querySelector(href);
      if (target) {
        gsap.to(window, {
          duration: 1.2,
          scrollTo: { y: target, autoKill: true },
          ease: "power3.inOut"
        });
      }
    }
  });
});

