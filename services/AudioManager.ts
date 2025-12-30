
/**
 * AUDIO MANAGER
 * Handles music and SFX playback via Web Audio API.
 * 
 * HOW TO ADD CUSTOM SOUNDS:
 * 1. Place your .mp3 or .wav files in a public/audio/ folder.
 * 2. Update the `SFX_CONFIG` and `MUSIC_PATH` below.
 */

const MUSIC_PATH = '/audio/background_music.mp3'; // e.g., 'audio/ambient_space.mp3'

interface SfxConfig {
    path: string;
    volume: number; // 0.0 to 1.0 (Base volume relative to global setting)
}

const SFX_CONFIG: Record<string, SfxConfig> = {
    'manipulator-grab': { path: '/audio/manipulator.ogg', volume: 0.4 },
    'robot-move':       { path: '/audio/bot_move.wav', volume: 0.3 },
    'engine-burn':      { path: '/audio/engine.mp3', volume: 0.2 },
    'resource-destroy': { path: '/audio/resource_destroyed.mp3', volume: 0.4 },
    
    // UI Sounds
    'ui-click':         { path: '/audio/ui_click.mp3', volume: 0.2 },
    'toast-alert':      { path: '/audio/notification.mp3', volume: 0.4 },
    'success-toast':    { path: '/audio/notification.mp3', volume: 0.6 },
    'error-toast':      { path: '/audio/error_toast.mp3', volume: 0.6 },

    // Lighting Sounds
    'power-up':         { path: '/audio/power_on.mp3', volume: 0.7 }, // Placeholder
    'power-down':       { path: '/audio/power_off.mp3', volume: 0.7 }, // Placeholder

    // Placeholders for other events
    'robot-pickup':     { path: '', volume: 0.5 },
    'robot-drop':       { path: '', volume: 0.5 },
    'door-open':        { path: '/audio/door.mp3', volume: 0.2 },
    'door-close':       { path: '/audio/door_close.mp3', volume: 0.2 },
    'task-completed':   { path: '/audio/task_completed.mp3', volume: 0.4 },
    'type-ui':   { path: '/audio/type_ui.wav', volume: 0.4 },
};

class AudioManager {
    private context: AudioContext;
    private buffers: Map<string, AudioBuffer> = new Map();
    private activeSources: Map<string, AudioBufferSourceNode[]> = new Map();
    
    private music: HTMLAudioElement;
    private musicVolume: number = 0.5;
    private sfxVolume: number = 0.5;
    private isPreloaded = false;

    constructor() {
        const AudioContextClass = (window.AudioContext || (window as any).webkitAudioContext);
        this.context = new AudioContextClass();
        
        this.music = new Audio();
        if (MUSIC_PATH) {
            this.music.src = this.resolvePath(MUSIC_PATH);
        }
        this.music.loop = true;
    }

    /**
     * Resolves paths for both Web (http) and Electron (file) environments.
     */
    private resolvePath(path: string): string {
        if (!path) return '';
        return path.startsWith('/') ? path.substring(1) : path;
    }

    /**
     * Preloads all SFX into memory as AudioBuffers.
     * Call this during the loading screen.
     */
    public async preloadAll() {
        if (this.isPreloaded) return;

        console.log("Audio: Starting Preload...");
        const promises = Object.entries(SFX_CONFIG).map(async ([id, config]) => {
            if (!config.path) return;
            try {
                const response = await fetch(this.resolvePath(config.path));
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                const arrayBuffer = await response.arrayBuffer();
                const audioBuffer = await this.context.decodeAudioData(arrayBuffer);
                this.buffers.set(id, audioBuffer);
            } catch (e) {
                // Silent fail for missing files, just warn
                console.warn(`Audio preload failed for ${id}:`, e);
            }
        });

        await Promise.all(promises);
        this.isPreloaded = true;
        console.log("Audio: Preload Complete.");
    }

    public setMusicVolume(vol: number) {
        this.musicVolume = Math.max(0, Math.min(1, vol));
        this.music.volume = this.musicVolume;
        if (this.musicVolume === 0) {
            this.music.pause();
        } else if (this.music.paused && this.music.src) {
            this.music.play().catch(e => console.warn("Audio play failed:", e));
        }
    }

    public setSfxVolume(vol: number) {
        this.sfxVolume = Math.max(0, Math.min(1, vol));
    }

    public getMusicVolume() { return this.musicVolume; }
    public getSfxVolume() { return this.sfxVolume; }

    public playMusic() {
        if (!MUSIC_PATH) return;

        const targetSrc = this.resolvePath(MUSIC_PATH);
        
        // Prevent restart if already playing
        if (this.music.src && this.music.src.endsWith(targetSrc)) {
            this.music.volume = this.musicVolume;
            if (this.music.paused && this.musicVolume > 0) {
                 this.music.play().catch(e => console.log("Music waiting for interaction"));
            }
            return;
        }

        this.music.src = targetSrc;
        this.music.volume = this.musicVolume;
        this.music.play().catch(e => console.log("Music waiting for interaction"));
    }

    /**
     * Plays a sound effect with spatial volume adjustment using Web Audio API.
     */
    public async playSfx(id: string, spatialVolume: number = 1.0) {
        // Fallback: If not preloaded (e.g. Menu clicks), try to load just-in-time
        if (!this.buffers.has(id)) {
            const config = SFX_CONFIG[id];
            if (!config || !config.path) return;
            try {
                const response = await fetch(this.resolvePath(config.path));
                const arrayBuffer = await response.arrayBuffer();
                const buffer = await this.context.decodeAudioData(arrayBuffer);
                this.buffers.set(id, buffer);
            } catch (e) {
                return; // Fail silently
            }
        }

        const buffer = this.buffers.get(id);
        if (!buffer) return;

        // Browser Autoplay Policy: Resume context if suspended
        if (this.context.state === 'suspended') {
            try { await this.context.resume(); } catch(e) {}
        }

        const source = this.context.createBufferSource();
        source.buffer = buffer;

        const gainNode = this.context.createGain();
        const config = SFX_CONFIG[id];
        
        // Final = Global Setting * Camera Distance Factor * Individual Sound Base Volume
        const finalVol = this.sfxVolume * spatialVolume * config.volume;
        gainNode.gain.value = Math.max(0, Math.min(1, finalVol));

        source.connect(gainNode);
        gainNode.connect(this.context.destination);
        
        source.start(0);

        // Track active sources for stopSfx
        if (!this.activeSources.has(id)) this.activeSources.set(id, []);
        this.activeSources.get(id)!.push(source);

        source.onended = () => {
            const list = this.activeSources.get(id);
            if (list) {
                const idx = list.indexOf(source);
                if (idx > -1) list.splice(idx, 1);
            }
        };
    }

    /**
     * Stops all playing instances of a specific sound ID.
     */
    public stopSfx(id: string) {
        const list = this.activeSources.get(id);
        if (list) {
            list.forEach(s => {
                try { s.stop(); } catch(e) {}
            });
            this.activeSources.set(id, []);
        }
    }
}

export const audioManager = new AudioManager();
