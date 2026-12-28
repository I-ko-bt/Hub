(() => {
    const ns = window.RemoteApp = window.RemoteApp || {};
    ns.platform = 'desktop';
    ns.platformConfig = {
        macroCanvasSize: 32,
    };

    document.addEventListener('keydown', (e) => {
        if (ns.platform !== 'desktop') return;
        if (e.repeat) return;
        const tag = (e.target && e.target.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

        if (e.code === 'Space' && typeof window.togglePlay === 'function') {
            e.preventDefault();
            window.togglePlay();
        }
    });
})();