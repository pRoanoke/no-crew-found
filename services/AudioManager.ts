
/**
 * AUDIO MANAGER
 * Handles music and SFX playback.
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
    private music: HTMLAudioElement;
    private sfxPool: HTMLAudioElement[] = [];
    private musicVolume: number = 0.5;
    private sfxVolume: number = 0.5;

    constructor() {
        this.music = new Audio();
        if (MUSIC_PATH) {
            this.music.src = this.resolvePath(MUSIC_PATH);
        }
        this.music.loop = true;
    }

    /**
     * Resolves paths for both Web (http) and Electron (file) environments.
     * In Electron/Vite (base: './'), assets should be requested relatively 
     * to index.html (e.g., 'audio/file.mp3') rather than absolute ('/audio/file.mp3').
     */
    private resolvePath(path: string): string {
        if (!path) return '';
        // If it starts with '/', strip it to make it relative to the document
        // This ensures it works in "dist/index.html" via file:// protocol
        return path.startsWith('/') ? path.substring(1) : path;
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
        
        // Prevent restart if already playing the same source
        // Note: src might be absolute in browser, so we check if it ends with the relative path
        if (this.music.src && this.music.src.endsWith(targetSrc)) {
            // Already loaded, just update volume and play if needed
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
     * Plays a sound effect with spatial volume adjustment.
     * @param id The key from SFX_CONFIG
     * @param spatialVolume A multiplier (0.0 to 1.0) based on camera distance.
     */
    public playSfx(id: string, spatialVolume: number = 1.0) {
        const config = SFX_CONFIG[id];
        if (!config || !config.path) return;

        // Simple pool to avoid creating infinite Audio objects
        let audio = this.sfxPool.find(a => a.ended || a.paused);
        if (!audio) {
            if (this.sfxPool.length < 15) { // Increased pool size
                audio = new Audio();
                this.sfxPool.push(audio);
            } else {
                audio = this.sfxPool[0]; // Steal oldest
            }
        }

        audio.src = this.resolvePath(config.path);
        
        // Final = Global Setting * Camera Distance Factor * Individual Sound Base Volume
        const finalVol = this.sfxVolume * spatialVolume * config.volume;
        audio.volume = Math.max(0, Math.min(1, finalVol));
        
        audio.play().catch(() => {});
    }


    /**
     * Stops all playing instances of a specific sound ID.
     * @param id The key from SFX_CONFIG
     */
    public stopSfx(id: string) {
        const config = SFX_CONFIG[id];
        if (!config || !config.path) return;

        const targetPath = this.resolvePath(config.path);

        this.sfxPool.forEach(audio => {
            if (!audio.paused && audio.src.endsWith(targetPath)) {
                audio.pause();
                audio.currentTime = 0;
            }
        });
    }
}

export const audioManager = new AudioManager();
