/* ============================================
   STOMACH SUPPORT - CINEMATIC STORY VIDEO JS
   Handles transitions, animations, progress, particles, and controls.
   ============================================ */

document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const cinemaViewport = document.getElementById('cinemaViewport');
    const scenes = Array.from(document.querySelectorAll('.scene'));
    const progressFill = document.getElementById('progressFill');
    const sceneCounter = document.getElementById('sceneCounter');
    const playIndicator = document.getElementById('playIndicator');
    const playIcon = document.getElementById('playIcon');
    const controlsHint = document.getElementById('controlsHint');
    const particlesCanvas = document.getElementById('particlesCanvas');

    // State Variables
    let currentSceneIndex = 0;
    let isPlaying = true;
    let sceneStartTime = 0;
    let sceneElapsed = 0;
    let sceneDuration = 0;
    let animationFrameId = null;
    let activeTimeouts = [];
    let mouseMoveTimeout = null;

    // --- Particle System ---
    let particles = [];
    const ctx = particlesCanvas.getContext('2d');

    function resizeCanvas() {
        particlesCanvas.width = window.innerWidth;
        particlesCanvas.height = window.innerHeight;
    }

    class Particle {
        constructor() {
            this.reset(true);
        }

        reset(isInitial = false) {
            this.x = Math.random() * particlesCanvas.width;
            this.y = isInitial ? Math.random() * particlesCanvas.height : particlesCanvas.height + 20;
            this.size = Math.random() * 3 + 1;
            this.speedY = Math.random() * 0.4 + 0.1;
            this.speedX = Math.random() * 0.2 - 0.1;
            this.opacity = Math.random() * 0.5 + 0.1;
            this.maxOpacity = this.opacity;
            this.fadeSpeed = Math.random() * 0.005 + 0.002;
        }

        update() {
            this.y -= this.speedY;
            this.x += this.speedX;

            // Soft drift
            this.speedX += (Math.random() * 0.02 - 0.01);
            if (this.speedX > 0.3) this.speedX = 0.3;
            if (this.speedX < -0.3) this.speedX = -0.3;

            // Fade in/out near edges
            if (this.y < 100) {
                this.opacity -= 0.005;
            }

            if (this.y < 0 || this.opacity <= 0 || this.x < 0 || this.x > particlesCanvas.width) {
                this.reset();
            }
        }

        draw() {
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(0, 212, 170, ${this.opacity})`; // Primary color theme
            ctx.shadowBlur = this.size * 2;
            ctx.shadowColor = 'rgba(0, 212, 170, 0.4)';
            ctx.fill();
        }
    }

    function initParticles() {
        resizeCanvas();
        particles = [];
        const count = Math.min(60, Math.floor((window.innerWidth * window.innerHeight) / 25000));
        for (let i = 0; i < count; i++) {
            particles.push(new Particle());
        }
    }

    function animateParticles() {
        ctx.clearRect(0, 0, particlesCanvas.width, particlesCanvas.height);
        ctx.shadowBlur = 0; // Reset shadow blur for optimization
        
        particles.forEach(p => {
            p.update();
            p.draw();
        });
        
        requestAnimationFrame(animateParticles);
    }

    window.addEventListener('resize', resizeCanvas);
    initParticles();
    requestAnimationFrame(animateParticles);


    // --- Scene Transition & Animation System ---

    // Clear all timeouts running for animations
    function clearSceneTimeouts() {
        activeTimeouts.forEach(t => clearTimeout(t));
        activeTimeouts = [];
    }

    // Reset animations in a scene (remove .animate-in class)
    function resetSceneElements(sceneEl) {
        const animElements = sceneEl.querySelectorAll('.animate-element');
        animElements.forEach(el => {
            el.classList.remove('animate-in');
        });

        // Reset disease bars
        const bars = sceneEl.querySelectorAll('.disease-bar-fill');
        bars.forEach(bar => {
            bar.style.width = '0%';
        });

        // Reset stats numbers
        const stats = sceneEl.querySelectorAll('.stat-number');
        stats.forEach(stat => {
            stat.textContent = '0';
        });
    }

    // Trigger animations for a scene based on delay
    function triggerSceneAnimations(sceneEl) {
        const animElements = sceneEl.querySelectorAll('.animate-element');
        animElements.forEach(el => {
            const delay = parseInt(el.getAttribute('data-delay')) || 0;
            const t = setTimeout(() => {
                el.classList.add('animate-in');

                // If this is the diagnosis mock or contains progress bars, trigger them
                if (el.classList.contains('diagnosis-mock') || el.querySelector('.disease-bar-fill')) {
                    const bars = el.querySelectorAll('.disease-bar-fill');
                    bars.forEach(bar => {
                        const targetWidth = bar.getAttribute('style').match(/--fill:\s*(\d+)%/);
                        if (targetWidth && targetWidth[1]) {
                            bar.style.width = `${targetWidth[1]}%`;
                        }
                    });
                }

                // If this is the stats row, run count up
                if (el.classList.contains('stats-row') || el.querySelector('.stat-number')) {
                    const stats = el.querySelectorAll('.stat-number');
                    stats.forEach(stat => {
                        animateCountUp(stat);
                    });
                }
            }, delay);
            activeTimeouts.push(t);
        });
    }

    // Stat counting animation
    function animateCountUp(element) {
        const target = parseInt(element.getAttribute('data-target')) || 0;
        const duration = 2000; // 2 seconds count up
        const startTime = performance.now();

        function updateCount(currentTime) {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            
            // Ease out quad
            const easeProgress = progress * (2 - progress);
            const currentVal = Math.floor(easeProgress * target);
            
            element.textContent = target === 50 || target === 200 || target === 30 ? `+${currentVal}` : currentVal;

            if (progress < 1) {
                requestAnimationFrame(updateCount);
            } else {
                element.textContent = `+${target}`;
            }
        }
        requestAnimationFrame(updateCount);
    }

    // Activate a specific scene
    function activateScene(index) {
        if (index < 0 || index >= scenes.length) return;

        // Cancel existing progress frame
        if (animationFrameId) {
            cancelAnimationFrame(animationFrameId);
        }
        clearSceneTimeouts();

        // Handle old scene
        const previousActive = document.querySelector('.scene.active');
        if (previousActive) {
            previousActive.classList.remove('active');
            previousActive.classList.add('fade-out');
            const oldScene = previousActive;
            setTimeout(() => {
                oldScene.classList.remove('fade-out');
                resetSceneElements(oldScene);
            }, 1200);
        }

        // Set state
        currentSceneIndex = index;
        const currentScene = scenes[currentSceneIndex];
        
        // Reset and prepare new scene
        resetSceneElements(currentScene);
        currentScene.classList.add('active');

        // Update indicators
        sceneCounter.textContent = `${currentSceneIndex + 1} / ${scenes.length}`;
        
        // Duration setup
        sceneDuration = parseInt(currentScene.getAttribute('data-duration')) || 8000;
        sceneElapsed = 0;
        sceneStartTime = performance.now();

        // Trigger animations
        triggerSceneAnimations(currentScene);

        // Start progress tick
        if (isPlaying) {
            animationFrameId = requestAnimationFrame(tickProgress);
        } else {
            updateProgressBar(0);
        }
    }

    // Progress tick function
    function tickProgress(currentTime) {
        if (!isPlaying) return;

        if (!sceneStartTime) {
            sceneStartTime = currentTime - sceneElapsed;
        }

        sceneElapsed = currentTime - sceneStartTime;
        const progressPercent = Math.min((sceneElapsed / sceneDuration) * 100, 100);

        updateProgressBar(progressPercent);

        if (sceneElapsed < sceneDuration) {
            animationFrameId = requestAnimationFrame(tickProgress);
        } else {
            // Next scene
            if (currentSceneIndex < scenes.length - 1) {
                activateScene(currentSceneIndex + 1);
            } else {
                // Loop or stop at end. We will pause at the last scene
                isPlaying = false;
                showPlayIndicator(false);
                updateProgressBar(100);
            }
        }
    }

    function updateProgressBar(percent) {
        progressFill.style.width = `${percent}%`;
    }

    // Play and Pause Toggle
    function togglePlay() {
        if (isPlaying) {
            // Pause
            isPlaying = false;
            if (animationFrameId) {
                cancelAnimationFrame(animationFrameId);
            }
            showPlayIndicator(false);
        } else {
            // Play
            isPlaying = true;
            sceneStartTime = performance.now() - sceneElapsed;
            showPlayIndicator(true);
            animationFrameId = requestAnimationFrame(tickProgress);
        }
    }

    function showPlayIndicator(playState) {
        // Update SVG icon path
        if (playState) {
            // Play icon (or pause sign indicator showing we played)
            playIcon.innerHTML = '<path d="M8 5v14l11-7z" />';
        } else {
            // Pause icon
            playIcon.innerHTML = '<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />';
        }
        
        playIndicator.classList.remove('show');
        void playIndicator.offsetWidth; // Trigger reflow to restart animation
        playIndicator.classList.add('show');
    }

    // Navigation Controls
    function nextScene() {
        if (currentSceneIndex < scenes.length - 1) {
            activateScene(currentSceneIndex + 1);
        }
    }

    function prevScene() {
        if (currentSceneIndex > 0) {
            activateScene(currentSceneIndex - 1);
        }
    }

    // --- Keyboard Shortcuts ---
    document.addEventListener('keydown', (e) => {
        if (e.code === 'Space') {
            e.preventDefault();
            togglePlay();
        } else if (e.code === 'ArrowRight') {
            e.preventDefault();
            nextScene();
        } else if (e.code === 'ArrowLeft') {
            e.preventDefault();
            prevScene();
        } else if (e.code === 'KeyF') {
            // Toggle Fullscreen
            e.preventDefault();
            if (!document.fullscreenElement) {
                document.documentElement.requestFullscreen().catch(err => {
                    console.log(`Error enabling fullscreen: ${err.message}`);
                });
            } else {
                document.exitFullscreen();
            }
        }
    });

    // --- Mouse Move UI visibility ---
    // Since we hide cursor, show elements and cursor on mouse move, then hide after 3 seconds of inactivity
    document.addEventListener('mousemove', () => {
        document.body.style.cursor = 'default';
        sceneCounter.classList.add('visible');
        controlsHint.style.opacity = '1';

        clearTimeout(mouseMoveTimeout);
        mouseMoveTimeout = setTimeout(() => {
            document.body.style.cursor = 'none';
            sceneCounter.classList.remove('visible');
            controlsHint.style.opacity = '0';
        }, 3000);
    });

    // Tap to pause/play (for tablets/mobiles or simple clicking)
    cinemaViewport.addEventListener('click', (e) => {
        // Don't trigger play/pause if clicking on interactive CTA buttons or doctors
        if (e.target.closest('a') || e.target.closest('button')) {
            return;
        }
        togglePlay();
    });

    // Initialize first scene
    activateScene(0);
});
