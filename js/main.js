(() => {
    const ns = window.RemoteApp = window.RemoteApp || {};
    const { state } = ns;

    function handleVisibilityChange() {
        const nextHidden = document.hidden;
        if (nextHidden === state.isPageHidden) return;
        state.isPageHidden = nextHidden;

        if (state.isPageHidden) {
            ns.pauseMacroAutomaticLoop();
        } else {
            ns.syncMacroAutomaticAnimation();
            ns.scheduleFitHandset();
        }
    }

    function canSendCommand(el, cmdKey) {
        if (!el || el.disabled) return false;
        if (cmdKey === 'macro_manual' && !state.isMacroAutomaticActive) return false;
        return true;
    }

    function dispatchCommand(cmdKey, code) {
        ns.publishCmdCode(code);
        if (cmdKey === 'macro_manual' && typeof ns.flashMacroManual === 'function') {
            ns.flashMacroManual();
        }
    }

    function bindHoldCommand(el, cmdKey, intervalMs) {
        const code = ns.CMD_CODES && ns.CMD_CODES[cmdKey];
        if (code === undefined) return;

        let holdTimer = null;
        let repeatTimer = null;
        let didRepeat = false;
        let activePointerId = null;

        const clearTimers = () => {
            if (holdTimer) {
                clearTimeout(holdTimer);
                holdTimer = null;
            }
            if (repeatTimer) {
                clearInterval(repeatTimer);
                repeatTimer = null;
            }
        };

        const stopHold = (pointerId) => {
            if (pointerId !== undefined && activePointerId !== pointerId) return;
            activePointerId = null;
            clearTimers();
        };

        el.addEventListener('pointerdown', (e) => {
            if (!canSendCommand(el, cmdKey)) return;
            if (e.pointerType === 'mouse' && e.button !== 0) return;

            activePointerId = e.pointerId;
            didRepeat = false;
            try {
                el.setPointerCapture(e.pointerId);
            } catch (_) { }

            dispatchCommand(cmdKey, code);

            holdTimer = setTimeout(() => {
                repeatTimer = setInterval(() => {
                    if (!canSendCommand(el, cmdKey) || state.isPageHidden) {
                        stopHold();
                        return;
                    }
                    didRepeat = true;
                    dispatchCommand(cmdKey, code);
                }, intervalMs);
            }, intervalMs);
        });

        el.addEventListener('pointerup', (e) => {
            const wasRepeating = didRepeat;
            stopHold(e.pointerId);
            if (wasRepeating) {
                el.dataset.skipNextClick = '1';
            }
        });

        el.addEventListener('pointercancel', (e) => stopHold(e.pointerId));
        el.addEventListener('lostpointercapture', () => stopHold());
        window.addEventListener('blur', () => stopHold());

        el.addEventListener('click', (e) => {
            if (el.dataset.skipNextClick === '1') {
                delete el.dataset.skipNextClick;
                e.preventDefault();
                return;
            }
            if (e.detail === 0 && canSendCommand(el, cmdKey)) {
                dispatchCommand(cmdKey, code);
            }
        });
    }

    const holdIntervals = ns.HOLD_INTERVALS_MS || {};

    document.querySelectorAll('[data-action]').forEach((btn) => {
        const cmdKey = ns.transportCmds && ns.transportCmds[btn.dataset.action];
        if (!cmdKey) return;
        bindHoldCommand(btn, cmdKey, holdIntervals[cmdKey] ?? 500);
    });

    document.querySelectorAll('[data-cmd]').forEach((btn) => {
        const cmdKey = btn.dataset.cmd;
        if (!cmdKey) return;
        bindHoldCommand(btn, cmdKey, holdIntervals[cmdKey] ?? 100);
    });

    ns.preloadIcons();
    if (typeof ns.syncVolumeVisual === 'function') ns.syncVolumeVisual();
    if (typeof ns.syncBrightnessVisual === 'function') ns.syncBrightnessVisual();
    if (typeof ns.syncRockerBounds === 'function') ns.syncRockerBounds();
    if (typeof ns.syncShuffleVisual === 'function') ns.syncShuffleVisual();
    if (typeof ns.syncRepeatVisual === 'function') ns.syncRepeatVisual();
    if (typeof ns.syncMacroState === 'function') ns.syncMacroState();
    ns.scheduleFitHandset();

    ns.initMqtt(ns.MQTT_CONFIG, {
        onConnect: () => console.log('MQTT connected to EMQX Cloud'),
        onState: (payload) => ns.applyRemoteState(payload),
        onEvent: (payload) => ns.applyRemoteEvent(payload),
    });

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', () => ns.disconnectMqtt());

    if (ns.prefersReducedMotion && ns.prefersReducedMotion.addEventListener) {
        ns.prefersReducedMotion.addEventListener('change', ns.syncMacroAutomaticAnimation);
    }
    if ('ResizeObserver' in window) {
        new ResizeObserver(ns.scheduleFitHandset).observe(ns.dom.stage);
    } else {
        window.addEventListener('resize', ns.scheduleFitHandset);
    }
    if (ns._iosGuardBound) return;
    ns._iosGuardBound = true;

    let lastTouchEnd = 0;

    document.addEventListener('contextmenu', (e) => {
        if (e.target && e.target.closest('button, .handset')) {
            e.preventDefault();
        }
    }, { passive: false });

    document.addEventListener('selectstart', (e) => {
        if (e.target && e.target.closest('button, .handset')) {
            e.preventDefault();
        }
    }, { passive: false });

    document.addEventListener('touchstart', (e) => {
        const btn = e.target && e.target.closest('button[data-cmd], button[data-action]');
        if (btn && e.cancelable) {
            e.preventDefault();
        }
    }, { passive: false });

    document.addEventListener('dblclick', (e) => {
        if (e.cancelable) {
            e.preventDefault();
        }
    }, { passive: false });

    document.addEventListener('touchend', (e) => {
        const target = e.target;
        const disabledBtn = target && target.closest('button:disabled, button[disabled]');
        const onInteractiveBtn = target && target.closest('button:not(:disabled):not([disabled])');

        if (disabledBtn || !onInteractiveBtn) {
            const now = Date.now();
            if (now - lastTouchEnd <= 350 && e.cancelable) {
                e.preventDefault();
            }
            lastTouchEnd = now;
        }
    }, { passive: false });
})();