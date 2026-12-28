(() => {
    const ns = (window.RemoteApp = window.RemoteApp || {});

    ns.MIN_VOLUME = 0;
    ns.MAX_VOLUME = 19;
    ns.MIN_BRIGHTNESS = 0;
    ns.MAX_BRIGHTNESS = 4;

    ns.MACRO_AUTOMATIC_FRAME_COUNT = 16;
    ns.MACRO_AUTOMATIC_FRAME_MS = 40;

    // Xóa key cũ dùng chung trong localStorage nếu có để tránh xung đột phiên giữa các tab
    try {
        localStorage.removeItem('remote_client_id');
    } catch (_) { }

    let tabClientId = '';
    try {
        const savedTabId = sessionStorage.getItem('remote_tab_client_id');
        tabClientId = savedTabId || `web-${Date.now().toString(36)}-${Math.random().toString(16).slice(2, 8)}`;
        if (!savedTabId) sessionStorage.setItem('remote_tab_client_id', tabClientId);
    } catch (_) {
        tabClientId = `web-${Date.now().toString(36)}-${Math.random().toString(16).slice(2, 8)}`;
    }

    ns.MQTT_CONFIG = {
        brokerUrl: 'wss://fc62f606.aka.ap-southeast-1.emqxsl.com:8084/mqtt',
        clientId: tabClientId,
        username: 'web',
        password: '12345678',
        topicCmd: 'h/c',
        topicState: 'h/s',
    };

    ns.TAB_SYNC_CHANNEL = 'remote_app_tab_sync_v1';

    // Client -> Device (0x01..0x0E)
    ns.CMD_CODES = {
        play_toggle: 0x01,
        mute_toggle: 0x02,
        shuffle_toggle: 0x03,
        macro_auto_toggle: 0x04,
        repeat_cycle: 0x05,
        vol_up: 0x06,
        vol_down: 0x07,
        bri_up: 0x08,
        bri_down: 0x09,
        macro_manual: 0x0a,
        prev: 0x0b,
        next: 0x0c,
        seek_back: 0x0d,
        seek_forward: 0x0e,
    };

    // Chu kỳ lặp khi nhấn giữ (ms)
    ns.HOLD_INTERVALS_MS = {
        prev: 500,
        next: 500,
        seek_back: 500,
        seek_forward: 500,
        vol_up: 100,
        vol_down: 100,
    };

    // Device -> Client trên cùng topic h/c (0x80..0x85)
    ns.EVENT_CODES = {
        0x80: { type: 'macro_manual', status: 'ok', label: 'MACRO MANUAL' },
        0x81: { type: 'macro_manual', status: 'blocked', label: 'MACRO MANUAL' },
        0x82: { type: 'transport', action: 'prev' },
        0x83: { type: 'transport', action: 'next' },
        0x84: { type: 'transport', action: 'seek_back' },
        0x85: { type: 'transport', action: 'seek_forward' },
    };

    ns.volumeMasks = {
        mute: 'url("./icons/vol-mute.png")',
        silent: 'url("./icons/vol-silent.png")',
        low: 'url("./icons/vol-low.png")',
        mid: 'url("./icons/vol-mid.png")',
        high: 'url("./icons/vol-high.png")',
        boost: 'url("./icons/vol-boost.png")',
    };

    ns.shuffleMasks = {
        off: 'url("./icons/shuffle-off.png")',
        on: 'url("./icons/shuffle-on.png")',
    };

    ns.repeatModes = ['off', 'all', 'album', 'track'];
    ns.repeatLabels = {
        off: 'Lặp lại: Tắt',
        all: 'Lặp lại: Tất cả',
        album: 'Lặp lại: Album',
        track: 'Lặp lại: Một bài',
    };
    ns.repeatMasks = {
        off: 'url("./icons/repeat-off.png")',
        all: 'url("./icons/repeat-all.png")',
        album: 'url("./icons/repeat-album.png")',
        track: 'url("./icons/repeat-track.png")',
    };

    ns.macroAutomaticSrcs = Array.from(
        { length: ns.MACRO_AUTOMATIC_FRAME_COUNT },
        (_, i) => `./icons/macro-automatic-${i}.png`
    );

    ns.transportCmds = {
        prev: 'prev',
        next: 'next',
        'seek-back': 'seek_back',
        'seek-forward': 'seek_forward',
    };
})();