(() => {
    const ns = (window.RemoteApp = window.RemoteApp || {});

    ns.dom = {
        stage: document.getElementById('viewportStage'),
        handset: document.getElementById('handset'),
        btnPlay: document.getElementById('btnPlay'),
        btnBriUp: document.getElementById('btnBriUp'),
        btnBriDown: document.getElementById('btnBriDown'),
        btnVolUp: document.getElementById('btnVolUp'),
        btnVolDown: document.getElementById('btnVolDown'),
        btnMute: document.getElementById('btnMute'),
        volumeIcon: document.getElementById('volumeIcon'),
        btnShuffle: document.getElementById('btnShuffle'),
        shuffleIcon: document.getElementById('shuffleIcon'),
        btnRepeat: document.getElementById('btnRepeat'),
        repeatIcon: document.getElementById('repeatIcon'),
        macroAutomatic: document.getElementById('macro-automatic'),
        macroAutomaticCanvas: document.getElementById('macroAutomaticCanvas'),
        macroManual: document.getElementById('macro-manual'),
        rockerBri: document.querySelector('.rocker-bri'),
        rockerVol: document.querySelector('.rocker-vol'),
    };

    ns.macroCtx = ns.dom.macroAutomaticCanvas.getContext('2d');
})();