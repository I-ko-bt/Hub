(() => {
    const ns = (window.RemoteApp = window.RemoteApp || {});
    let client = null;
    let tabChannel = null;
    let lastStateSig = '';
    let lastStateAt = 0;
    let lastEventSig = '';
    let lastEventAt = 0;

    function unpackState(buf) {
        if (!buf || buf.byteLength < 2) return null;
        const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
        const word = view.getUint16(0, true);
        return {
            isPlaying: Boolean(word & 1),
            isMuted: Boolean((word >> 1) & 1),
            isMacroAutomaticActive: Boolean((word >> 2) & 1),
            isShuffleActive: Boolean((word >> 3) & 1),
            repeatIndex: (word >> 4) & 0x3,
            volume: (word >> 6) & 0x1f,
            brightness: (word >> 11) & 0x7,
        };
    }

    function stateSignature(s) {
        return [
            s.isPlaying ? 1 : 0,
            s.isMuted ? 1 : 0,
            s.isMacroAutomaticActive ? 1 : 0,
            s.isShuffleActive ? 1 : 0,
            s.repeatIndex,
            s.volume,
            s.brightness,
        ].join('|');
    }

    function emitState(nextState, handlers, source, broadcast = false) {
        if (!nextState) return;
        const now = Date.now();
        const sig = stateSignature(nextState);

        // Chống áp dụng trùng lặp nếu cả MQTT lẫn BroadcastChannel cùng nhận trong cửa sổ ngắn
        if (sig === lastStateSig && now - lastStateAt < 80 && source !== 'local-force') {
            return;
        }
        lastStateSig = sig;
        lastStateAt = now;

        if (typeof handlers.onState === 'function') {
            handlers.onState(nextState);
        }

        if (broadcast && tabChannel) {
            try {
                tabChannel.postMessage({
                    type: 'state',
                    payload: nextState,
                    ts: now,
                    senderClientId: ns.MQTT_CONFIG?.clientId || '',
                });
            } catch (_) { }
        }
    }

    function emitEvent(evt, handlers, source, broadcast = false) {
        if (!evt) return;
        const now = Date.now();
        const sig = JSON.stringify(evt);

        if (sig === lastEventSig && now - lastEventAt < 80 && source !== 'local-force') {
            return;
        }
        lastEventSig = sig;
        lastEventAt = now;

        if (typeof handlers.onEvent === 'function') {
            handlers.onEvent(evt);
        }

        if (broadcast && tabChannel) {
            try {
                tabChannel.postMessage({
                    type: 'event',
                    payload: evt,
                    ts: now,
                    senderClientId: ns.MQTT_CONFIG?.clientId || '',
                });
            } catch (_) { }
        }
    }

    function setupTabSync(handlers) {
        if (typeof BroadcastChannel === 'undefined') return;
        if (tabChannel) {
            try {
                tabChannel.close();
            } catch (_) { }
        }

        const channelName = ns.TAB_SYNC_CHANNEL || 'remote_app_tab_sync_v1';
        tabChannel = new BroadcastChannel(channelName);

        tabChannel.onmessage = (event) => {
            const msg = event?.data;
            if (!msg || typeof msg !== 'object') return;
            if (msg.senderClientId && msg.senderClientId === ns.MQTT_CONFIG?.clientId) return;

            if (msg.type === 'state') {
                emitState(msg.payload, handlers, 'broadcast', false);
            } else if (msg.type === 'event') {
                emitEvent(msg.payload, handlers, 'broadcast', false);
            }
        };
    }

    ns.initMqtt = function initMqtt(cfg, handlers = {}) {
        setupTabSync(handlers);

        if (!window.mqtt) {
            console.warn('MQTT.js chưa được nạp, UI vẫn chạy ở chế độ đồng bộ tab.');
            return;
        }

        try {
            client = window.mqtt.connect(cfg.brokerUrl, {
                clientId: cfg.clientId,
                username: cfg.username,
                password: cfg.password,
                clean: true,
                keepalive: 180,
                reconnectPeriod: 5000,
                connectTimeout: 4000,
            });
        } catch (err) {
            console.warn('Không thể khởi tạo MQTT, giữ UI offline:', err);
            return;
        }

        client.on('connect', () => {
            client.subscribe([cfg.topicState, cfg.topicCmd], { qos: 0 }, (err) => {
                if (err) console.warn('MQTT subscribe lỗi:', err);
            });
            if (typeof handlers.onConnect === 'function') handlers.onConnect();
        });

        client.on('message', (topic, payloadBuf) => {
            if (!payloadBuf || payloadBuf.length === 0) return;

            if (topic === cfg.topicState) {
                const nextState = unpackState(payloadBuf);
                if (nextState) {
                    emitState(nextState, handlers, 'mqtt', true);
                }
            } else if (topic === cfg.topicCmd) {
                const code = payloadBuf[0];
                // Chỉ xử lý dải event từ thiết bị (0x80+), bỏ qua lệnh cmd echo
                if (code >= 0x80) {
                    const evt = ns.EVENT_CODES && ns.EVENT_CODES[code];
                    if (evt) {
                        emitEvent(evt, handlers, 'mqtt', true);
                    }
                }
            }
        });

        client.on('offline', () => {
            // Không chạm vào icon/mask hay ẩn nút để giao diện giữ nguyên
        });

        client.on('error', (err) => {
            console.warn('MQTT error (UI vẫn hiển thị):', err?.message || err);
        });
    };

    ns.publishCmdCode = function publishCmdCode(code) {
        if (!client || !client.connected) {
            console.warn('MQTT chưa kết nối, bỏ qua lệnh:', code);
            return;
        }
        if (typeof code !== 'number' || code >= 0x80) return;
        const buf = Uint8Array.from([code & 0x7f]);
        client.publish(ns.MQTT_CONFIG.topicCmd, buf, { qos: 0, retain: false });
    };

    ns.disconnectMqtt = function disconnectMqtt() {
        if (client) {
            client.end(true);
            client = null;
        }
        if (tabChannel) {
            try {
                tabChannel.close();
            } catch (_) { }
            tabChannel = null;
        }
    };
})();