(() => {
    const ns = window.RemoteApp;

    function send(key) {
        const code = ns.CMD_CODES && ns.CMD_CODES[key];
        if (code !== undefined) {
            ns.publishCmdCode(code);
        }
    }

    window.togglePlay = () => send('play_toggle');
    window.toggleMacroAutomatic = () => send('macro_auto_toggle');
    window.triggerMacro = () => send('macro_manual');
    window.toggleShuffle = () => send('shuffle_toggle');
    window.cycleRepeat = () => send('repeat_cycle');
    window.toggleMute = () => send('mute_toggle');

    window.changeVolume = (delta) => {
        send(Number(delta) >= 0 ? 'vol_up' : 'vol_down');
    };

    window.changeBrightness = (delta) => {
        send(Number(delta) >= 0 ? 'bri_up' : 'bri_down');
    };
})();