(() => {
    const ns = (window.RemoteApp = window.RemoteApp || {});

    ns.state = {
        isPlaying: false,
        isMuted: false,
        isMacroAutomaticActive: false,
        isShuffleActive: false,
        volume: 0,
        brightness: 0,
        repeatIndex: 0,
        hasRemoteState: false,

        macroAutomaticRafId: 0,
        macroAutomaticLastTick: 0,
        macroAutomaticFrameIndex: 0,
        macroAutomaticStopping: false,
        macroAutomaticImages: [],
        isPageHidden: document.hidden,
        fitRafId: 0,
    };

    ns.prefersReducedMotion = window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    ns.applyMask = function applyMask(el, url) {
        el.style.webkitMaskImage = url;
        el.style.maskImage = url;
    };
})();