import { MSEPlayer } from "../players/mse-player.js";
import { HLSServerMuxingPlayer } from "../players/hls-server-mux-player.js";
import { BrowserPlayer } from "../players/browser-player.js";
import { ServerMuxPlayer } from "../players/server-mux-player";

function detectBrowser() {
  const ua = navigator.userAgent;
  const isSafari = /^((?!chrome|android).)*safari/i.test(ua);
  let version = 0;

  if (isSafari) {
    const match = ua.match(/Version\/(\d+)/);
    if (match) version = parseInt(match[1], 10);
  }

  return { isSafari, version };
}

export class ErmisPlayer {
  constructor(options) {
    this.options = options;
    this.target = options.target; // React Native component reference
    this.streamId = options.streamId;
    this.workerPath = options.workerPath || "dist/workers";
    this.hostUrl = options.hostUrl || "https://streaming.ermis.network";
    this.wsUrl = options.wsUrl || null;
    this.host = options.host || "main";
    this.logPath = options.logPath || "/log-collector/log-ingest";
    this.logHost = options.logHost || null;
    this.mediaPlayerId = options.mediaPlayerId;
    this.state = "idle";
    this.currentPlayer = null;
    this.streamInfo = null;
    this._publishCheckInterval = null;

    // Expose overlay and controls to child players
    this.playBtnPublic = null;
    this.loadingSpinnerPublic = null;
    this.overlayPublic = null;
    this.token = options.token || null;

    this._initStreamInfo();
    this._detectBrowser();
    // Skip _initUI() for React Native - UI will be handled by React Native component
  }

  // --- PUBLIC API ---

  async play() {
    
    if (!this.streamInfo) {
      console.log("Stream info not initialized, fetching...");
      this._showLoading();
      // await this._initStreamInfo();
      if (this.state === "error") return;
    }

    if (this.streamInfo && !this.streamInfo.is_published) {
      console.warn("Stream not published yet");
      return;
    }

    this.state = "loading";
    this._showLoading();
    this._selectPlayer(this.streamInfo);
  }

  stop() {
    this.state = "stopped";
    this._cleanup();
    this._showOverlay();
  }

  destroy() {
    if (this._publishCheckInterval) {
      clearInterval(this._publishCheckInterval);
      this._publishCheckInterval = null;
    }

    if (this._clockInterval) {
      clearInterval(this._clockInterval);
      this._clockInterval = null;
    }

    this.stop();
    // No need to clear innerHTML in React Native
    this.currentPlayer = null;
    this.state = "destroyed";
  }

  setHost(host) {
    this.host = host;
    if (this.state === "playing") this.play();
  }

  logEvent(level, event, detail = {}, streamId = null) {
    const id = streamId || this.streamId;
    const logUrl = this.logHost
      ? `${this.logHost}${this.logPath}`
      : `${this.hostUrl}${this.logPath}`;

    // Log to server
    fetch(logUrl, {
      method: "POST",
      body: JSON.stringify({
        log_level: level,
        service_name: "ermis-player",
        extra_labels: { stream_id: id },
        data: {
          timestamp: Date.now(),
          event,
          user_agent: navigator.userAgent,
          detail,
        },
      }),
      headers: { "Content-Type": "application/json" },
    }).catch((err) => console.warn("Log error:", err));

    // Log to console
    console.log(`[ErmisPlayer] ${id} ${level.toUpperCase()}: ${event}`, detail);
  }

  async _initStreamInfo() {
    try {
      this.streamInfo = await this._fetchStreamInfo(this.streamId);
      console.log("Stream info:", this.streamInfo);

      await this._fetchStreamWsUrl(this.streamId);

      // Update title in React Native component
      this._notifyStateChange();

      this.state = "ready";
      this._updatePlayBtnByPublish();
    } catch (e) {
      console.error("Error fetching stream info:", e);
      this._showError("Stream not found");
      this.state = "error";
    }
  }

  _updatePlayBtnByPublish() {
    // Update state for React Native component
    if (this.streamInfo && this.streamInfo.is_published) {
      this.statusMessage = null;
      
      if (this._publishCheckInterval) {
        clearInterval(this._publishCheckInterval);
        this._publishCheckInterval = null;
      }
      // this.play();
    } else {
      this.statusMessage = "Stream has not started yet. Please wait...";

      if (!this._publishCheckInterval) {
        this._publishCheckInterval = setInterval(async () => {
          try {
            const info = await this._fetchStreamInfo(this.streamId);
            if (info.is_published) {
              this.streamInfo.is_published = true;
              this._updatePlayBtnByPublish();
            }
          } catch (e) {
            console.warn("Error checking publish status:", e);
          }
        }, 3000);
      }
    }
    
    // Notify React Native component of state change
    this._notifyStateChange();
  }

