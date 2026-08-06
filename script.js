/**
 * AccessiFix — Interactive Engine
 * Inspired by Busy Bar (Landingfolio) & Teenage Engineering
 */

document.addEventListener('DOMContentLoaded', () => {
    // ═══════════════════════════════════════════════════════════
    // 1. TACTILE AUDIO ENGINE (Web Audio API Synthesizer)
    // ═══════════════════════════════════════════════════════════
    let audioCtx = null;
    let sfxEnabled = true;

    function initAudio() {
        if (!audioCtx) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (AudioContext) audioCtx = new AudioContext();
        }
    }

    function playTactileClick(type = 'click') {
        if (!sfxEnabled) return;
        try {
            initAudio();
            if (!audioCtx) return;
            if (audioCtx.state === 'suspended') audioCtx.resume();

            const now = audioCtx.currentTime;
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();

            if (type === 'click') {
                // Short crisp mechanical thud
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(800, now);
                osc.frequency.exponentialRampToValueAtTime(120, now + 0.03);
                gain.gain.setValueAtTime(0.2, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
                osc.connect(gain);
                gain.connect(audioCtx.destination);
                osc.start(now);
                osc.stop(now + 0.03);
            } else if (type === 'beep') {
                // High-tech terminal beep
                osc.type = 'sine';
                osc.frequency.setValueAtTime(1400, now);
                gain.gain.setValueAtTime(0.12, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
                osc.connect(gain);
                gain.connect(audioCtx.destination);
                osc.start(now);
                osc.stop(now + 0.08);
            } else if (type === 'success') {
                // Remediate success chime
                const osc2 = audioCtx.createOscillator();
                const gain2 = audioCtx.createGain();
                osc.type = 'sine';
                osc2.type = 'sine';
                osc.frequency.setValueAtTime(523.25, now); // C5
                osc2.frequency.setValueAtTime(659.25, now + 0.06); // E5
                gain.gain.setValueAtTime(0.15, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
                gain2.gain.setValueAtTime(0.15, now + 0.06);
                gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

                osc.connect(gain);
                gain.connect(audioCtx.destination);
                osc2.connect(gain2);
                gain2.connect(audioCtx.destination);

                osc.start(now);
                osc.stop(now + 0.2);
                osc2.start(now + 0.06);
                osc2.stop(now + 0.26);
            }
        } catch (e) {
            // Audio context not allowed before user gesture
        }
    }

    // SFX Toggle Button
    const soundToggle = document.getElementById('sound-toggle');
    const soundIcon = document.getElementById('sound-icon');
    const soundLabel = soundToggle ? soundToggle.querySelector('.sound-label') : null;

    if (soundToggle) {
        soundToggle.addEventListener('click', () => {
            sfxEnabled = !sfxEnabled;
            if (sfxEnabled) {
                soundIcon.className = 'ph ph-speaker-high';
                if (soundLabel) soundLabel.textContent = 'SFX: ON';
                playTactileClick('beep');
            } else {
                soundIcon.className = 'ph ph-speaker-slash';
                if (soundLabel) soundLabel.textContent = 'SFX: OFF';
            }
        });
    }

    // Attach click sound to all buttons with .btn-tactile or .btn-ctrl
    document.querySelectorAll('.btn-tactile, .btn-ctrl, .pg-tab, .theme-pill, .color-dot, .btn-switch').forEach(el => {
        el.addEventListener('click', () => playTactileClick('click'));
    });

    // ═══════════════════════════════════════════
    // 2. SIGNATURE INTERACTIVE LED PIXEL MATRIX
    // ═══════════════════════════════════════════
    const canvas = document.getElementById('pixel-canvas');
    if (canvas) {
        const ctx = canvas.getContext('2d');
        const rows = 12;
        const cols = 85;
        let ledColor = '#FF5500';
        let currentText = '⚡ ACCESSIFIX READY // 100% WCAG 2.2 AA COMPLIANT';
        let animMode = 'marquee';
        let scrollOffset = 0;
        let animFrameId = null;

        // Custom 5x7 Dot-Matrix Font Definitions
        const FONT_MAP = {
            'A': [0x1E, 0x05, 0x05, 0x05, 0x1E],
            'B': [0x1F, 0x15, 0x15, 0x15, 0x0A],
            'C': [0x0E, 0x11, 0x11, 0x11, 0x0A],
            'D': [0x1F, 0x11, 0x11, 0x11, 0x0E],
            'E': [0x1F, 0x15, 0x15, 0x15, 0x11],
            'F': [0x1F, 0x05, 0x05, 0x05, 0x01],
            'G': [0x0E, 0x11, 0x15, 0x15, 0x1D],
            'H': [0x1F, 0x04, 0x04, 0x04, 0x1F],
            'I': [0x11, 0x11, 0x1F, 0x11, 0x11],
            'J': [0x08, 0x10, 0x10, 0x10, 0x0F],
            'K': [0x1F, 0x04, 0x0A, 0x11, 0x00],
            'L': [0x1F, 0x10, 0x10, 0x10, 0x10],
            'M': [0x1F, 0x02, 0x0C, 0x02, 0x1F],
            'N': [0x1F, 0x02, 0x04, 0x08, 0x1F],
            'O': [0x0E, 0x11, 0x11, 0x11, 0x0E],
            'P': [0x1F, 0x05, 0x05, 0x05, 0x02],
            'Q': [0x0E, 0x11, 0x15, 0x09, 0x16],
            'R': [0x1F, 0x05, 0x05, 0x0D, 0x12],
            'S': [0x12, 0x15, 0x15, 0x15, 0x09],
            'T': [0x01, 0x01, 0x1F, 0x01, 0x01],
            'U': [0x0F, 0x10, 0x10, 0x10, 0x0F],
            'V': [0x07, 0x08, 0x10, 0x08, 0x07],
            'W': [0x1F, 0x10, 0x0C, 0x10, 0x1F],
            'X': [0x11, 0x0A, 0x04, 0x0A, 0x11],
            'Y': [0x01, 0x02, 0x1C, 0x02, 0x01],
            'Z': [0x11, 0x13, 0x15, 0x19, 0x11],
            '0': [0x0E, 0x19, 0x15, 0x13, 0x0E],
            '1': [0x00, 0x12, 0x1F, 0x10, 0x00],
            '2': [0x12, 0x19, 0x15, 0x13, 0x12],
            '3': [0x11, 0x15, 0x15, 0x15, 0x0A],
            '4': [0x07, 0x04, 0x04, 0x1F, 0x04],
            '5': [0x17, 0x15, 0x15, 0x15, 0x09],
            '6': [0x0E, 0x15, 0x15, 0x15, 0x08],
            '7': [0x01, 0x1D, 0x05, 0x03, 0x01],
            '8': [0x0A, 0x15, 0x15, 0x15, 0x0A],
            '9': [0x02, 0x15, 0x15, 0x15, 0x0E],
            ' ': [0x00, 0x00, 0x00, 0x00, 0x00],
            '-': [0x04, 0x04, 0x04, 0x04, 0x04],
            '.': [0x00, 0x10, 0x10, 0x00, 0x00],
            ':': [0x00, 0x0A, 0x0A, 0x00, 0x00],
            '/': [0x10, 0x08, 0x04, 0x02, 0x01],
            '%': [0x12, 0x09, 0x04, 0x12, 0x09],
            '#': [0x14, 0x3E, 0x14, 0x3E, 0x14],
            '⚡': [0x06, 0x0C, 0x1F, 0x03, 0x06],
            '🛡': [0x0E, 0x1F, 0x1F, 0x1F, 0x0E],
            '✨': [0x04, 0x0E, 0x1F, 0x0E, 0x04]
        };

        // Convert string to 2D boolean pixel matrix
        function stringToMatrix(str) {
            const matrix = [];
            for (let r = 0; r < 7; r++) matrix.push([]);

            const upperStr = str.toUpperCase();
            for (let i = 0; i < upperStr.length; i++) {
                const ch = upperStr[i];
                const charCols = FONT_MAP[ch] || FONT_MAP[' '];
                for (let c = 0; c < charCols.length; c++) {
                    const byte = charCols[c];
                    for (let r = 0; r < 7; r++) {
                        matrix[r].push((byte & (1 << r)) !== 0);
                    }
                }
                // 1 blank spacer column between chars
                for (let r = 0; r < 7; r++) matrix[r].push(false);
            }
            return matrix;
        }

        function drawLEDMatrix() {
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            const dotSize = 4.5;
            const dotGap = 7.8;
            const offsetX = 16;
            const offsetY = 14;

            const textMatrix = stringToMatrix(currentText);
            const totalTextWidth = textMatrix[0].length;

            if (animMode === 'marquee') {
                scrollOffset += 0.75;
                if (scrollOffset > totalTextWidth + cols) {
                    scrollOffset = -cols;
                }
            }

            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    const x = offsetX + c * dotGap;
                    const y = offsetY + r * dotGap;

                    let isOn = false;

                    if (r >= 2 && r < 9) {
                        const charRow = r - 2;
                        const charCol = Math.floor(c + scrollOffset);

                        if (charCol >= 0 && charCol < totalTextWidth) {
                            isOn = textMatrix[charRow][charCol];
                        }
                    }

                    if (animMode === 'matrix' && Math.random() < 0.05) {
                        isOn = true;
                    }

                    ctx.beginPath();
                    ctx.arc(x, y, dotSize / 2, 0, Math.PI * 2);

                    if (isOn) {
                        ctx.fillStyle = ledColor;
                        ctx.shadowColor = ledColor;
                        ctx.shadowBlur = 8;
                        ctx.fill();
                        ctx.shadowBlur = 0; // reset for next
                    } else {
                        ctx.fillStyle = '#1A1816';
                        ctx.fill();
                    }
                }
            }

            animFrameId = requestAnimationFrame(drawLEDMatrix);
        }

        drawLEDMatrix();

        // Preset Button Handlers
        const presets = {
            ready: {
                text: '⚡ ACCESSIFIX READY // 100% WCAG 2.2 AA COMPLIANT',
                mode: 'MODE: IDLE_MONITORING',
                score: 'SCORE: 100/100',
                rule: 'WCAG 2.2 AA'
            },
            auditing: {
                text: '🔍 AUDITING 42 COMPONENTS // AST PARSE IN PROGRESS...',
                mode: 'MODE: DEEP_SCAN',
                score: 'SCORE: 72/100',
                rule: '42 VIOLATIONS'
            },
            fixing: {
                text: '🤖 AI REMEDIATING: COLOR CONTRAST + ARIA ATTRIBUTES',
                mode: 'MODE: NEURAL_FIX',
                score: 'CALCULATING LUMA...',
                rule: 'AST PATCHING'
            },
            passed: {
                text: '🛡️ ALL 87 A11Y TESTS PASSED // 0 REGRESSIONS DETECTED',
                mode: 'MODE: VERIFIED',
                score: 'SCORE: 100/100',
                rule: 'PASSED'
            },
            pr: {
                text: '✨ OPENED PULL REQUEST #142: "fix(a11y): remediate all"',
                mode: 'MODE: PR_CREATED',
                score: 'BRANCH: a11y-fix',
                rule: 'READY TO MERGE'
            }
        };

        const presetButtons = document.querySelectorAll('.btn-ctrl');
        const modeLabel = document.getElementById('led-current-mode');
        const scorePill = document.getElementById('led-score-pill');
        const rulePill = document.getElementById('led-rule-pill');

        presetButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                presetButtons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                const key = btn.getAttribute('data-preset');
                if (presets[key]) {
                    currentText = presets[key].text;
                    scrollOffset = -10;
                    if (modeLabel) modeLabel.textContent = presets[key].mode;
                    if (scorePill) scorePill.textContent = presets[key].score;
                    if (rulePill) rulePill.textContent = presets[key].rule;
                }
            });
        });

        // Custom Input Handler
        const customInput = document.getElementById('custom-led-input');
        const sendLedBtn = document.getElementById('send-led-btn');

        function pushCustomText() {
            if (customInput && customInput.value.trim()) {
                currentText = '⚡ ' + customInput.value.trim().toUpperCase();
                scrollOffset = -10;
                presetButtons.forEach(b => b.classList.remove('active'));
                playTactileClick('beep');
            }
        }

        if (sendLedBtn) sendLedBtn.addEventListener('click', pushCustomText);
        if (customInput) {
            customInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') pushCustomText();
            });
        }

        // LED Color Picker
        const colorDots = document.querySelectorAll('.color-dot');
        colorDots.forEach(dot => {
            dot.addEventListener('click', () => {
                colorDots.forEach(d => d.classList.remove('active'));
                dot.classList.add('active');
                ledColor = dot.getAttribute('data-color') || '#FF5500';
            });
        });

        // Animation Mode Switcher
        const animButtons = document.querySelectorAll('.btn-switch');
        animButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                animButtons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                animMode = btn.getAttribute('data-anim') || 'marquee';
            });
        });
    }

    // ═══════════════════════════════════════════
    // 3. INTERACTIVE REMEDIATION PLAYGROUND
    // ═══════════════════════════════════════════
    const SCENARIOS = {
        contrast: {
            brokenHtml: `
                <div class="demo-card">
                    <p class="demo-text-bad">Subscribed users receive weekly reports.</p>
                    <button class="demo-btn-bad"><i class="ph ph-trash"></i></button>
                </div>
                <div class="preview-badge-status" id="preview-badge">
                    <i class="ph ph-warning-circle"></i>
                    <span>Contrast Ratio: 2.14:1 (Fails WCAG 4.5:1 requirement)</span>
                </div>
            `,
            fixedHtml: `
                <div class="demo-card">
                    <p class="demo-text-good">Subscribed users receive weekly reports.</p>
                    <button class="demo-btn-good"><i class="ph ph-trash"></i></button>
                </div>
                <div class="preview-badge-status good" id="preview-badge">
                    <i class="ph ph-check-circle"></i>
                    <span>Contrast Ratio: 4.82:1 (Passed WCAG 2.2 AA)</span>
                </div>
            `,
            diff: `
<div class="diff-line del"><span class="diff-prefix">-</span>  color: #8E8E93; /* 2.14:1 ratio */</div>
<div class="diff-line add"><span class="diff-prefix">+</span>  color: #4A4A52; /* 4.82:1 ratio (AA Valid) */</div>
<div class="diff-line del"><span class="diff-prefix">-</span>  <button class="btn-icon"><TrashIcon /></button></div>
<div class="diff-line add"><span class="diff-prefix">+</span>  <button class="btn-icon" aria-label="Delete subscription"><TrashIcon /></button></div>
            `,
            rootCause: `Foreground color <code>#8E8E93</code> on background <code>#FFFFFF</code> yields a 2.14:1 contrast ratio, failing WCAG 2.2 Success Criterion 1.4.3.`,
            engineeringFix: `Calculated perceptual luminance curve preserving brand hue while boosting contrast to <strong>4.82:1</strong> (<code>#4A4A52</code>). Added <code>aria-label</code> for screen reader clarity.`,
            verification: `Automated axe-core scan confirms 0 violations remain. Zero layout shift.`,
            wcagLink: `https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html`
        },
        'button-name': {
            brokenHtml: `
                <div class="demo-card">
                    <span>Search Repository</span>
                    <button class="demo-btn-bad"><i class="ph ph-magnifying-glass"></i></button>
                </div>
                <div class="preview-badge-status" id="preview-badge">
                    <i class="ph ph-warning-circle"></i>
                    <span>Error: &lt;button&gt; has no accessible name (WCAG 4.1.2)</span>
                </div>
            `,
            fixedHtml: `
                <div class="demo-card">
                    <span>Search Repository</span>
                    <button class="demo-btn-good" aria-label="Search repositories"><i class="ph ph-magnifying-glass"></i></button>
                </div>
                <div class="preview-badge-status good" id="preview-badge">
                    <i class="ph ph-check-circle"></i>
                    <span>Accessible name computed: "Search repositories"</span>
                </div>
            `,
            diff: `
<div class="diff-line del"><span class="diff-prefix">-</span>  <button className="icon-btn"><SearchIcon /></button></div>
<div class="diff-line add"><span class="diff-prefix">+</span>  <button className="icon-btn" aria-label="Search repositories"><SearchIcon /></button></div>
            `,
            rootCause: `Icon-only button contains SVG with no text node or ARIA attribute. Screen readers announce only "button" with no context.`,
            engineeringFix: `Injected computed semantic <code>aria-label="Search repositories"</code> derived from surrounding context and component props.`,
            verification: `Screen reader tree inspection confirms accessible name is announced clearly on focus.`,
            wcagLink: `https://www.w3.org/WAI/WCAG22/Understanding/name-role-value.html`
        },
        'keyboard-nav': {
            brokenHtml: `
                <div class="demo-card" style="display:flex; gap:8px;">
                    <div style="padding:6px 12px; background:#eee; cursor:pointer;" onclick="alert('clicked')">Custom Div Button</div>
                </div>
                <div class="preview-badge-status" id="preview-badge">
                    <i class="ph ph-warning-circle"></i>
                    <span>Error: Non-focusable element with onClick handler (WCAG 2.1.1)</span>
                </div>
            `,
            fixedHtml: `
                <div class="demo-card" style="display:flex; gap:8px;">
                    <button class="btn-tactile btn-sm btn-accent" style="padding:6px 12px;">Accessible Button</button>
                </div>
                <div class="preview-badge-status good" id="preview-badge">
                    <i class="ph ph-check-circle"></i>
                    <span>Keyboard reachable via Tab & actionable with Enter/Space</span>
                </div>
            `,
            diff: `
<div class="diff-line del"><span class="diff-prefix">-</span>  <div onClick={handleClick}>Custom Div Button</div></div>
<div class="diff-line add"><span class="diff-prefix">+</span>  <button type="button" onClick={handleClick}>Accessible Button</button></div>
            `,
            rootCause: `Interactive action bound to a generic <code>&lt;div&gt;</code> without <code>tabindex</code> or keyboard event listeners.`,
            engineeringFix: `Transformed element to native semantic <code>&lt;button&gt;</code>, gaining native browser focus management and space/enter triggering.`,
            verification: `Automated keyboard simulation confirms focusability and keypress execution.`,
            wcagLink: `https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html`
        },
        'target-size': {
            brokenHtml: `
                <div class="demo-card" style="justify-content:center;">
                    <button style="width:14px; height:14px; font-size:10px; background:#ddd; border:none; cursor:pointer;">×</button>
                </div>
                <div class="preview-badge-status" id="preview-badge">
                    <i class="ph ph-warning-circle"></i>
                    <span>Error: Touch target size 14x14px is less than 24x24px (WCAG 2.2 2.5.8)</span>
                </div>
            `,
            fixedHtml: `
                <div class="demo-card" style="justify-content:center;">
                    <button class="demo-btn-good" style="min-width:28px; min-height:28px;">×</button>
                </div>
                <div class="preview-badge-status good" id="preview-badge">
                    <i class="ph ph-check-circle"></i>
                    <span>Target size 28x28px meets WCAG 2.2 Minimum (2.5.8)</span>
                </div>
            `,
            diff: `
<div class="diff-line del"><span class="diff-prefix">-</span>  width: 14px; height: 14px;</div>
<div class="diff-line add"><span class="diff-prefix">+</span>  min-width: 28px; min-height: 28px; /* WCAG 2.2 2.5.8 compliant */</div>
            `,
            rootCause: `Interactive target bounding box is under the 24x24 CSS pixel threshold introduced in WCAG 2.2.`,
            engineeringFix: `Expanded interactive hit area to 28x28px while preserving compact visual icon scaling.`,
            verification: `Bounding box geometry passes WCAG 2.2 target size validation.`,
            wcagLink: `https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html`
        }
    };

    let activeScenarioKey = 'contrast';
    let isRemediated = false;

    const previewStage = document.getElementById('preview-stage');
    const codeDiffContent = document.getElementById('code-diff-content');
    const aiRootCause = document.getElementById('ai-root-cause');
    const aiEngineeringFix = document.getElementById('ai-engineering-fix');
    const aiVerification = document.getElementById('ai-verification');
    const toggleRemediated = document.getElementById('toggle-remediated');
    const previewStateLabel = document.getElementById('preview-state-label');
    const runAiFixBtn = document.getElementById('run-ai-fix-btn');
    const pgTabs = document.querySelectorAll('.pg-tab');

    function renderScenario() {
        const data = SCENARIOS[activeScenarioKey];
        if (!data) return;

        if (previewStage) {
            previewStage.innerHTML = isRemediated ? data.fixedHtml : data.brokenHtml;
        }

        if (codeDiffContent) {
            codeDiffContent.innerHTML = data.diff.trim();
        }

        if (aiRootCause) aiRootCause.innerHTML = data.rootCause;
        if (aiEngineeringFix) aiEngineeringFix.innerHTML = data.engineeringFix;
        if (aiVerification) aiVerification.innerHTML = data.verification;

        if (previewStateLabel) {
            previewStateLabel.textContent = isRemediated ? 'STATE: REMEDIATED' : 'STATE: BROKEN';
            previewStateLabel.style.color = isRemediated ? 'var(--mint-green)' : 'var(--danger-red)';
        }

        if (toggleRemediated) {
            if (isRemediated) {
                toggleRemediated.classList.add('active');
            } else {
                toggleRemediated.classList.remove('active');
            }
        }
    }

    renderScenario();

    // Tab Switching
    pgTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            pgTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            activeScenarioKey = tab.getAttribute('data-scenario') || 'contrast';
            isRemediated = false;
            renderScenario();
        });
    });

    // Toggle Switch
    if (toggleRemediated) {
        toggleRemediated.addEventListener('click', () => {
            isRemediated = !isRemediated;
            renderScenario();
            playTactileClick(isRemediated ? 'success' : 'click');
        });
    }

    // Run AI Fix Magic Wand Button
    if (runAiFixBtn) {
        runAiFixBtn.addEventListener('click', () => {
            runAiFixBtn.classList.add('loading');
            runAiFixBtn.innerHTML = `<i class="ph ph-spinner ph-spin"></i> <span>REMEDIATING...</span>`;
            playTactileClick('beep');

            setTimeout(() => {
                isRemediated = true;
                renderScenario();
                runAiFixBtn.classList.remove('loading');
                runAiFixBtn.innerHTML = `<i class="ph ph-magic-wand"></i> <span>RUN AI REMEDIATION</span>`;
                playTactileClick('success');
            }, 700);
        });
    }

    // Copy Diff Button
    const copyDiffBtn = document.getElementById('copy-diff-btn');
    if (copyDiffBtn) {
        copyDiffBtn.addEventListener('click', () => {
            const data = SCENARIOS[activeScenarioKey];
            if (data) {
                const cleanText = data.diff.replace(/<[^>]*>/g, '').trim();
                navigator.clipboard.writeText(cleanText).then(() => {
                    copyDiffBtn.innerHTML = `<i class="ph ph-check"></i> Copied!`;
                    playTactileClick('beep');
                    setTimeout(() => {
                        copyDiffBtn.innerHTML = `<i class="ph ph-copy"></i> Copy Diff`;
                    }, 2000);
                });
            }
        });
    }

    // ═══════════════════════════════════════════
    // 4. WCAG ROTARY CONFORMANCE DIAL
    // ═══════════════════════════════════════════
    const wcagDial = document.getElementById('wcag-dial');
    const dialWcagVal = document.getElementById('dial-wcag-val');
    const dialTicks = document.querySelectorAll('.dial-ticks .tick');
    const levels = ['A', 'AA', 'AAA'];
    let currentDialIdx = 1; // Default AA

    function updateDial() {
        const angles = [-45, 0, 45];
        if (wcagDial) {
            wcagDial.style.transform = `rotate(${angles[currentDialIdx]}deg)`;
        }
        if (dialWcagVal) {
            dialWcagVal.textContent = levels[currentDialIdx];
        }
        dialTicks.forEach((tick, idx) => {
            if (idx === currentDialIdx) {
                tick.classList.add('active');
            } else {
                tick.classList.remove('active');
            }
        });
    }

    if (wcagDial) {
        wcagDial.addEventListener('click', () => {
            currentDialIdx = (currentDialIdx + 1) % levels.length;
            updateDial();
            playTactileClick('click');
        });
    }

    dialTicks.forEach((tick, idx) => {
        tick.addEventListener('click', () => {
            currentDialIdx = idx;
            updateDial();
            playTactileClick('click');
        });
    });

    // ═══════════════════════════════════════════
    // 5. THEME SWITCHER (Dark / Cream Studio / Amber)
    // ═══════════════════════════════════════════
    const themePills = document.querySelectorAll('.theme-pill');
    const body = document.body;

    function applyTheme(themeName) {
        body.classList.remove('theme-dark', 'theme-light', 'theme-amber');
        body.classList.add(`theme-${themeName}`);

        themePills.forEach(pill => {
            if (pill.getAttribute('data-theme-val') === themeName) {
                pill.classList.add('active');
            } else {
                pill.classList.remove('active');
            }
        });
        localStorage.setItem('accessifix-theme', themeName);
    }

    themePills.forEach(pill => {
        pill.addEventListener('click', () => {
            const t = pill.getAttribute('data-theme-val');
            applyTheme(t);
        });
    });

    const savedTheme = localStorage.getItem('accessifix-theme');
    if (savedTheme) applyTheme(savedTheme);

    // ═══════════════════════════════════════════
    // 6. SCROLL ANIMATIONS (IntersectionObserver)
    // ═══════════════════════════════════════════
    const animatedElements = document.querySelectorAll('.animate-on-scroll');
    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                }
            });
        }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

        animatedElements.forEach(el => observer.observe(el));
    } else {
        animatedElements.forEach(el => el.classList.add('visible'));
    }

    // ═══════════════════════════════════════════
    // 7. MOBILE MENU
    // ═══════════════════════════════════════════
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const navLinks = document.getElementById('nav-links');

    if (mobileMenuBtn && navLinks) {
        mobileMenuBtn.addEventListener('click', () => {
            const isOpen = navLinks.style.display === 'flex';
            navLinks.style.display = isOpen ? 'none' : 'flex';
            if (!isOpen) {
                navLinks.style.flexDirection = 'column';
                navLinks.style.position = 'absolute';
                navLinks.style.top = '100%';
                navLinks.style.left = '0';
                navLinks.style.right = '0';
                navLinks.style.background = 'var(--bg-surface)';
                navLinks.style.padding = '20px';
                navLinks.style.borderBottom = '1px solid var(--border-subtle)';
            }
        });
    }
});
