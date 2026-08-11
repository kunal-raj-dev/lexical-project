const API_BASE_URL = window.API_BASE_URL || (window.location.origin.startsWith('http') && window.location.port === '8000' ? window.location.origin : 'http://127.0.0.1:8000');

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
                    if (entry.target.querySelector('.counter-num')) {
                        startCounters();
                    }
                }
            });
        }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

        animatedElements.forEach(el => observer.observe(el));
    } else {
        animatedElements.forEach(el => el.classList.add('visible'));
        startCounters();
    }

    // ═══════════════════════════════════════════
    // 6.1 ANIMATED COUNTERS (Bento Matrix)
    // ═══════════════════════════════════════════
    const counterElements = document.querySelectorAll('.counter-num');
    let countersStarted = false;

    function startCounters() {
        if (countersStarted) return;
        countersStarted = true;
        counterElements.forEach(counter => {
            const target = parseFloat(counter.getAttribute('data-target'));
            if (isNaN(target)) return;
            let current = 0;
            const duration = 1200;
            const steps = 30;
            const increment = target / steps;
            const intervalTime = duration / steps;

            const timer = setInterval(() => {
                current += increment;
                if (current >= target) {
                    current = target;
                    clearInterval(timer);
                }
                counter.textContent = current % 1 === 0 ? current.toFixed(0) : current.toFixed(1);
            }, intervalTime);
        });
    }

    // ═══════════════════════════════════════════
    // 6.2 SCREEN READER VOICE SIMULATOR
    // ═══════════════════════════════════════════
    const btnPlayVoice = document.getElementById('btn-play-voice');
    const voicePlayIcon = document.getElementById('voice-play-icon');
    const voiceTranscriptText = document.getElementById('voice-transcript-text');
    const waveBarsContainer = document.getElementById('wave-bars');

    const voiceTexts = [
        '"Button: Submit Order"',
        '"Navigation: Main Menu, 5 items"',
        '"Image: Product photo, running shoes"',
        '"Heading level 2: Your Cart"',
        '"Link: Learn more about accessibility"'
    ];

    if (btnPlayVoice) {
        btnPlayVoice.addEventListener('click', () => {
            const text = voiceTexts[Math.floor(Math.random() * voiceTexts.length)];
            if (voiceTranscriptText) voiceTranscriptText.textContent = text;

            if ('speechSynthesis' in window) {
                const utterance = new SpeechSynthesisUtterance(text.replace(/"/g, ''));
                utterance.rate = 0.95;

                utterance.onstart = () => {
                    if (waveBarsContainer) waveBarsContainer.style.filter = 'drop-shadow(0 0 8px var(--orange-bright))';
                    if (voicePlayIcon) voicePlayIcon.className = 'ph ph-stop';
                };
                utterance.onend = () => {
                    if (waveBarsContainer) waveBarsContainer.style.filter = 'none';
                    if (voicePlayIcon) voicePlayIcon.className = 'ph ph-play';
                };
                utterance.onerror = () => {
                    if (waveBarsContainer) waveBarsContainer.style.filter = 'none';
                    if (voicePlayIcon) voicePlayIcon.className = 'ph ph-play';
                };

                window.speechSynthesis.cancel();
                window.speechSynthesis.speak(utterance);
            }
            playTactileClick('beep');
        });
    }

    // ═══════════════════════════════════════════
    // 6.3 PRICING BILLING SWITCHER
    // ═══════════════════════════════════════════
    const billingToggle = document.getElementById('billing-toggle');
    const billingLabel = document.getElementById('billing-label');
    const pricePro = document.getElementById('price-pro');
    const priceEnterprise = document.getElementById('price-enterprise');
    const priceProPeriod = document.getElementById('price-pro-period');
    const priceEntPeriod = document.getElementById('price-ent-period');
    let isAnnual = true;

    if (billingToggle) {
        billingToggle.addEventListener('click', () => {
            isAnnual = !isAnnual;
            if (isAnnual) {
                if (pricePro) pricePro.textContent = '$79';
                if (priceEnterprise) priceEnterprise.textContent = '$249';
                if (priceProPeriod) priceProPeriod.textContent = '/mo (annual)';
                if (priceEntPeriod) priceEntPeriod.textContent = '/mo (annual)';
                if (billingLabel) billingLabel.textContent = 'Switch to Monthly';
            } else {
                if (pricePro) pricePro.textContent = '$99';
                if (priceEnterprise) priceEnterprise.textContent = '$299';
                if (priceProPeriod) priceProPeriod.textContent = '/mo';
                if (priceEntPeriod) priceEntPeriod.textContent = '/mo';
                if (billingLabel) billingLabel.textContent = 'Switch to Annual (Save 20%)';
            }
            playTactileClick('click');
        });
    }

    // ═══════════════════════════════════════════
    // 6.4 FAQ ACCORDION
    // ═══════════════════════════════════════════
    const faqItems = document.querySelectorAll('.faq-item');
    faqItems.forEach(item => {
        item.addEventListener('toggle', () => {
            if (item.open) {
                faqItems.forEach(other => {
                    if (other !== item && other.open) other.open = false;
                });
                playTactileClick('click');
            }
        });
    });

    // ═══════════════════════════════════════════
    // 6.5 DOM INSPECTOR BUTTON
    // ═══════════════════════════════════════════
    const inspectDomBtn = document.getElementById('inspect-dom-btn');
    if (inspectDomBtn) {
        inspectDomBtn.addEventListener('click', () => {
            const stage = document.getElementById('preview-stage');
            if (stage) {
                const snippet = stage.innerHTML.trim();
                alert(`[AccessiFix DOM Inspector]\n\nCurrently Rendered Component HTML:\n\n${snippet}`);
            }
            playTactileClick('beep');
        });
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

// ═══════════════════════════════════════════
// 8. LIVE ACCESSIFIX API INTEGRATION
// ═══════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
    const scanInput = document.getElementById('live-scan-url');
    const scanBtn = document.getElementById('run-live-scan-btn');
    const tabsContainer = document.getElementById('dynamic-cluster-tabs');
    const generateFixBtn = document.getElementById('run-ai-fix-btn');
    const simulateBtn = document.getElementById('run-simulation-btn');
    
    const previewStage = document.getElementById('preview-stage');
    const codeDiffContent = document.getElementById('code-diff-content');
    
    // AI Reasoning elements
    const rootCauseElem = document.getElementById('ai-root-cause');
    const engFixElem = document.getElementById('ai-engineering-fix');
    const verifyElem = document.getElementById('ai-verification');
    
    let currentClusters = [];
    let selectedClusterId = null;
    let currentFix = null;
    
    // Helper to update the LED matrix
    function updateLED(text, color) {
        const input = document.getElementById('custom-led-input');
        const btn = document.getElementById('send-led-btn');
        if (input && btn) {
            input.value = text;
            
            // Try to set color
            const colorDot = document.querySelector(`.color-dot[data-color="${color}"]`);
            if (colorDot) colorDot.click();
            
            btn.click();
        }
    }
    
    if (scanBtn) {
        scanBtn.addEventListener('click', async () => {
            let url = scanInput.value.trim();
            if (!url) {
                alert("Please enter a valid URL.");
                return;
            }
            if (!/^https?:\/\//i.test(url)) {
                if (url.startsWith('localhost') || url.startsWith('127.0.0.1')) {
                    url = 'http://' + url;
                } else {
                    url = 'https://' + url;
                }
            }
            
            updateLED(`SCANNING URL: ${url}...`, '#FFB700'); // Amber
            tabsContainer.innerHTML = '<span style="padding: 10px; color: var(--text-muted);">Running Playwright Headless Scan...</span>';
            
            try {
                const response = await fetch(`${API_BASE_URL}/api/scan-url`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ url: url })
                });
                
                if (!response.ok) throw new Error("Scan failed.");
                
                const data = await response.json();
                currentClusters = data.clusters || [];
                
                updateLED(`FOUND ${currentClusters.length} ROOT CAUSES // CLUSTERING COMPLETE`, '#FF5500'); // Orange
                
                renderTabs();
            } catch (err) {
                console.error(err);
                updateLED('ERROR: SCAN FAILED', '#FF4757'); // Red
                tabsContainer.innerHTML = '<span style="padding: 10px; color: var(--danger-red);">Scan failed. Make sure backend is running.</span>';
            }
        });
    }
    
    function renderTabs() {
        tabsContainer.innerHTML = '';
        if (currentClusters.length === 0) {
            tabsContainer.innerHTML = '<span style="padding: 10px; color: var(--mint-green);">0 Accessibility Issues Found!</span>';
            previewStage.innerHTML = '<div style="padding: 20px; color: var(--mint-green);">All systems nominal.</div>';
            codeDiffContent.innerHTML = '// No remediations needed.';
            rootCauseElem.innerHTML = 'N/A';
            engFixElem.innerHTML = 'N/A';
            verifyElem.innerHTML = 'N/A';
            return;
        }
        
        currentClusters.forEach((cluster, index) => {
            const btn = document.createElement('button');
            btn.className = 'pg-tab';
            btn.dataset.id = cluster.cluster_id;
            
            // Format number
            const num = (index + 1).toString().padStart(2, '0');
            
            // Severity color
            let sevClass = 'mod';
            if (cluster.severity === 'critical') sevClass = 'crit';
            if (cluster.severity === 'serious') sevClass = 'serious';
            
            btn.innerHTML = `
                <span class="tab-num">${num}</span>
                <span class="tab-title">${cluster.title}</span>
                <span class="tab-tag ${sevClass}">${cluster.severity.toUpperCase()}</span>
            `;
            
            btn.addEventListener('click', () => selectCluster(cluster.cluster_id, btn));
            tabsContainer.appendChild(btn);
        });
        
        // Select first automatically
        const firstBtn = tabsContainer.querySelector('.pg-tab');
        if (firstBtn) firstBtn.click();
    }
    
    function selectCluster(id, btnElem) {
        document.querySelectorAll('.pg-tab').forEach(b => b.classList.remove('active'));
        btnElem.classList.add('active');
        selectedClusterId = id;
        currentFix = null;
        
        const cluster = currentClusters.find(c => c.cluster_id === id);
        if (!cluster) return;
        
        // Update UI
        previewStage.innerHTML = `
            <div style="padding: 20px; font-family: var(--font-mono); font-size: 13px; color: var(--text-main);">
                <strong>Affected Selectors:</strong> ${(cluster.affected_selectors || []).join(', ')}<br><br>
                <strong>Snippet:</strong><br>
                <code style="color: var(--danger-red);">${escapeHTML(cluster.representative_snippet)}</code>
            </div>
        `;
        
        codeDiffContent.innerHTML = '// Click "Generate AI Remediation" to see fix diff.';
        
        rootCauseElem.innerHTML = cluster.likely_root_cause;
        engFixElem.innerHTML = 'Pending generation...';
        verifyElem.innerHTML = 'Ready for Sandbox Simulation.';
    }
    
    if (generateFixBtn) {
        generateFixBtn.addEventListener('click', async () => {
            if (!selectedClusterId) return;
            
            updateLED(`GENERATING FIX FOR: ${selectedClusterId}...`, '#00CCFF'); // Blue
            codeDiffContent.innerHTML = 'Generating AST diff...';
            
            try {
                const storedAiCfg = JSON.parse(localStorage.getItem('accessifix_ai_config') || '{}');
                const reqBody = {
                    provider: storedAiCfg.provider || 'gemini',
                    model: storedAiCfg.model || 'gemini-1.5-flash',
                    api_key: storedAiCfg.apiKey || '',
                    framework: storedAiCfg.framework || 'vanilla',
                    custom_instructions: storedAiCfg.customInstructions || ''
                };

                const response = await fetch(`${API_BASE_URL}/api/clusters/${selectedClusterId}/generate-fix`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(reqBody)
                });
                if (!response.ok) throw new Error("Fix generation failed.");
                
                currentFix = await response.json();
                
                const provTag = (currentFix.tier === 'semantic' || currentFix.tier === 'template') ? 'Deterministic Rules Engine' : (storedAiCfg.provider || 'Gemini');
                updateLED(`FIX GENERATED [${provTag.toUpperCase()}] // CONFIDENCE: ${(currentFix.confidence*100).toFixed(1)}%`, '#00E599'); // Green
                
                // Render Diff
                const diffHtml = `
<span class="diff-del">- ${escapeHTML(currentFix.suggested_before)}</span>
<span class="diff-add">+ ${escapeHTML(currentFix.suggested_after)}</span>`;
                codeDiffContent.innerHTML = diffHtml;
                
                engFixElem.innerHTML = currentFix.explanation;
                verifyElem.innerHTML = 'Ready for Sandbox Simulation.';
            } catch (err) {
                console.error(err);
                updateLED('ERROR: GENERATION FAILED', '#FF4757'); // Red
                codeDiffContent.innerHTML = 'Failed to generate fix.';
            }
        });
    }
    
    if (simulateBtn) {
        simulateBtn.addEventListener('click', async () => {
            if (!currentFix) {
                alert("Please generate a fix first.");
                return;
            }
            
            updateLED(`SIMULATING PATCH IN HEADLESS DOM...`, '#FFB700'); // Amber
            verifyElem.innerHTML = 'Running playwright...';
            
            try {
                const response = await fetch(`${API_BASE_URL}/api/fixes/${currentFix.fix_id}/simulate`, {
                    method: 'POST'
                });
                if (!response.ok) throw new Error("Simulation failed.");
                
                const simResult = await response.json();
                
                if (simResult.rule_passed) {
                    updateLED(`VERIFIED // 0 VIOLATIONS REMAINING`, '#00E599'); // Green
                    verifyElem.innerHTML = `<span style="color: var(--mint-green);">Simulation Passed!</span> Violations went from ${simResult.before_violations} to ${simResult.after_violations}.`;
                } else {
                    updateLED(`SIMULATION FAILED // FIX REJECTED`, '#FF4757'); // Red
                    verifyElem.innerHTML = `<span style="color: var(--danger-red);">Simulation Failed.</span> Violations still remain.`;
                }
            } catch (err) {
                console.error(err);
                verifyElem.innerHTML = 'Simulation error.';
            }
        });
    }
    
    // ═══════════════════════════════════════════
    // 7. ASYNC AUDIT SCANNER MODAL (PHASE 2 ENGINE INTEGRATION)
    // ═══════════════════════════════════════════
    const auditModal = document.getElementById('audit-modal');
    const modalCloseBtn = document.getElementById('modal-close-btn');
    const modalLedIndicator = document.getElementById('modal-led-indicator');
    const modalTargetUrlDisplay = document.getElementById('modal-target-url-display');
    const modalTargetUrl = document.getElementById('modal-target-url');
    
    const scannerProgressState = document.getElementById('scanner-progress-state');
    const scannerResultsState = document.getElementById('scanner-results-state');
    const scanStepTitle = document.getElementById('scan-step-title');
    const scanStepDesc = document.getElementById('scan-step-desc');
    const scanProgressBar = document.getElementById('scan-progress-bar');
    const scanStepTicker = document.getElementById('scan-step-ticker');

    const modalOverallScore = document.getElementById('modal-overall-score');
    const matricesBreakdownCard = document.getElementById('matrices-breakdown-card');
    const modalSummaryText = document.getElementById('modal-summary-text');
    const resultsClusterDeck = document.getElementById('results-cluster-deck');

    const btnCreatePrModal = document.getElementById('btn-create-pr-modal');
    const btnExportReportJson = document.getElementById('btn-export-report-json');
    const btnExportReportHtml = document.getElementById('btn-export-report-html');
    const btnRescanModal = document.getElementById('btn-rescan-modal');

    let activeScanId = null;
    let activePollInterval = null;
    let activeTargetUrl = 'http://127.0.0.1:8000/demo-site/index.html';
    let lastScanData = null;

    function openAuditModal(targetUrl) {
        if (!auditModal) return;
        activeTargetUrl = targetUrl || activeTargetUrl;
        
        auditModal.removeAttribute('hidden');
        auditModal.classList.add('open');
        document.body.style.overflow = 'hidden';

        if (modalTargetUrlDisplay) modalTargetUrlDisplay.textContent = `TARGET: ${activeTargetUrl}`;
        if (modalTargetUrl) modalTargetUrl.textContent = activeTargetUrl;
        if (modalLedIndicator) modalLedIndicator.className = 'modal-led-status busy';

        // Reset views
        if (scannerProgressState) scannerProgressState.style.display = 'flex';
        if (scannerResultsState) scannerResultsState.style.display = 'none';
        if (scanProgressBar) scanProgressBar.style.width = '5%';
        if (scanStepTitle) scanStepTitle.textContent = 'Submitting scan request to AST engine...';
        if (scanStepTicker) scanStepTicker.textContent = 'STEP 1/5 • DISPATCHING PLAYWRIGHT AST WORKER';

        playTactileClick('beep');
        if (activePollInterval) clearInterval(activePollInterval);

        startAsyncScan(activeTargetUrl);
    }

    function closeAuditModal() {
        if (!auditModal) return;
        auditModal.classList.remove('open');
        auditModal.setAttribute('hidden', 'true');
        document.body.style.overflow = '';
        if (activePollInterval) {
            clearInterval(activePollInterval);
            activePollInterval = null;
        }
        playTactileClick('click');
    }

    if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeAuditModal);
    if (auditModal) {
        auditModal.addEventListener('click', (e) => {
            if (e.target === auditModal) closeAuditModal();
        });
    }

    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && auditModal && auditModal.classList.contains('open')) {
            closeAuditModal();
        }
    });

    let activeWebSocket = null;

    async function startAsyncScan(targetUrl) {
        try {
            const response = await fetch(`${API_BASE_URL}/api/scans`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url: targetUrl })
            });

            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.detail || 'Failed to submit scan job');
            }

            const job = await response.json();
            activeScanId = job.scan_id;

            let wsConnected = false;
            if (activeWebSocket) {
                try { activeWebSocket.close(); } catch (e) {}
            }

            // Try WebSocket connection for instant live streaming
            try {
                const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
                const host = window.location.host || '127.0.0.1:8000';
                const wsUrl = `${wsProtocol}//${host}/ws/scans/${activeScanId}`;
                activeWebSocket = new WebSocket(wsUrl);

                activeWebSocket.onopen = () => {
                    wsConnected = true;
                    console.log(`⚡ WebSocket live stream established for ${activeScanId}`);
                };

                activeWebSocket.onmessage = async (event) => {
                    try {
                        const status = JSON.parse(event.data);
                        updateScanProgressUI(status);

                        if (status.status === 'completed') {
                            if (activeWebSocket) activeWebSocket.close();
                            await renderAuditResults(activeScanId, status);
                        } else if (status.status === 'failed') {
                            if (activeWebSocket) activeWebSocket.close();
                            if (scanStepTitle) scanStepTitle.textContent = 'Scan Job Failed';
                            if (scanStepDesc) scanStepDesc.innerHTML = `<span style="color: var(--danger-red);">${status.error_message || 'Could not audit target URL.'}</span>`;
                            if (modalLedIndicator) modalLedIndicator.className = 'modal-led-status';
                        }
                    } catch (e) {
                        console.error('Error handling WebSocket message:', e);
                    }
                };

                activeWebSocket.onerror = () => {
                    if (!wsConnected) {
                        console.warn('WebSocket connection failed, falling back to HTTP polling');
                        startHttpPolling(activeScanId);
                    }
                };
            } catch (wsErr) {
                console.warn('WebSocket error, falling back to HTTP polling:', wsErr);
                startHttpPolling(activeScanId);
            }

            // Backup timer: if WS didn't connect within 1.5s, trigger polling fallback
            setTimeout(() => {
                if (!wsConnected && !activePollInterval) {
                    startHttpPolling(activeScanId);
                }
            }, 1500);

        } catch (err) {
            console.error('Async scan submit error:', err);
            // Fallback to sync endpoint
            runSyncFallbackScan(targetUrl);
        }
    }

    function updateScanProgressUI(status) {
        const percent = Math.max(5, status.progress_percent || 0);
        if (scanProgressBar) scanProgressBar.style.width = `${percent}%`;
        if (scanStepTitle) scanStepTitle.textContent = status.current_step || 'Scanning component tree...';
        if (scanStepTicker) scanStepTicker.textContent = `STEP ${Math.min(5, Math.ceil(percent / 20))}/5 • ${status.status.toUpperCase()}`;
    }

    function startHttpPolling(scanId) {
        if (activePollInterval) return;
        activePollInterval = setInterval(async () => {
            try {
                const statusRes = await fetch(`${API_BASE_URL}/api/scans/${scanId}/status`);
                if (!statusRes.ok) return;

                const status = await statusRes.json();
                updateScanProgressUI(status);

                if (status.status === 'completed') {
                    clearInterval(activePollInterval);
                    activePollInterval = null;
                    await renderAuditResults(scanId, status);
                } else if (status.status === 'failed') {
                    clearInterval(activePollInterval);
                    activePollInterval = null;
                    if (scanStepTitle) scanStepTitle.textContent = 'Scan Job Failed';
                    if (scanStepDesc) scanStepDesc.innerHTML = `<span style="color: var(--danger-red);">${status.error_message || 'Could not audit target URL.'}</span>`;
                    if (modalLedIndicator) modalLedIndicator.className = 'modal-led-status';
                }
            } catch (pollErr) {
                console.error('Polling error:', pollErr);
            }
        }, 1000);
    }


    async function runSyncFallbackScan(targetUrl) {
        if (scanStepTitle) scanStepTitle.textContent = 'Running live fallback scan...';
        try {
            const syncRes = await fetch(`${API_BASE_URL}/api/scan-url`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url: targetUrl })
            });

            if (syncRes.ok) {
                const data = await syncRes.json();
                await renderAuditResults(data.scanId, data);
            } else {
                if (scanStepTitle) scanStepTitle.textContent = 'API Server Error';
                if (scanStepDesc) scanStepDesc.innerHTML = `<span style="color: var(--danger-red);">Ensure FastAPI server is running on ${API_BASE_URL}</span>`;
                if (modalLedIndicator) modalLedIndicator.className = 'modal-led-status';
            }
        } catch (fallbackErr) {
            if (scanStepTitle) scanStepTitle.textContent = 'API Unreachable';
            if (scanStepDesc) scanStepDesc.innerHTML = `<span style="color: var(--danger-red);">Cannot connect to ${API_BASE_URL}. Run uvicorn server.</span>`;
            if (modalLedIndicator) modalLedIndicator.className = 'modal-led-status';
        }
    }

    async function renderAuditResults(scanId, statusData) {
        if (scannerProgressState) scannerProgressState.style.display = 'none';
        if (scannerResultsState) scannerResultsState.style.display = 'flex';
        if (modalLedIndicator) modalLedIndicator.className = 'modal-led-status ok';

        playTactileClick('arpeggio');

        const scores = statusData.scores || {};
        const overallScore = scores.overall ?? scores.accessibility ?? 85;
        if (modalOverallScore) modalOverallScore.textContent = overallScore;

        // Fetch multi-matrix report
        try {
            const reportRes = await fetch(`${API_BASE_URL}/api/scans/${scanId}/report`);
            if (reportRes.ok) {
                const report = await reportRes.json();
                lastScanData = report;

                if (matricesBreakdownCard && report.matrices) {
                    matricesBreakdownCard.innerHTML = report.matrices.map(m => {
                        const mColor = m.score >= 90 ? 'var(--mint-green)' : m.score >= 75 ? 'var(--amber-gold)' : 'var(--danger-red)';
                        return `
                            <div class="matrix-chip-badge" style="border-color: ${mColor};">
                                <span style="color: ${mColor}; font-weight:700;">${m.category.toUpperCase()}</span>
                                <span style="color: var(--text-main);">${m.score}/100</span>
                                <span style="font-size:0.7rem; color: var(--text-muted);">(${m.total_findings} issues)</span>
                            </div>
                        `;
                    }).join('');
                }

                if (modalSummaryText) {
                    modalSummaryText.textContent = `Audit Complete for ${activeTargetUrl}: ${report.total_findings || 0} findings clustered into ${report.clusters ? report.clusters.length : 0} root causes.`;
                }
            }
        } catch (err) {
            console.error('Error fetching report:', err);
        }

        // Fetch clusters and remediations
        try {
            const clustersRes = await fetch(`${API_BASE_URL}/api/scans/${scanId}/clusters`);
            if (clustersRes.ok) {
                const clusterData = await clustersRes.json();
                renderClusterDeck(clusterData.clusters || [], clusterData.fixes || []);
            }
        } catch (err) {
            console.error('Error fetching clusters:', err);
        }
    }

    function renderClusterDeck(clusters, fixes) {
        if (!resultsClusterDeck) return;
        resultsClusterDeck.innerHTML = '';

        if (clusters.length === 0) {
            resultsClusterDeck.innerHTML = `
                <div class="modal-cluster-card" style="align-items:center; text-align:center; padding:30px;">
                    <i class="ph ph-seal-check" style="font-size:3rem; color: var(--mint-green);"></i>
                    <h4 style="color: var(--text-main); margin-top:8px;">100% Compliant Codebase</h4>
                    <p style="color: var(--text-muted); font-size:0.85rem;">Zero accessibility or SEO defects detected across component AST.</p>
                </div>
            `;
            return;
        }

        clusters.forEach((cluster) => {
            const matchingFix = fixes.find(f => f.cluster_id === cluster.cluster_id);
            const card = document.createElement('div');
            card.className = 'modal-cluster-card';

            const severity = (cluster.severity || 'moderate').toLowerCase();
            const fixContainerId = `modal-fix-action-${cluster.cluster_id}`;

            const hasSafePatch = matchingFix && matchingFix.suggested_after && matchingFix.suggested_after !== matchingFix.suggested_before;
            const fixMarkup = !matchingFix ? `
                <button class="btn-tactile btn-sm btn-outline btn-inmodal-genfix" data-cluster-id="${cluster.cluster_id}">
                    <i class="ph ph-magic-wand"></i>
                    <span>Generate AI AST Fix</span>
                </button>
            ` : hasSafePatch ? `
                <div class="modal-diff-box">
                    <span style="color: var(--text-muted); font-size:0.72rem; display:block; margin-bottom:4px;">PROPOSED AST REMEDIATION (${matchingFix.tier.toUpperCase()} TIER):</span>
                    <span class="diff-line-del">- ${escapeHTML(matchingFix.suggested_before)}</span>
                    <span class="diff-line-add">+ ${escapeHTML(matchingFix.suggested_after)}</span>
                </div>
                <button class="btn-tactile btn-sm btn-inmodal-simfix" data-fix-id="${matchingFix.fix_id}" style="margin-top:8px; width:100%;">
                    <i class="ph ph-play"></i>
                    <span>Simulate Playwright Sandbox Patch</span>
                </button>
            ` : `
                <div style="font-size:0.8rem; color: var(--amber-gold);">
                    <strong>Manual Review Required:</strong> ${escapeHTML(matchingFix.explanation || 'Requires architectural review.')}
                </div>
            `;

            card.innerHTML = `
                <div class="cluster-card-header">
                    <div class="cluster-title-wrap">
                        <span class="severity-pill ${severity}">${severity}</span>
                        <strong style="color: var(--text-main); font-size:0.9rem;">${escapeHTML(cluster.title)}</strong>
                        <span class="cluster-rule-id">(${cluster.instance_count || 1} instances)</span>
                    </div>
                    <span class="cluster-rule-id">Rule: ${cluster.rule_id}</span>
                </div>
                <div class="cluster-root-cause">
                    <strong>Root Cause:</strong> ${escapeHTML(cluster.likely_root_cause)}
                </div>
                <div style="font-size:0.8rem; color: var(--text-dim);">
                    <strong>Impact:</strong> ${escapeHTML(cluster.impact || 'Affects screen reader users and keyboard navigation.')}
                </div>
                <div id="${fixContainerId}" style="margin-top:4px;">
                    ${fixMarkup}
                </div>
            `;

            resultsClusterDeck.appendChild(card);
        });

        // Dynamic event listeners for in-modal fix generation
        document.querySelectorAll('.btn-inmodal-genfix').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const clusterId = e.currentTarget.getAttribute('data-cluster-id');
                btn.innerHTML = `<i class="ph ph-spinner ph-spin"></i> Generating AI Fix...`;
                playTactileClick('click');

                try {
                    const fixRes = await fetch(`${API_BASE_URL}/api/clusters/${clusterId}/generate-fix`, { method: 'POST' });
                    if (fixRes.ok) {
                        const newFix = await fixRes.json();
                        const container = document.getElementById(`modal-fix-action-${clusterId}`);
                        if (container) {
                            container.innerHTML = `
                                <div class="modal-diff-box">
                                    <span style="color: var(--text-muted); font-size:0.72rem; display:block; margin-bottom:4px;">PROPOSED AST REMEDIATION (${newFix.tier.toUpperCase()} TIER):</span>
                                    <span class="diff-line-del">- ${escapeHTML(newFix.suggested_before)}</span>
                                    <span class="diff-line-add">+ ${escapeHTML(newFix.suggested_after)}</span>
                                </div>
                                <button class="btn-tactile btn-sm btn-inmodal-simfix" data-fix-id="${newFix.fix_id}" style="margin-top:8px; width:100%;">
                                    <i class="ph ph-play"></i>
                                    <span>Simulate Playwright Sandbox Patch</span>
                                </button>
                            `;
                            wireSimulateButtons();
                        }
                    }
                } catch (err) {
                    console.error(err);
                    btn.textContent = 'Fix Generation Failed';
                }
            });
        });

        wireSimulateButtons();
    }

    function wireSimulateButtons() {
        document.querySelectorAll('.btn-inmodal-simfix').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const fixId = e.currentTarget.getAttribute('data-fix-id');
                btn.innerHTML = `<i class="ph ph-spinner ph-spin"></i> Running Playwright...`;
                playTactileClick('beep');

                try {
                    const simRes = await fetch(`${API_BASE_URL}/api/fixes/${fixId}/simulate`, { method: 'POST' });
                    if (simRes.ok) {
                        const sim = await simRes.json();
                        if (sim.rule_passed) {
                            btn.className = 'btn-tactile btn-sm btn-accent';
                            btn.innerHTML = `<i class="ph ph-check-circle"></i> VERIFIED // 0 VIOLATIONS REMAINING (Went from ${sim.before_violations} to ${sim.after_violations})`;
                            playTactileClick('arpeggio');
                        } else {
                            btn.className = 'btn-tactile btn-sm btn-outline';
                            btn.innerHTML = `<i class="ph ph-warning-circle"></i> SIMULATION REJECTED // VIOLATIONS REMAIN`;
                        }
                    }
                } catch (err) {
                    console.error(err);
                    btn.textContent = 'Simulation Error';
                }
            });
        });
    }

    const btnExportReportCsv = document.getElementById('btn-export-report-csv');

    // Export Handlers (Direct backend multi-format downloads)
    if (btnExportReportJson) {
        btnExportReportJson.addEventListener('click', () => {
            playTactileClick('beep');
            if (activeScanId) {
                window.location.href = `${API_BASE_URL}/api/scans/${activeScanId}/export/json`;
            } else {
                const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(lastScanData || { target: activeTargetUrl, status: "completed" }, null, 2));
                const downloadAnchor = document.createElement('a');
                downloadAnchor.setAttribute("href", dataStr);
                downloadAnchor.setAttribute("download", `accessifix-report-${Date.now()}.json`);
                document.body.appendChild(downloadAnchor);
                downloadAnchor.click();
                downloadAnchor.remove();
            }
        });
    }

    if (btnExportReportHtml) {
        btnExportReportHtml.addEventListener('click', () => {
            playTactileClick('beep');
            if (activeScanId) {
                window.open(`${API_BASE_URL}/api/scans/${activeScanId}/export/html?download=true`, '_blank');
            } else {
                window.print();
            }
        });
    }

    if (btnExportReportCsv) {
        btnExportReportCsv.addEventListener('click', () => {
            playTactileClick('beep');
            if (activeScanId) {
                window.location.href = `${API_BASE_URL}/api/scans/${activeScanId}/export/csv`;
            } else {
                alert('Please run a scan to generate a CSV export.');
            }
        });
    }

    if (btnCreatePrModal) {
        btnCreatePrModal.addEventListener('click', () => {
            const prBody = `## 🤖 AccessiFix Automated AST Remediation PR\n\n- **Target URL:** ${activeTargetUrl}\n- **Scan ID:** ${activeScanId || 'N/A'}\n- **Audit Status:** Verified 0 violations remaining in Playwright sandbox.\n- **WCAG 2.2 Criteria Covered:** Guideline 1.4.3 (Contrast), 2.1.1 (Keyboard), 4.1.2 (Name/Role).\n\n*Merged with AccessiFix Autonomous Engine.*`;
            navigator.clipboard.writeText(prBody).then(() => {
                alert(`[AccessiFix GitHub Integration]\n\nPull Request description copied to clipboard!\n\n${prBody}`);
            });
            playTactileClick('click');
        });
    }

    if (btnRescanModal) {
        btnRescanModal.addEventListener('click', () => {
            openAuditModal(activeTargetUrl);
        });
    }

    // ═══════════════════════════════════════════
    // HISTORY DRAWER LOGIC
    // ═══════════════════════════════════════════
    const navHistoryBtn = document.getElementById('nav-history-btn');
    const historyDrawerOverlay = document.getElementById('history-drawer-overlay');
    const historyDrawerClose = document.getElementById('history-drawer-close');
    const historyItemsContainer = document.getElementById('history-items-container');
    const historySearchInput = document.getElementById('history-search-input');

    function openHistoryDrawer() {
        if (!historyDrawerOverlay) return;
        historyDrawerOverlay.classList.add('active');
        historyDrawerOverlay.removeAttribute('aria-hidden');
        fetchAndRenderHistory();
        playTactileClick('click');
    }

    function closeHistoryDrawer() {
        if (!historyDrawerOverlay) return;
        historyDrawerOverlay.classList.remove('active');
        historyDrawerOverlay.setAttribute('aria-hidden', 'true');
        playTactileClick('click');
    }

    if (navHistoryBtn) navHistoryBtn.addEventListener('click', openHistoryDrawer);
    if (historyDrawerClose) historyDrawerClose.addEventListener('click', closeHistoryDrawer);
    if (historyDrawerOverlay) {
        historyDrawerOverlay.addEventListener('click', (e) => {
            if (e.target === historyDrawerOverlay) closeHistoryDrawer();
        });
    }

    let historySearchDebounce = null;
    if (historySearchInput) {
        historySearchInput.addEventListener('input', (e) => {
            clearTimeout(historySearchDebounce);
            historySearchDebounce = setTimeout(() => {
                fetchAndRenderHistory(e.target.value.trim());
            }, 300);
        });
    }

    async function fetchAndRenderHistory(searchQuery = '') {
        if (!historyItemsContainer) return;
        historyItemsContainer.innerHTML = `
            <div class="drawer-empty-state">
                <i class="ph ph-circle-notch spinner"></i>
                <p>Loading scan history...</p>
            </div>
        `;

        try {
            let url = `${API_BASE_URL}/api/scans/history?limit=50`;
            if (searchQuery) url += `&search=${encodeURIComponent(searchQuery)}`;

            const res = await fetch(url);
            if (!res.ok) throw new Error('Failed to load history');

            const data = await res.json();
            const items = data.items || [];

            if (items.length === 0) {
                historyItemsContainer.innerHTML = `
                    <div class="drawer-empty-state">
                        <i class="ph ph-ghost" style="font-size: 2.5rem; color: var(--text-muted); margin-bottom: 8px;"></i>
                        <p>${searchQuery ? 'No scan records match your search.' : 'No audit history yet. Run your first scan!'}</p>
                    </div>
                `;
                return;
            }

            historyItemsContainer.innerHTML = items.map(item => {
                const scores = item.scores || {};
                const overall = scores.overall ?? scores.accessibility ?? 85;
                const scoreColor = overall >= 90 ? 'var(--mint-green)' : overall >= 75 ? 'var(--amber-gold)' : 'var(--danger-red)';
                const dateStr = item.created_at ? new Date(item.created_at).toLocaleString() : 'Recent';

                return `
                    <div class="history-card" data-scan-id="${item.scan_id}">
                        <div class="history-card-head">
                            <div class="history-card-url">${item.url || 'Submitted Payload'}</div>
                            <div class="history-card-date">${dateStr}</div>
                        </div>
                        <div class="history-card-metrics">
                            <span class="history-score-pill" style="color: ${scoreColor}; border-color: ${scoreColor}55;">
                                ${overall}/100 SCORE
                            </span>
                            <span class="history-chip">${item.total_findings || 0} Findings</span>
                            <span class="history-chip">${item.clusters_count || 0} Clusters</span>
                        </div>
                        <div class="history-card-actions">
                            <button class="btn-tactile btn-sm btn-accent btn-load-history" data-scan-id="${item.scan_id}" data-url="${item.url}">
                                <i class="ph ph-eye"></i> View Audit
                            </button>
                            <a href="${API_BASE_URL}/api/scans/${item.scan_id}/export/html?download=true" target="_blank" class="btn-tactile btn-sm btn-outline">
                                <i class="ph ph-file-html"></i> HTML
                            </a>
                            <a href="${API_BASE_URL}/api/scans/${item.scan_id}/export/csv" class="btn-tactile btn-sm btn-outline">
                                <i class="ph ph-file-csv"></i> CSV
                            </a>
                            <button class="btn-tactile btn-sm btn-subtle btn-delete-history" data-scan-id="${item.scan_id}" style="margin-left: auto; color: var(--danger-red);">
                                <i class="ph ph-trash"></i>
                            </button>
                        </div>
                    </div>
                `;
            }).join('');

            // Wire action listeners on dynamic history cards
            historyItemsContainer.querySelectorAll('.btn-load-history').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const scanId = e.currentTarget.getAttribute('data-scan-id');
                    const targetUrl = e.currentTarget.getAttribute('data-url');
                    closeHistoryDrawer();
                    
                    activeScanId = scanId;
                    openAuditModal(targetUrl);
                    renderAuditResults(scanId, { scanId, url: targetUrl });
                });
            });

            historyItemsContainer.querySelectorAll('.btn-delete-history').forEach(btn => {
                btn.addEventListener('click', async (e) => {
                    const scanId = e.currentTarget.getAttribute('data-scan-id');
                    if (confirm(`Delete scan history record for ${scanId}?`)) {
                        try {
                            const delRes = await fetch(`${API_BASE_URL}/api/scans/${scanId}`, { method: 'DELETE' });
                            if (delRes.ok) {
                                playTactileClick('click');
                                fetchAndRenderHistory(historySearchInput ? historySearchInput.value.trim() : '');
                            }
                        } catch (err) {
                            console.error('Failed to delete scan record:', err);
                        }
                    }
                });
            });

        } catch (err) {
            console.error('Error fetching scan history:', err);
            historyItemsContainer.innerHTML = `
                <div class="drawer-empty-state">
                    <i class="ph ph-warning-circle" style="font-size: 2.5rem; color: var(--danger-red); margin-bottom: 8px;"></i>
                    <p>Failed to connect to history server.</p>
                </div>
            `;
        }
    }


    // Wire main page scan triggers to open audit modal
    const runLiveScanBtn = document.getElementById('run-live-scan-btn');
    const liveScanUrlInput = document.getElementById('live-scan-url');
    if (runLiveScanBtn) {
        runLiveScanBtn.addEventListener('click', () => {
            const url = liveScanUrlInput ? liveScanUrlInput.value.trim() : '';
            openAuditModal(url || 'http://127.0.0.1:8000/demo-site/index.html');
        });
    }

    const navCta = document.getElementById('nav-cta');
    if (navCta) {
        navCta.addEventListener('click', (e) => {
            e.preventDefault();
            const url = liveScanUrlInput ? liveScanUrlInput.value.trim() : '';
            openAuditModal(url || 'http://127.0.0.1:8000/demo-site/index.html');
        });
    }

    // ═══════════════════════════════════════════
    // 8. INTERACTIVE ENGINEERING LABS (PHASE 3)
    // ═══════════════════════════════════════════

    // Workbench Tab Switcher
    const labTabs = document.querySelectorAll('.lab-tab');
    const labPanels = document.querySelectorAll('.lab-panel');

    labTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const targetLab = tab.getAttribute('data-lab');
            labTabs.forEach(t => t.classList.remove('active'));
            labPanels.forEach(p => p.style.display = 'none');

            tab.classList.add('active');
            const targetPanel = document.getElementById(`lab-panel-${targetLab}`);
            if (targetPanel) targetPanel.style.display = 'flex';

            playTactileClick('click');
        });
    });

    // ── LAB 1: CONTRAST STUDIO ────────────────
    const fgColorInput = document.getElementById('fg-color-input');
    const bgColorInput = document.getElementById('bg-color-input');
    const fgHexTag = document.getElementById('fg-hex-tag');
    const bgHexTag = document.getElementById('bg-hex-tag');
    const fgLightnessSlider = document.getElementById('fg-lightness-slider');
    const bgLightnessSlider = document.getElementById('bg-lightness-slider');

    const contrastRatioDisplay = document.getElementById('contrast-ratio-display');
    const contrastSampleBox = document.getElementById('contrast-sample-box');
    const contrastSampleBtn = document.getElementById('contrast-sample-btn');

    const badgeAANormal = document.getElementById('badge-aa-normal');
    const badgeAALarge = document.getElementById('badge-aa-large');
    const badgeAAA = document.getElementById('badge-aaa');
    const presetBtns = document.querySelectorAll('.preset-btn');

    function getLuminance(hex) {
        const rgb = hexToRgb(hex);
        if (!rgb) return 0;
        const a = [rgb.r, rgb.g, rgb.b].map(v => {
            v /= 255;
            return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        });
        return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
    }

    function hexToRgb(hex) {
        const shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
        hex = hex.replace(shorthandRegex, (m, r, g, b) => r + r + g + b + b);
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16)
        } : null;
    }

    function calculateContrast(hex1, hex2) {
        const lum1 = getLuminance(hex1);
        const lum2 = getLuminance(hex2);
        const brightest = Math.max(lum1, lum2);
        const darkest = Math.min(lum1, lum2);
        return (brightest + 0.05) / (darkest + 0.05);
    }

    function hexToHsl(hex) {
        const rgb = hexToRgb(hex);
        if (!rgb) return { h: 0, s: 0, l: 50 };
        let r = rgb.r / 255, g = rgb.g / 255, b = rgb.b / 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        let h = 0, s = 0, l = (max + min) / 2;
        if (max !== min) {
            const d = max - min;
            s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            switch (max) {
                case r: h = (g - b) / d + (g < b ? 6 : 0); break;
                case g: h = (b - r) / d + 2; break;
                case b: h = (r - g) / d + 4; break;
            }
            h /= 6;
        }
        return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
    }

    function hslToHex(h, s, l) {
        l /= 100;
        const a = s * Math.min(l, 1 - l) / 100;
        const f = n => {
            const k = (n + h / 30) % 12;
            const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
            return Math.round(255 * color).toString(16).padStart(2, '0');
        };
        return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
    }

    function updateContrastLab(syncSliders = true) {
        if (!fgColorInput || !bgColorInput) return;
        const fg = fgColorInput.value;
        const bg = bgColorInput.value;

        if (fgHexTag) fgHexTag.textContent = fg.toUpperCase();
        if (bgHexTag) bgHexTag.textContent = bg.toUpperCase();

        if (syncSliders) {
            if (fgLightnessSlider) fgLightnessSlider.value = hexToHsl(fg).l;
            if (bgLightnessSlider) bgLightnessSlider.value = hexToHsl(bg).l;
        }

        if (contrastSampleBox) {
            contrastSampleBox.style.backgroundColor = bg;
            contrastSampleBox.style.color = fg;
        }

        if (contrastSampleBtn) {
            contrastSampleBtn.style.backgroundColor = fg;
            contrastSampleBtn.style.color = bg;
        }

        const ratio = calculateContrast(fg, bg);
        const formattedRatio = ratio.toFixed(2);

        if (contrastRatioDisplay) {
            contrastRatioDisplay.textContent = formattedRatio;
        }

        function setBadge(badge, isPass) {
            if (!badge) return;
            badge.className = isPass ? 'badge-status-box pass' : 'badge-status-box fail';
            const icon = badge.querySelector('.status-icon i');
            if (icon) {
                icon.className = isPass ? 'ph ph-check' : 'ph ph-x';
            }
        }

        setBadge(badgeAANormal, ratio >= 4.5);
        setBadge(badgeAALarge, ratio >= 3.0);
        setBadge(badgeAAA, ratio >= 7.0);
    }

    if (fgColorInput && bgColorInput) {
        fgColorInput.addEventListener('input', () => updateContrastLab(true));
        bgColorInput.addEventListener('input', () => updateContrastLab(true));

        if (fgLightnessSlider) {
            fgLightnessSlider.addEventListener('input', () => {
                const currentHsl = hexToHsl(fgColorInput.value);
                fgColorInput.value = hslToHex(currentHsl.h, currentHsl.s, parseInt(fgLightnessSlider.value, 10));
                updateContrastLab(false);
            });
        }

        if (bgLightnessSlider) {
            bgLightnessSlider.addEventListener('input', () => {
                const currentHsl = hexToHsl(bgColorInput.value);
                bgColorInput.value = hslToHex(currentHsl.h, currentHsl.s, parseInt(bgLightnessSlider.value, 10));
                updateContrastLab(false);
            });
        }

        presetBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const fg = btn.getAttribute('data-fg');
                const bg = btn.getAttribute('data-bg');
                if (fg && bg) {
                    fgColorInput.value = fg;
                    bgColorInput.value = bg;
                    updateContrastLab(true);
                    playTactileClick('click');
                }
            });
        });

        updateContrastLab(true);
    }

    // ── LAB 2: KEYFLOW FOCUS SANDBOX ──────────
    const keyflowWrapper = document.getElementById('keyflow-sandbox-wrap');
    const keyflowElements = [
        { id: 'keyflow-skip', name: 'Skip to Main Content', type: 'Link (Skip)' },
        { id: 'keyflow-search-inp', name: 'Global Search Input', type: 'HTMLInputElement' },
        { id: 'keyflow-nav-btn', name: 'Filter Button', type: 'HTMLButtonElement' },
        { id: 'keyflow-card-btn1', name: 'Card 1 Action Button', type: 'HTMLButtonElement' },
        { id: 'keyflow-card-btn2', name: 'Card 2 Action Button', type: 'HTMLButtonElement' }
    ];

    let currentFocusIdx = 0;
    let isBrokenFocusMode = false;

    const keyflowAnnouncer = document.getElementById('keyflow-announcer-text');
    const btnSimTab = document.getElementById('btn-sim-tab');
    const btnSimShiftTab = document.getElementById('btn-sim-shift-tab');
    const btnSimReset = document.getElementById('btn-sim-reset');
    const keyflowModeSwitch = document.getElementById('keyflow-mode-toggle');
    const keyflowModeLabel = document.getElementById('keyflow-mode-label');

    function updateKeyflowFocus() {
        keyflowElements.forEach((item, idx) => {
            const el = document.getElementById(item.id);
            if (el) {
                if (idx === currentFocusIdx) {
                    el.classList.add('active-focused');
                } else {
                    el.classList.remove('active-focused');
                }
            }
        });

        const activeItem = keyflowElements[currentFocusIdx];
        if (keyflowAnnouncer && activeItem) {
            if (isBrokenFocusMode) {
                keyflowAnnouncer.innerHTML = `<i class="ph ph-warning"></i> [FOCUS-LOST] Active Element: <span style="color: var(--danger-red);">None (Outline Suppressed)</span>`;
            } else {
                keyflowAnnouncer.innerHTML = `<i class="ph ph-keyboard"></i> Active: <strong>${activeItem.name}</strong> &lt;${activeItem.type}&gt; [Index: ${currentFocusIdx + 1}/${keyflowElements.length}]`;
            }
        }
    }

    function stepFocus(direction = 1) {
        if (direction === 1) {
            currentFocusIdx = (currentFocusIdx + 1) % keyflowElements.length;
        } else {
            currentFocusIdx = (currentFocusIdx - 1 + keyflowElements.length) % keyflowElements.length;
        }
        updateKeyflowFocus();
        playTactileClick('beep');
    }

    if (btnSimTab) btnSimTab.addEventListener('click', () => stepFocus(1));
    if (btnSimShiftTab) btnSimShiftTab.addEventListener('click', () => stepFocus(-1));
    if (btnSimReset) {
        btnSimReset.addEventListener('click', () => {
            currentFocusIdx = 0;
            updateKeyflowFocus();
            playTactileClick('click');
        });
    }

    if (keyflowModeSwitch) {
        keyflowModeSwitch.addEventListener('click', () => {
            isBrokenFocusMode = !isBrokenFocusMode;
            keyflowModeSwitch.classList.toggle('active', isBrokenFocusMode);
            if (keyflowWrapper) {
                keyflowWrapper.classList.toggle('broken-mode', isBrokenFocusMode);
            }
            if (keyflowModeLabel) {
                keyflowModeLabel.textContent = isBrokenFocusMode ? 'MODE: BROKEN (OUTLINE: NONE)' : 'MODE: WCAG 2.2 COMPLIANT';
                keyflowModeLabel.style.color = isBrokenFocusMode ? 'var(--danger-red)' : 'var(--mint-green)';
            }
            updateKeyflowFocus();
            playTactileClick('beep');
        });
    }

    updateKeyflowFocus();

    // ── LAB 3: ARIA X-RAY ──────────────────────
    const ariaPills = document.querySelectorAll('.aria-comp-pill');
    const ariaInteractiveBox = document.getElementById('aria-interactive-box');
    const ariaTreeViewer = document.getElementById('aria-tree-viewer');
    const ariaSpeechText = document.getElementById('aria-speech-text');
    const btnSpeakAria = document.getElementById('btn-speak-aria');

    const ARIA_COMPONENTS = {
        combobox: {
            html: `
                <div style="display: flex; flex-direction: column; gap: 8px; max-width: 320px; width: 100%;">
                    <label id="combo-label" style="font-size: 0.85rem; font-weight: 700; color: var(--text-main);">Assign Compliance Auditor:</label>
                    <div style="position: relative;">
                        <input id="combo-input" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="combo-popup" aria-labelledby="combo-label" value="Axe-Core 4.10 Engine" style="width: 100%; padding: 10px 14px; border: 1.5px solid var(--orange-primary); border-radius: 8px; font-size: 0.9rem; font-weight: 600; background: var(--bg-card); color: var(--text-main);" readonly>
                    </div>
                </div>
            `,
            tree: `
<div class="tree-header-row">
    <span>ACCESSIBILITY TREE (COMPUTED ARIA APG)</span>
    <span>ROLE: COMBOBOX</span>
</div>
<div class="tree-node-item selected">
    <div><span class="node-role">&lt;combobox&gt;</span> <span class="node-prop">name:</span> <span class="node-val">"Assign Compliance Auditor"</span></div>
    <div><span class="node-prop">expanded:</span> <span class="node-val">false</span> | <span class="node-prop">autocomplete:</span> <span class="node-val">"list"</span> | <span class="node-prop">controls:</span> <span class="node-val">"combo-popup"</span></div>
</div>
<div class="tree-node-item" style="margin-left: 20px;">
    <div><span class="node-role">&lt;listbox&gt;</span> <span class="node-prop">id:</span> <span class="node-val">"combo-popup"</span></div>
    <div><span class="node-role">&lt;option&gt;</span> <span class="node-prop">selected:</span> <span class="node-val">true</span> | <span class="node-prop">name:</span> <span class="node-val">"Axe-Core 4.10 Engine"</span></div>
</div>
            `,
            speech: "Assign Compliance Auditor, combobox, collapsed, has popup, Axe-Core 4.10 Engine."
        },
        tabs: {
            html: `
                <div style="display: flex; flex-direction: column; gap: 12px; width: 100%;">
                    <div role="tablist" aria-label="Remediation Layers" style="display: flex; gap: 8px; border-bottom: 2px solid var(--border-hardware); padding-bottom: 6px;">
                        <button id="tab-btn-1" role="tab" aria-selected="true" aria-controls="panel-1" style="padding: 8px 16px; background: var(--orange-primary); color: #FFF; border: none; border-radius: 6px; font-weight: 700; cursor: pointer;">AST Parser</button>
                        <button id="tab-btn-2" role="tab" aria-selected="false" aria-controls="panel-2" style="padding: 8px 16px; background: var(--bg-card); color: var(--text-muted); border: none; border-radius: 6px; font-weight: 600; cursor: pointer;">Linter</button>
                    </div>
                    <div id="panel-1" role="tabpanel" aria-labelledby="tab-btn-1" style="padding: 12px; background: var(--bg-card); border-radius: 8px; font-size: 0.85rem; color: var(--text-main);">
                        <strong>AST Source Active:</strong> Non-destructive token surgery enabled.
                    </div>
                </div>
            `,
            tree: `
<div class="tree-header-row">
    <span>ACCESSIBILITY TREE (COMPUTED ARIA APG)</span>
    <span>ROLE: TABLIST</span>
</div>
<div class="tree-node-item">
    <div><span class="node-role">&lt;tablist&gt;</span> <span class="node-prop">label:</span> <span class="node-val">"Remediation Layers"</span></div>
</div>
<div class="tree-node-item selected" style="margin-left: 18px;">
    <div><span class="node-role">&lt;tab&gt;</span> <span class="node-prop">name:</span> <span class="node-val">"AST Parser"</span> | <span class="node-prop">selected:</span> <span class="node-val">true</span> (1 of 2)</div>
</div>
<div class="tree-node-item" style="margin-left: 18px;">
    <div><span class="node-role">&lt;tab&gt;</span> <span class="node-prop">name:</span> <span class="node-val">"Linter"</span> | <span class="node-prop">selected:</span> <span class="node-val">false</span> (2 of 2)</div>
</div>
<div class="tree-node-item selected" style="margin-left: 18px;">
    <div><span class="node-role">&lt;tabpanel&gt;</span> <span class="node-prop">labelledBy:</span> <span class="node-val">"tab-btn-1"</span></div>
</div>
            `,
            speech: "Tab, AST Parser, selected, 1 of 2. Tab panel: AST Source Active: Non-destructive token surgery enabled."
        },
        switch: {
            html: `
                <div style="display: flex; align-items: center; justify-content: space-between; max-width: 320px; width: 100%; padding: 14px; background: var(--bg-card); border-radius: 12px; border: 1px solid var(--border-hardware);">
                    <span id="switch-lbl" style="font-size: 0.9rem; font-weight: 700; color: var(--text-main);">Auto-Remediate on Commit</span>
                    <button id="aria-custom-switch" role="switch" aria-checked="true" aria-labelledby="switch-lbl" style="width: 44px; height: 24px; border-radius: 20px; background: var(--mint-green); border: none; position: relative; cursor: pointer;">
                        <span style="position: absolute; top: 2px; right: 2px; width: 20px; height: 20px; border-radius: 50%; background: #000;"></span>
                    </button>
                </div>
            `,
            tree: `
<div class="tree-header-row">
    <span>ACCESSIBILITY TREE (COMPUTED ARIA APG)</span>
    <span>ROLE: SWITCH</span>
</div>
<div class="tree-node-item selected">
    <div><span class="node-role">&lt;switch&gt;</span> <span class="node-prop">name:</span> <span class="node-val">"Auto-Remediate on Commit"</span></div>
    <div><span class="node-prop">checked:</span> <span class="node-val">true</span> | <span class="node-prop">focusable:</span> <span class="node-val">true</span></div>
</div>
            `,
            speech: "Auto-Remediate on Commit, switch, on."
        }
    };

    let activeAriaComp = 'combobox';

    function renderAriaInspector() {
        const comp = ARIA_COMPONENTS[activeAriaComp];
        if (!comp) return;

        if (ariaInteractiveBox) ariaInteractiveBox.innerHTML = comp.html;
        if (ariaTreeViewer) ariaTreeViewer.innerHTML = comp.tree;
        if (ariaSpeechText) ariaSpeechText.textContent = `"${comp.speech}"`;
    }

    ariaPills.forEach(pill => {
        pill.addEventListener('click', () => {
            ariaPills.forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            activeAriaComp = pill.getAttribute('data-aria') || 'combobox';
            renderAriaInspector();
            playTactileClick('click');
        });
    });

    if (btnSpeakAria) {
        btnSpeakAria.addEventListener('click', () => {
            const comp = ARIA_COMPONENTS[activeAriaComp];
            if (comp && 'speechSynthesis' in window) {
                window.speechSynthesis.cancel();
                const utterance = new SpeechSynthesisUtterance(comp.speech);
                utterance.rate = 1.0;
                window.speechSynthesis.speak(utterance);
                playTactileClick('beep');
            }
        });
    }

    renderAriaInspector();

    // ── LAB 4: ROI CALCULATOR ─────────────────
    const sliderTraffic = document.getElementById('roi-slider-traffic');
    const sliderAov = document.getElementById('roi-slider-aov');
    const sliderConv = document.getElementById('roi-slider-conv');

    const labelTraffic = document.getElementById('roi-val-traffic');
    const labelAov = document.getElementById('roi-val-aov');
    const labelConv = document.getElementById('roi-val-conv');

    const displayAnnualLift = document.getElementById('roi-annual-lift');
    const displayAudience = document.getElementById('roi-audience-unlocked');
    const displayPayback = document.getElementById('roi-payback-days');
    const displayRiskScore = document.getElementById('roi-risk-score');
    const btnExportRoi = document.getElementById('btn-export-roi');

    function calculateRoi() {
        if (!sliderTraffic || !sliderAov || !sliderConv) return;

        const traffic = parseInt(sliderTraffic.value);
        const aov = parseInt(sliderAov.value);
        const conv = parseFloat(sliderConv.value) / 100;

        if (labelTraffic) labelTraffic.textContent = `${(traffic / 1000).toFixed(0)}k visitors/mo`;
        if (labelAov) labelAov.textContent = `$${aov}`;
        if (labelConv) labelConv.textContent = `${(conv * 100).toFixed(1)}%`;

        const disabledAudience = Math.round(traffic * 0.15);
        const incrementalConversions = disabledAudience * conv * 0.28;
        const monthlyLift = incrementalConversions * aov;
        const annualLift = Math.round(monthlyLift * 12);

        if (displayAnnualLift) displayAnnualLift.textContent = `$${annualLift.toLocaleString()}`;
        if (displayAudience) displayAudience.textContent = `+${(disabledAudience / 1000).toFixed(1)}k / mo`;
        if (displayPayback) {
            const days = Math.max(3, Math.round((500 / (monthlyLift / 30))));
            displayPayback.textContent = `${days} Days`;
        }
        if (displayRiskScore) displayRiskScore.textContent = '99.4% Shielded';
    }

    if (sliderTraffic && sliderAov && sliderConv) {
        sliderTraffic.addEventListener('input', calculateRoi);
        sliderAov.addEventListener('input', calculateRoi);
        sliderConv.addEventListener('input', calculateRoi);
        calculateRoi();
    }

    if (btnExportRoi) {
        btnExportRoi.addEventListener('click', () => {
            playTactileClick('arpeggio');
            btnExportRoi.innerHTML = `<i class="ph ph-check"></i> <span>ROI Executive Brief Exported!</span>`;
            setTimeout(() => {
                btnExportRoi.innerHTML = `<i class="ph ph-download-simple"></i> <span>Export Executive ROI Brief</span>`;
            }, 2500);
        });
    }

    // ── LAB 5: PALETTE STUDIO ──────────────────
    const paletteSeedInput = document.getElementById('palette-seed-color');
    const btnGenPalette = document.getElementById('btn-gen-palette');
    const btnRandomPalette = document.getElementById('btn-random-palette');
    const btnCopyTokens = document.getElementById('btn-copy-tokens');

    const swatchBoxes = [
        { id: 'swatch-1', name: 'Primary Brand', hexId: 'hex-1', ratioId: 'ratio-1', calc: (seed) => seed },
        { id: 'swatch-2', name: 'Surface Canvas', hexId: 'hex-2', ratioId: 'ratio-2', calc: () => '#F8FAFC' },
        { id: 'swatch-3', name: 'Elevated Glass', hexId: 'hex-3', ratioId: 'ratio-3', calc: () => '#FFFFFF' },
        { id: 'swatch-4', name: 'Primary Text (AAA)', hexId: 'hex-4', ratioId: 'ratio-4', calc: () => '#0F172A' },
        { id: 'swatch-5', name: 'Accent Interactive', hexId: 'hex-5', ratioId: 'ratio-5', calc: (seed) => seed }
    ];

    function updatePalette(seedHex = '#2563EB') {
        swatchBoxes.forEach((swatch, idx) => {
            const color = swatch.calc(seedHex);
            const box = document.getElementById(swatch.id);
            const hexEl = document.getElementById(swatch.hexId);
            const ratioEl = document.getElementById(swatch.ratioId);

            if (box) box.style.backgroundColor = color;
            if (hexEl) hexEl.textContent = color.toUpperCase();
            if (ratioEl && idx >= 3) {
                const ratio = calculateContrast(color, '#FFFFFF').toFixed(1);
                ratioEl.textContent = `${ratio}:1 (${ratio >= 7.0 ? 'AAA' : 'AA'})`;
            }
        });
    }

    if (paletteSeedInput) {
        paletteSeedInput.addEventListener('input', () => {
            updatePalette(paletteSeedInput.value);
        });
    }

    if (btnGenPalette) {
        btnGenPalette.addEventListener('click', () => {
            if (paletteSeedInput) updatePalette(paletteSeedInput.value);
            playTactileClick('click');
        });
    }

    if (btnRandomPalette) {
        const randomSeeds = ['#3B82F6', '#10B981', '#6366F1', '#EC4899', '#06B6D4', '#F59E0B'];
        btnRandomPalette.addEventListener('click', () => {
            const randomColor = randomSeeds[Math.floor(Math.random() * randomSeeds.length)];
            if (paletteSeedInput) paletteSeedInput.value = randomColor;
            updatePalette(randomColor);
            playTactileClick('beep');
        });
    }

    // ═══════════════════════════════════════════
    // PHASE 5: AI ENGINE CONTROL DECK LOGIC
    // ═══════════════════════════════════════════
    const navAiConfigBtn = document.getElementById('nav-ai-config-btn');
    const aiSettingsModal = document.getElementById('ai-settings-modal');
    const aiSettingsCloseBtn = document.getElementById('ai-settings-close-btn');
    const aiProviderPills = document.getElementById('ai-provider-pills');
    const aiModelSelect = document.getElementById('ai-model-select');
    const aiFrameworkSelect = document.getElementById('ai-framework-select');
    const aiApiKeyInput = document.getElementById('ai-api-key-input');
    const aiKeyToggleBtn = document.getElementById('ai-key-toggle-btn');
    const aiKeyEyeIcon = document.getElementById('ai-key-eye-icon');
    const aiTestConnBtn = document.getElementById('ai-test-conn-btn');
    const aiSaveConfigBtn = document.getElementById('ai-save-config-btn');
    const aiConnStatusMsg = document.getElementById('ai-conn-status-msg');
    const aiProviderStatusBadge = document.getElementById('ai-provider-status-badge');

    let currentSelectedProvider = 'gemini';

    const MODEL_MAP = {
        gemini: [
            { val: 'gemini-1.5-flash', label: 'gemini-1.5-flash (Fast & Economic)' },
            { val: 'gemini-1.5-pro', label: 'gemini-1.5-pro (High Reasoning)' },
            { val: 'gemini-2.0-flash', label: 'gemini-2.0-flash (Next-Gen)' }
        ],
        openai: [
            { val: 'gpt-4o-mini', label: 'gpt-4o-mini (Lightweight)' },
            { val: 'gpt-4o', label: 'gpt-4o (Omni Reasoning)' },
            { val: 'o3-mini', label: 'o3-mini (Reasoning Model)' }
        ],
        anthropic: [
            { val: 'claude-3-5-haiku-latest', label: 'claude-3-5-haiku (Fast)' },
            { val: 'claude-3-5-sonnet-latest', label: 'claude-3-5-sonnet (High Intelligence)' }
        ],
        ollama: [
            { val: 'llama3', label: 'llama3 (8B Local)' },
            { val: 'mistral', label: 'mistral (7B Local)' },
            { val: 'codellama', label: 'codellama (Code Specialist)' }
        ],
        mock: [
            { val: 'mock-simulation-v2', label: 'Deterministic Simulation Engine (Zero Tokens)' }
        ]
    };

    function loadSavedAiConfig() {
        const stored = JSON.parse(localStorage.getItem('accessifix_ai_config') || '{}');
        currentSelectedProvider = stored.provider || 'gemini';
        
        // Update Pills
        if (aiProviderPills) {
            const pills = aiProviderPills.querySelectorAll('.ai-prov-pill');
            pills.forEach(p => {
                if (p.dataset.provider === currentSelectedProvider) {
                    p.classList.add('active');
                } else {
                    p.classList.remove('active');
                }
            });
        }

        // Update Models Dropdown
        updateModelDropdown(currentSelectedProvider, stored.model);

        if (aiFrameworkSelect && stored.framework) {
            aiFrameworkSelect.value = stored.framework;
        }

        if (aiApiKeyInput && stored.apiKey) {
            aiApiKeyInput.value = stored.apiKey;
        }

        const customPromptInput = document.getElementById('ai-custom-prompt-input');
        if (customPromptInput && stored.customInstructions) {
            customPromptInput.value = stored.customInstructions;
        }

        if (aiProviderStatusBadge) {
            aiProviderStatusBadge.textContent = `PROVIDER: ${currentSelectedProvider.toUpperCase()}`;
        }
    }

    function updateModelDropdown(provider, savedModel = null) {
        if (!aiModelSelect) return;
        aiModelSelect.innerHTML = '';
        const list = MODEL_MAP[provider] || MODEL_MAP.gemini;
        list.forEach(m => {
            const opt = document.createElement('option');
            opt.value = m.val;
            opt.textContent = m.label;
            if (savedModel && m.val === savedModel) {
                opt.selected = true;
            }
            aiModelSelect.appendChild(opt);
        });
    }

    if (navAiConfigBtn && aiSettingsModal) {
        navAiConfigBtn.addEventListener('click', () => {
            loadSavedAiConfig();
            aiSettingsModal.removeAttribute('hidden');
            playTactileClick('click');
        });
    }

    if (aiSettingsCloseBtn && aiSettingsModal) {
        aiSettingsCloseBtn.addEventListener('click', () => {
            aiSettingsModal.setAttribute('hidden', 'true');
            playTactileClick('click');
        });
    }

    if (aiProviderPills) {
        aiProviderPills.querySelectorAll('.ai-prov-pill').forEach(pill => {
            pill.addEventListener('click', () => {
                aiProviderPills.querySelectorAll('.ai-prov-pill').forEach(p => p.classList.remove('active'));
                pill.classList.add('active');
                currentSelectedProvider = pill.dataset.provider;
                updateModelDropdown(currentSelectedProvider);
                if (aiProviderStatusBadge) {
                    aiProviderStatusBadge.textContent = `PROVIDER: ${currentSelectedProvider.toUpperCase()}`;
                }
                playTactileClick('click');
            });
        });
    }

    if (aiKeyToggleBtn && aiApiKeyInput) {
        aiKeyToggleBtn.addEventListener('click', () => {
            if (aiApiKeyInput.type === 'password') {
                aiApiKeyInput.type = 'text';
                if (aiKeyEyeIcon) aiKeyEyeIcon.className = 'ph ph-eye-slash';
            } else {
                aiApiKeyInput.type = 'password';
                if (aiKeyEyeIcon) aiKeyEyeIcon.className = 'ph ph-eye';
            }
        });
    }

    if (aiTestConnBtn) {
        aiTestConnBtn.addEventListener('click', async () => {
            const keyVal = aiApiKeyInput ? aiApiKeyInput.value.trim() : '';
            const modelVal = aiModelSelect ? aiModelSelect.value : '';
            
            if (aiConnStatusMsg) {
                aiConnStatusMsg.style.display = 'block';
                aiConnStatusMsg.className = 'ai-conn-status';
                aiConnStatusMsg.textContent = 'Testing connection...';
            }

            try {
                const resp = await fetch(`${API_BASE_URL}/api/ai/test-connection`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        provider: currentSelectedProvider,
                        api_key: keyVal,
                        model: modelVal
                    })
                });

                const data = await resp.json();
                if (resp.ok && data.success) {
                    if (aiConnStatusMsg) {
                        aiConnStatusMsg.className = 'ai-conn-status success';
                        aiConnStatusMsg.textContent = `✅ Connected to ${currentSelectedProvider.toUpperCase()} (${data.model_used}) in ${data.latency_ms}ms!`;
                    }
                    playTactileClick('arpeggio');
                } else {
                    throw new Error(data.detail || 'Connection test failed');
                }
            } catch (err) {
                if (aiConnStatusMsg) {
                    aiConnStatusMsg.className = 'ai-conn-status error';
                    aiConnStatusMsg.textContent = `❌ ${err.message}`;
                }
                playTactileClick('error');
            }
        });
    }

    if (aiSaveConfigBtn) {
        aiSaveConfigBtn.addEventListener('click', () => {
            const customPromptInput = document.getElementById('ai-custom-prompt-input');
            const cfg = {
                provider: currentSelectedProvider,
                model: aiModelSelect ? aiModelSelect.value : '',
                framework: aiFrameworkSelect ? aiFrameworkSelect.value : 'vanilla',
                apiKey: aiApiKeyInput ? aiApiKeyInput.value.trim() : '',
                customInstructions: customPromptInput ? customPromptInput.value.trim() : ''
            };
            localStorage.setItem('accessifix_ai_config', JSON.stringify(cfg));
            
            if (aiSettingsModal) aiSettingsModal.setAttribute('hidden', 'true');
            playTactileClick('arpeggio');

            const led = document.getElementById('modal-led-indicator');
            if (led) {
                led.className = 'modal-led-status ok';
            }
        });
    }

    // Load initial config on page load
    loadSavedAiConfig();

    function escapeHTML(str) {
        if (!str) return '';
        return str.replace(/[&<>'"]/g, tag => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
        }[tag] || tag));
    }
});