  _getStreamIdFromPath() {
    const streamId = window.location.pathname
      ? window.location.pathname.replace("/", "")
      : null;
    return streamId;
  }

  _initUI() {
    // Skip HTML UI initialization for React Native
    // UI will be handled by React Native component
    console.log("ErmisPlayer UI initialized for React Native");
    
    // Start clock for React Native
    this._startClock();
  }

  _injectStyles() {
    // Skip CSS injection for React Native
    // Styles will be handled by React Native StyleSheet
    console.log("Styles skipped for React Native");
  }

  _startClock() {
    if (this._clockInterval) clearInterval(this._clockInterval);

    const updateClock = () => {
      // Update clock for React Native component
      this.currentTime = new Date().toLocaleTimeString();
      this._notifyStateChange();
    };

    updateClock();
    this._clockInterval = setInterval(updateClock, 1000);
  }

  _showLoading() {
    this.isLoading = true;
    this._notifyStateChange();
  }

  _showOverlay() {
    this.showOverlay = true;
    this._notifyStateChange();
  }

  _hideOverlay() {
    this.showOverlay = false;
    this._notifyStateChange();
  }

  _showError(msg) {
    this.error = msg;
    this._notifyStateChange();
  }

  _detectBrowser() {
    this.browserInfo = detectBrowser();
  }

  async _fetchStreamInfo(id) {
    const url = `${this.hostUrl}/stream-gate/streams/${id}`;
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${this.token}`,
      },
    });

    if (!res.ok) throw new Error("Stream not found");
    return await res.json();
  }

  async _fetchStreamWsUrl(id) {
    const url = `${this.hostUrl}/stream-gate/streams/${id}/ws-url`;
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${this.token}`,
      },
    });

    if (!res.ok) throw new Error("Stream not found");

    const data = await res.json();
    this.streamInfo.originUrl = data.origin_url;
    this.streamInfo.workerUrl = this.wsUrl ? this.wsUrl : data.worker_url;
  }

  _selectPlayer(info) {
    if (this.currentPlayer) this.currentPlayer.destroy();

    if (info.stream_method === "browser") {
      this._playBrowser();
    } else if (this.browserInfo.isSafari && this.browserInfo.version < 17) {
      this._playHLS();
    } else {
      // this._playMSE();
      this._playServerMux();
    }
  }

  _playBrowser() {
    // For React Native, we don't need to clear innerHTML
    this.currentPlayer = new BrowserPlayer(
      this.target, // Pass React Native component as target
      this.streamInfo,
      this.workerPath,
      this
    );

    if (typeof this.currentPlayer.start === "function") {
      this.currentPlayer.start();
    }

    this.state = "playing";
    this._hideOverlay();
  }

  _playMSE() {
    // For React Native, we don't need to clear innerHTML
    this.currentPlayer = new MSEPlayer(
      this.target, // Pass React Native component as target
      this.streamInfo,
      this.workerPath,
      this.browserInfo,
      this
    );

    if (typeof this.currentPlayer.start === "function") {
      this.currentPlayer.start();
    }

    this.state = "playing";
    this._hideOverlay();
  }

  _playServerMux() {
    // For React Native, we don't need to clear innerHTML
    
    this.currentPlayer = new ServerMuxPlayer(
      this.target, // Pass React Native component as target
      this.streamInfo,
      this.browserInfo,
      this.mediaPlayerId,
      this
    );
    
    if (typeof this.currentPlayer.start === "function") {
      this.currentPlayer.start();
    }

    this.state = "playing";
    this._hideOverlay();
  }

  _playHLS() {
    // For React Native, we don't need to clear innerHTML
    this._playHLSServerMux();
  }

  _playHLSServerMux() {
    // For React Native, we don't need to clear innerHTML
    this.currentPlayer = new HLSServerMuxingPlayer(
      this.target, // Pass React Native component as target
      this.streamInfo,
      this.browserInfo,
      this
    );

    if (typeof this.currentPlayer.start === "function") {
      this.currentPlayer.start();
    }

    this.state = "playing";
    this._hideOverlay();
  }

  _cleanup() {
    if (this.currentPlayer) {
      this.currentPlayer.destroy();
      this.currentPlayer = null;
    }

    // No need to clear innerHTML in React Native
  }

  /**
   * Notify React Native component of state change
   */
  _notifyStateChange() {
    if (this.target && typeof this.target.setState === 'function') {
      this.target.setState({
        streamInfo: this.streamInfo,
        isPlaying: this.state === 'playing',
        isLoading: this.isLoading || false,
        showOverlay: this.showOverlay !== false,
        currentTime: this.currentTime || new Date().toLocaleTimeString(),
        error: this.error || null,
        statusMessage: this.statusMessage || null,
      });
    }
  }
}

// Export global
window.ErmisPlayer = ErmisPlayer;
