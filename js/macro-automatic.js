(() => {
    const ns = window.RemoteApp;
    if (!ns) return;

    const { dom, state } = ns;
    const CANVAS_CSS_SIZE = 44;

    function getMacroContext() {
        if (ns.macroCtx) return ns.macroCtx;
        const canvas = dom && dom.macroAutomaticCanvas;
        if (!canvas || typeof canvas.getContext !== 'function') return null;
        ns.macroCtx = canvas.getContext('2d');
        return ns.macroCtx;
    }

    function getFrameCount() {
        const images = Array.isArray(state.macroAutomaticImages) ? state.macroAutomaticImages : [];
        const configured = Number(ns.MACRO_AUTOMATIC_FRAME_COUNT);
        if (Number.isFinite(configured) && configured > 0) return configured;
        return Math.max(images.length, 1);
    }

    function getFrameMs() {
        const ms = Number(ns.MACRO_AUTOMATIC_FRAME_MS);
        return Number.isFinite(ms) && ms > 0 ? ms : 100;
    }

    function ensureCanvasDpr() {
        const canvas = dom && dom.macroAutomaticCanvas;
        const ctx = getMacroContext();
        if (!canvas || !ctx) return 1;

        const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1), 3);
        const targetW = Math.round(CANVAS_CSS_SIZE * dpr);
        const targetH = Math.round(CANVAS_CSS_SIZE * dpr);

        if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        return dpr;
    }

    function getMacroColor() {
        const el = dom && dom.macroAutomatic;
        if (!el) return '#fdba74';
        const style = getComputedStyle(el);
        return (
            state.isMacroAutomaticActive
                ? style.getPropertyValue('--macro-automatic-active-text')
                : style.getPropertyValue('--macro-automatic-text')
        ).trim() || '#fdba74';
    }

    ns.drawMacroAutomaticFrame = function drawMacroAutomaticFrame(frameIndex) {
        const ctx = getMacroContext();
        if (!ctx) return;

        ensureCanvasDpr();
        const images = Array.isArray(state.macroAutomaticImages) ? state.macroAutomaticImages : [];
        const safeIndex = images.length > 0 ? ((frameIndex % images.length) + images.length) % images.length : 0;
        const img = images[safeIndex];

        ctx.clearRect(0, 0, CANVAS_CSS_SIZE, CANVAS_CSS_SIZE);
        if (!img || !img.complete || img.naturalWidth === 0) return;

        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = getMacroColor();
        ctx.fillRect(0, 0, CANVAS_CSS_SIZE, CANVAS_CSS_SIZE);

        ctx.globalCompositeOperation = 'destination-in';
        ctx.drawImage(img, 0, 0, CANVAS_CSS_SIZE, CANVAS_CSS_SIZE);
        ctx.globalCompositeOperation = 'source-over';
    };

    function stopMacroAutomaticLoop() {
        if (state.macroAutomaticRafId) {
            cancelAnimationFrame(state.macroAutomaticRafId);
            state.macroAutomaticRafId = 0;
        }
    }

    ns.pauseMacroAutomaticLoop = function pauseMacroAutomaticLoop() {
        stopMacroAutomaticLoop();
        state.macroAutomaticLastTick = 0;
    };

    ns.syncMacroAutomaticAnimation = function syncMacroAutomaticAnimation() {
        stopMacroAutomaticLoop();

        const reduced = Boolean(ns.prefersReducedMotion && ns.prefersReducedMotion.matches);
        const frameCount = getFrameCount();
        const frameMs = getFrameMs();

        if (
            !state.isMacroAutomaticActive &&
            (!state.macroAutomaticStopping || state.macroAutomaticFrameIndex === 0 || reduced)
        ) {
            state.macroAutomaticStopping = false;
            state.macroAutomaticFrameIndex = 0;
            ns.drawMacroAutomaticFrame(0);
            return;
        }

        if (state.isMacroAutomaticActive) {
            state.macroAutomaticStopping = false;
        }

        ns.drawMacroAutomaticFrame(state.macroAutomaticFrameIndex);
        if (reduced || state.isPageHidden) return;

        state.macroAutomaticLastTick = performance.now();

        const step = (now) => {
            if (state.isPageHidden) {
                ns.pauseMacroAutomaticLoop();
                return;
            }

            const rawElapsed = state.macroAutomaticLastTick ? now - state.macroAutomaticLastTick : 0;
            const elapsed = Math.min(rawElapsed, frameMs * 2);

            if (elapsed >= frameMs) {
                state.macroAutomaticLastTick = now - (elapsed % frameMs);
                state.macroAutomaticFrameIndex = (state.macroAutomaticFrameIndex + 1) % frameCount;
                ns.drawMacroAutomaticFrame(state.macroAutomaticFrameIndex);

                if (!state.isMacroAutomaticActive && state.macroAutomaticFrameIndex === 0) {
                    state.macroAutomaticStopping = false;
                    ns.pauseMacroAutomaticLoop();
                    return;
                }
            }
            state.macroAutomaticRafId = requestAnimationFrame(step);
        };

        state.macroAutomaticRafId = requestAnimationFrame(step);
    };
})();