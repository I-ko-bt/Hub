(() => {
    const ns = window.RemoteApp = window.RemoteApp || {};
    const dom = ns.dom = ns.dom || {};
    const state = ns.state = ns.state || {};

    function getMacroCanvasSize() {
        const cfg = ns.platformConfig;
        return (cfg && typeof cfg.macroCanvasSize === 'number') ? cfg.macroCanvasSize : 22;
    }

    function resolveElements() {
        if (!dom.stage) {
            dom.stage = document.getElementById('viewportStage');
        }
        if (!dom.handset) {
            dom.handset = document.getElementById('handset');
        }
    }

    ns.syncCanvasDpr = function syncCanvasDpr(canvas, cssSize = getMacroCanvasSize()) {
        if (!canvas) return 1;
        const dpr = Math.min(window.devicePixelRatio || 1, 3);
        const targetW = Math.round(cssSize * dpr);
        const targetH = Math.round(cssSize * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
        }
        return dpr;
    };

    ns.fitHandsetToViewport = function fitHandsetToViewport() {
        resolveElements();
        const stage = dom.stage;
        const handset = dom.handset;
        if (!stage || !handset) return;

        handset.style.zoom = '';
        handset.style.transform = 'none';
        handset.style.transformOrigin = 'center center';

        const baseWidth = handset.offsetWidth;
        const baseHeight = handset.offsetHeight;

        const stageStyle = getComputedStyle(stage);
        const padX =
            (parseFloat(stageStyle.paddingLeft) || 0) +
            (parseFloat(stageStyle.paddingRight) || 0);
        const padY =
            (parseFloat(stageStyle.paddingTop) || 0) +
            (parseFloat(stageStyle.paddingBottom) || 0);

        const availW = Math.max(0, stage.clientWidth - padX);
        const availH = Math.max(0, stage.clientHeight - padY);

        if (baseWidth > 0 && baseHeight > 0 && availW > 0 && availH > 0) {
            const maxScale = 2.5;
            const minScale = 0.25;
            const rawScale = Math.min(availW / baseWidth, availH / baseHeight, maxScale);
            const scale = Math.max(minScale, rawScale);

            if (Math.abs(scale - 1) < 0.005) {
                handset.style.transform = 'none';
            } else {
                handset.style.transform = `scale(${scale.toFixed(4)})`;
            }
        }

        const macroCanvas = document.getElementById('macroAutomaticCanvas');
        if (macroCanvas) {
            ns.syncCanvasDpr(macroCanvas, getMacroCanvasSize());
            if (typeof ns.drawMacroAutomaticFrame === 'function') {
                ns.drawMacroAutomaticFrame(state.macroAutomaticFrameIndex || 0);
            }
        }
    };

    ns.scheduleFitHandset = function scheduleFitHandset() {
        if (state.fitRafId) {
            cancelAnimationFrame(state.fitRafId);
        }
        state.fitRafId = requestAnimationFrame(() => {
            state.fitRafId = 0;
            ns.fitHandsetToViewport();
        });
    };

    ns.initViewportFit = function initViewportFit() {
        resolveElements();
        const stage = dom.stage;
        const handset = dom.handset;
        if (!stage || !handset) return;

        if (!state._viewportFitBound) {
            state._viewportFitBound = true;

            window.addEventListener('resize', ns.scheduleFitHandset, { passive: true });
            window.addEventListener('orientationchange', ns.scheduleFitHandset, { passive: true });
            document.addEventListener('DOMContentLoaded', ns.scheduleFitHandset);
            window.addEventListener('load', ns.scheduleFitHandset);

            if (window.visualViewport) {
                window.visualViewport.addEventListener('resize', ns.scheduleFitHandset, { passive: true });
            }

            if (typeof ResizeObserver !== 'undefined') {
                const observer = new ResizeObserver(ns.scheduleFitHandset);
                observer.observe(stage);
                state._viewportResizeObserver = observer;
            }
        }

        ns.scheduleFitHandset();
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', ns.initViewportFit, { once: true });
    } else {
        ns.initViewportFit();
    }
})();