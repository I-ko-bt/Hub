(() => {
    const ns = window.RemoteApp;
    if (!ns) return;

    const { dom, state, applyMask } = ns;

    function getVolumeIconKey() {
        if (state.isMuted) return 'mute';
        if (state.volume <= 0) return 'silent';
        if (state.volume >= ns.MAX_VOLUME) return 'boost';
        if (state.volume > 14) return 'high';
        if (state.volume > 6) return 'mid';
        return 'low';
    }

    ns.syncVolumeVisual = function syncVolumeVisual() {
        const key = getVolumeIconKey();
        if (dom.volumeIcon && ns.volumeMasks) {
            applyMask(dom.volumeIcon, ns.volumeMasks[key]);
            dom.volumeIcon.dataset.volumeIcon = key;
        }

        if (dom.btnMute) dom.btnMute.setAttribute('aria-pressed', String(state.isMuted));
        if (dom.rockerVol) {
            dom.rockerVol.classList.remove('is-muted', 'overdrive', 'vol-low', 'vol-mid', 'vol-high');

            if (state.volume >= ns.MAX_VOLUME) {
                dom.rockerVol.classList.add('overdrive');
            } else if (state.volume > 14) {
                dom.rockerVol.classList.add('vol-high');
            } else if (state.volume > 6) {
                dom.rockerVol.classList.add('vol-mid');
            } else if (state.volume > 0) {
                dom.rockerVol.classList.add('vol-low');
            }

            if (state.isMuted) {
                dom.rockerVol.classList.add('is-muted');
            }
        }
    };

    ns.syncBrightnessVisual = function syncBrightnessVisual() {
        if (!dom.rockerBri) return;
        const ratio = ns.MAX_BRIGHTNESS > 0 ? state.brightness / ns.MAX_BRIGHTNESS : 0;
        dom.rockerBri.style.setProperty('--bri-ratio', ratio.toFixed(2));
        dom.rockerBri.classList.remove('bri-0', 'bri-max');

        if (state.brightness <= ns.MIN_BRIGHTNESS) {
            dom.rockerBri.classList.add('bri-0');
        } else if (state.brightness >= ns.MAX_BRIGHTNESS) {
            dom.rockerBri.classList.add('bri-max');
        }
    };

    ns.syncRockerBounds = function syncRockerBounds() {
        if (dom.btnVolDown) dom.btnVolDown.disabled = state.volume <= ns.MIN_VOLUME;
        if (dom.btnVolUp) dom.btnVolUp.disabled = state.volume >= ns.MAX_VOLUME;
        if (dom.btnBriDown) dom.btnBriDown.disabled = state.brightness <= ns.MIN_BRIGHTNESS;
        if (dom.btnBriUp) dom.btnBriUp.disabled = state.brightness >= ns.MAX_BRIGHTNESS;
    };

    ns.syncShuffleVisual = function syncShuffleVisual() {
        if (!dom.btnShuffle) return;
        dom.btnShuffle.classList.toggle('active', state.isShuffleActive);
        dom.btnShuffle.setAttribute('aria-pressed', String(state.isShuffleActive));
        if (dom.shuffleIcon && ns.shuffleMasks) {
            applyMask(dom.shuffleIcon, state.isShuffleActive ? ns.shuffleMasks.on : ns.shuffleMasks.off);
        }
    };

    ns.syncRepeatVisual = function syncRepeatVisual() {
        if (!dom.btnRepeat) return;
        const mode = (ns.repeatModes && ns.repeatModes[state.repeatIndex]) || 'off';
        dom.btnRepeat.classList.toggle('active', mode !== 'off');
        if (ns.repeatLabels) dom.btnRepeat.setAttribute('aria-label', ns.repeatLabels[mode] || mode);
        dom.btnRepeat.dataset.repeatMode = mode;
        if (dom.repeatIcon && ns.repeatMasks) {
            applyMask(dom.repeatIcon, ns.repeatMasks[mode]);
        }
    };

    ns.syncMacroState = function syncMacroState() {
        if (dom.macroAutomatic) {
            dom.macroAutomatic.classList.toggle('active', state.isMacroAutomaticActive);
            dom.macroAutomatic.setAttribute('aria-pressed', String(state.isMacroAutomaticActive));
        }
        if (dom.macroManual) {
            dom.macroManual.disabled = !state.isMacroAutomaticActive;
        }
        if (typeof ns.syncMacroAutomaticAnimation === 'function') {
            ns.syncMacroAutomaticAnimation();
        }
    };

    ns.flashMacroManual = function flashMacroManual() {
        const el = (dom && dom.macroManual) || document.getElementById('macro-manual');
        if (!el) return;
        el.classList.add('triggered');
        clearTimeout(el._triggerTimer);
        el._triggerTimer = setTimeout(() => el.classList.remove('triggered'), 120);
    };

    ns.applyRemoteState = function applyRemoteState(next) {
        if (!next || typeof next !== 'object') return;
        state.hasRemoteState = true;

        if (typeof next.isPlaying === 'boolean') state.isPlaying = next.isPlaying;
        if (typeof next.isMuted === 'boolean') state.isMuted = next.isMuted;
        if (typeof next.isShuffleActive === 'boolean') state.isShuffleActive = next.isShuffleActive;
        if (typeof next.volume === 'number') state.volume = next.volume;
        if (typeof next.brightness === 'number') state.brightness = next.brightness;
        if (typeof next.repeatIndex === 'number' && Array.isArray(ns.repeatModes)) {
            state.repeatIndex =
                ((next.repeatIndex % ns.repeatModes.length) + ns.repeatModes.length) %
                ns.repeatModes.length;
        }

        if (typeof next.isMacroAutomaticActive === 'boolean') {
            const prev = state.isMacroAutomaticActive;
            if (prev && !next.isMacroAutomaticActive && state.macroAutomaticFrameIndex !== 0) {
                state.macroAutomaticStopping = true;
            }
            state.isMacroAutomaticActive = next.isMacroAutomaticActive;
        }

        if (dom.btnPlay) {
            dom.btnPlay.classList.toggle('playing', state.isPlaying);
            dom.btnPlay.setAttribute('aria-pressed', String(state.isPlaying));
        }

        ns.syncVolumeVisual();
        ns.syncBrightnessVisual();
        ns.syncRockerBounds();
        ns.syncShuffleVisual();
        ns.syncRepeatVisual();
        ns.syncMacroState();
    };

    ns.applyRemoteEvent = function applyRemoteEvent(evt) {
        if (!evt || typeof evt !== 'object') return;

        if (evt.type === 'macro_manual' && evt.status === 'ok') {
            ns.flashMacroManual();
        } else if (evt.type === 'transport' && evt.action) {
            const el = document.querySelector(`[data-action="${evt.action.replace('_', '-')}"]`);
            if (el) {
                el.classList.add('triggered');
                setTimeout(() => el.classList.remove('triggered'), 120);
            }
        }

        console.log('[REMOTE EVENT]', evt);
    };

    ns.preloadIcons = function preloadIcons() {
        function extractCssUrl(cssUrl) {
            const match = String(cssUrl || '').match(/url\(["']?([^"')]+)["']?\)/i);
            return match ? match[1] : '';
        }

        const macroManualCss = ns.macroManualMaskUrl || 'url("./icons/macro-manual.png")';
        const maskUrls = [
            ...Object.values(ns.volumeMasks || {}),
            ...Object.values(ns.shuffleMasks || {}),
            ...Object.values(ns.repeatMasks || {}),
            macroManualCss,
        ]
            .map(extractCssUrl)
            .filter(Boolean);

        maskUrls.forEach((src) => {
            const img = new Image();
            img.decoding = 'sync';
            img.src = src;
        });

        const srcs = Array.isArray(ns.macroAutomaticSrcs) ? ns.macroAutomaticSrcs : [];
        if (srcs.length === 0) {
            console.warn('[MACRO AUTO] macroAutomaticSrcs is empty or missing.');
            state.macroAutomaticImages = [];
            return;
        }

        state.macroAutomaticImages = srcs.map((src, idx) => {
            const img = new Image();
            img.decoding = 'sync';
            img.onload = () => {
                if ((idx === state.macroAutomaticFrameIndex || state.macroAutomaticFrameIndex === 0) && typeof ns.drawMacroAutomaticFrame === 'function') {
                    ns.drawMacroAutomaticFrame(state.macroAutomaticFrameIndex);
                }
            };
            img.onerror = () => {
                console.warn('[MACRO AUTO] Failed to load icon frame:', src);
            };
            img.src = src;
            if (typeof img.decode === 'function') {
                img.decode().catch(() => { });
            }
            return img;
        });
    };
})();