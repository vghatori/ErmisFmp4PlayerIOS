import { initAudioRecorder } from "./opus_decoder/opusDecoder";
const kSampleRate = 48000;

const encoderConfig = {
  codec: "avc1.640c34",
  width: 1920,
  height: 1080,
  bitrate: 3500000,
  framerate: 30,
  latencyMode: "realtime",
  hardwareAcceleration: "prefer-hardware",
};

export class ErmisPublisher {
  constructor(options) {
    this.streamId = options.streamId;
    this.streamMethod = options.streamMethod || "browser";
    this.hostUrl = options.hostUrl || "wss://stream-server.ermis.network";
    this.target =
      typeof options.target === "string"
        ? document.getElementById(options.target)
        : options.target;
    this.state = "idle";
    this.stream = null;
    this.videoEncoder = null;
    this.audioProcessor = null;
    this.videoProcessor = null;
    this.mediaWebsocket = null;
    this.audioConfig = null;
    this.videoConfig = null;
    this.mediaConfigSent = false;
    this.opusBaseTime = 0;
    this.opusSamplesSent = 0;
    this.videoMetadataReady = false;
    this.videoDescription = null;
    this.isVideoConnected = false;
    this.isAudioConnected = false;
    this.videoBaseTimestamp = null;
    this.workerPath = options.workerPath || "dist/workers";
    this._initUI();
    this._loadPolyfill();
    this.triggerWorker = null;
    this.counter = 0;
  }

  _loadPolyfill() {
    // Check if MediaStreamTrackProcessor is not available
    // and if the polyfill has not been loaded yet
    if (
      !window.MediaStreamTrackProcessor &&
      !document.getElementById("mstp-polyfill")
    ) {
      console.log("Loading MSTP polyfill for MediaStreamTrackProcessor");
      this.workerPath = this.workerPath || "/workers";
      const script = document.createElement("script");
      script.id = "mstp-polyfill";
      // script.src =
      //   this.workerPath.replace("/workers", "/polyfills") + "/MSTP_polyfill.js";
      // script.src =
      //   this.workerPath.replace("/workers", "/polyfills") +
      //   "/MSTP_polyfill.min.js";
      script.src = `dist/polyfills/MSTP_polyfill.min.js?t=${Date.now()}`;
      script.onload = () => {
        console.log("MSTP polyfill loaded");
        if (window.MediaStreamTrackProcessor) {
          console.log("MediaStreamTrackProcessor is now available");
        } else {
          console.error("Failed to load MediaStreamTrackProcessor polyfill");
        }
      };
      script.async = true;
      document.head.appendChild(script);
      const triggerWorkerUrl = `${
        this.workerPath
      }/triggerWorker.min.js?t=${Date.now()}`;
      this.triggerWorker = new window.Worker(triggerWorkerUrl, {
        type: "module",
      });
    }
  }

  _initUI() {
    // Render a video preview element and play button inside the target div
    if (!this.target) throw new Error("Target element not found");
    this.target.innerHTML = `
      <div style="position:relative;width:100%;aspect-ratio:16/9;background:#222;">
        <video id="ermis-publisher-preview" autoplay muted playsinline style="width:100%;height:100%;object-fit:cover;border-radius:8px;background:#000"></video>
        <div id="ermis-publisher-status" style="position:absolute;top:10px;left:10px;color:#fff;background:rgba(0,0,0,0.5);padding:2px 8px;border-radius:6px;font-size:14px;z-index:2">Idle</div>
        <button id="ermis-publisher-play" style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);padding:12px 32px;font-size:18px;border:none;border-radius:8px;background:#52c41a;color:#fff;cursor:pointer;z-index:3">Play</button>
      </div>
    `;
    this.videoElement = this.target.querySelector("#ermis-publisher-preview");
    this.statusElement = this.target.querySelector("#ermis-publisher-status");
    this.playButton = this.target.querySelector("#ermis-publisher-play");
    if (this.playButton) {
      this.playButton.onclick = async () => {
        this.playButton.disabled = true;
        this.playButton.style.display = "none";
        await this.start();
      };
    }
  }

  setStatus(text, color = "#fff") {
    if (this.statusElement) {
      this.statusElement.textContent = text;
      this.statusElement.style.color = color;
    }
  }

  uint8ArrayToBase64(bytes) {
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const chunk = bytes.subarray(i, i + chunkSize);
      binary += String.fromCharCode.apply(null, chunk);
    }
    return btoa(binary);
  }

  createPacketWithHeader(data, timestamp, type) {
    let adjustedTimestamp = timestamp;
    let safeTimestamp = Math.floor(adjustedTimestamp / 1000);
    const HEADER_SIZE = 5;
    const MAX_TS = 0xffffffff;
    const MIN_TS = 0;
    if (safeTimestamp > MAX_TS) safeTimestamp = MAX_TS;
    if (safeTimestamp < MIN_TS) safeTimestamp = MIN_TS;
    const packet = new Uint8Array(
      HEADER_SIZE +
        (data instanceof ArrayBuffer ? data.byteLength : data.length)
    );
    let frameType = 2;
    if (type === "video-key") frameType = 0;
    else if (type === "video-delta") frameType = 1;
    else if (type === "audio") frameType = 2;
    packet[4] = frameType;
    const view = new DataView(packet.buffer, 0, 4);
    view.setUint32(0, safeTimestamp, false);
    packet.set(
      data instanceof ArrayBuffer ? new Uint8Array(data) : data,
      HEADER_SIZE
    );
    return packet;
  }

  trySendMediaConfig() {
    if (
      !this.mediaConfigSent &&
      this.audioConfig &&
      this.videoConfig &&
      this.mediaWebsocket &&
      this.mediaWebsocket.readyState === WebSocket.OPEN
    ) {
      const aConfigBase64 = this.uint8ArrayToBase64(
        new Uint8Array(this.audioConfig.description)
      );
      const vConfigBase64 = this.uint8ArrayToBase64(
        new Uint8Array(this.videoConfig.description)
      );
      const config = {
        audioConfig: {
          sampleRate: this.audioConfig.sampleRate,
          numberOfChannels: this.audioConfig.numberOfChannels,
          codec: this.audioConfig.codec,
          description: aConfigBase64 || null,
        },
        videoConfig: {
          codec: this.videoConfig.codec,
          codedWidth: this.videoConfig.codedWidth,
          codedHeight: this.videoConfig.codedHeight,
          frameRate: this.videoConfig.frameRate,
          description: vConfigBase64 || null,
        },
      };
      this.mediaWebsocket.send(JSON.stringify(config));
      this.mediaConfigSent = true;
    }
  }

  // handleVideoChunk(chunk) {
  //   this.counter += 1;
  //   if (
  //     !this.mediaWebsocket ||
  //     this.mediaWebsocket.readyState !== WebSocket.OPEN
  //   ) {
  //     console.warn("mediasocket not ready");
  //     return;
  //   }
  //   const chunkData = new ArrayBuffer(chunk.byteLength);
  //   chunk.copyTo(chunkData);
  //   const type = chunk.type === "key" ? "video-key" : "video-delta";
  //   const packet = this.createPacketWithHeader(
  //     chunkData,
  //     chunk.timestamp,
  //     type
  //   );
  //   // console.log("Sending video chunk:");
  //   this.mediaWebsocket.send(packet);
  // }

  handleVideoChunk(chunk) {
    this.counter += 1;
    if (
      !this.mediaWebsocket ||
      this.mediaWebsocket.readyState !== WebSocket.OPEN
    ) {
      console.warn("mediasocket not ready");
      return;
    }

    const chunkData = new ArrayBuffer(chunk.byteLength);
    chunk.copyTo(chunkData);
    const type = chunk.type === "key" ? "video-key" : "video-delta";

    let relativeTimestamp = 0;
    if (this.videoBaseTimestamp) {
      relativeTimestamp = chunk.timestamp - this.videoBaseTimestamp;
    }

    const packet = this.createPacketWithHeader(
      chunkData,
      relativeTimestamp,
      type
    );

    this.mediaWebsocket.send(packet);
  }

  initVideoEncoder() {
    const config = encoderConfig;
    this.videoEncoder = new window.VideoEncoder({
      output: (chunk, metadata) => {
        if (metadata && metadata.decoderConfig && !this.videoMetadataReady) {
          this.videoDescription = metadata.decoderConfig.description;
          this.videoConfig = {
            codec: metadata.decoderConfig.codec,
            codedWidth: metadata.decoderConfig.codedWidth,
            codedHeight: metadata.decoderConfig.codedHeight,
            frameRate: config.framerate,
            description: metadata.decoderConfig.description,
          };
          this.trySendMediaConfig();
          this.videoMetadataReady = true;
        } else if (this.videoMetadataReady && this.mediaConfigSent) {
          this.handleVideoChunk(chunk);
        }
      },
      error: (e) => {
        this.setStatus("Video encoder error", "#ff4d4f");
      },
    });
    this.videoEncoder.configure(config);
  }

  async processVideoFrames(reader) {
    let frameCounter = 0;
    let firstTimestamp = null;
    try {
      while (true) {
        const result = await reader.read();
        if (result.done) break;
        const frame = result.value;
        if (firstTimestamp === null) {
          firstTimestamp = frame.timestamp;
          this.videoBaseTimestamp = firstTimestamp;
        }
        if (this.videoEncoder.encodeQueueSize > 2) {
          frame.close();
        } else {
          frameCounter += 1;
          const keyFrame = frameCounter % 30 === 0;
          this.videoEncoder.encode(frame, { keyFrame });
          frame.close();
        }
      }
    } catch (error) {
      console.error("Error processing video frames:", error);
      this.setStatus("Video frame error", "#ff4d4f");
    }
  }

  async startVideoCapture() {
    if (!this.stream) return;
    this.initVideoEncoder();
    const track = this.stream.getVideoTracks()[0];

    this.videoProcessor = new window.MediaStreamTrackProcessor(
      { track }
      // this.triggerWorker,
      // true
    );
    const reader = this.videoProcessor.readable.getReader();
    this.processVideoFrames(reader);
  }

  // handleOpusAudioChunk = (typedArray) => {
  //   if (!this.isAudioConnected || !typedArray || typedArray.byteLength === 0)
  //     return;
  //   try {
  //     const dataArray = new Uint8Array(typedArray);
  //     if (
  //       dataArray.length >= 4 &&
  //       dataArray[0] === 79 &&
  //       dataArray[1] === 103 &&
  //       dataArray[2] === 103 &&
  //       dataArray[3] === 83
  //     ) {
  //       if (!this.audioConfig) {
  //         const description = this.createPacketWithHeader(
  //           dataArray,
  //           performance.now() * 1000,
  //           "audio"
  //         );
  //         this.audioConfig = {
  //           codec: "opus",
  //           sampleRate: 48000,
  //           numberOfChannels: 1,
  //           description,
  //         };
  //         this.trySendMediaConfig();
  //       }
  //       if (this.opusBaseTime === 0 && this.videoBaseTimestamp) {
  //         this.opusBaseTime = this.videoBaseTimestamp;
  //         this.opusSamplesSent = 0;
  //       } else if (this.opusBaseTime === 0 && !this.videoBaseTimestamp) {
  //         this.opusBaseTime = performance.now() * 1000;
  //         this.opusSamplesSent = 0;
  //       }
  //       const timestamp =
  //         this.opusBaseTime +
  //         Math.floor((this.opusSamplesSent * 1000000) / kSampleRate);
  //       if (this.mediaConfigSent) {
  //         const packet = this.createPacketWithHeader(
  //           dataArray,
  //           timestamp,
  //           "audio"
  //         );
  //         this.mediaWebsocket?.send(packet);
  //         this.opusSamplesSent += 960;
  //       }
  //     }
  //   } catch (error) {
  //     this.setStatus("Audio chunk error", "#ff4d4f");
  //   }
  // };

  handleOpusAudioChunk = (typedArray) => {
    if (!this.isAudioConnected || !typedArray || typedArray.byteLength === 0)
      return;
    try {
      const dataArray = new Uint8Array(typedArray);
      if (
        dataArray.length >= 4 &&
        dataArray[0] === 79 &&
        dataArray[1] === 103 &&
        dataArray[2] === 103 &&
        dataArray[3] === 83
      ) {
        if (!this.audioConfig) {
          const description = this.createPacketWithHeader(
            dataArray,
            0,
            "audio"
          );
          this.audioConfig = {
            codec: "opus",
            sampleRate: 48000,
            numberOfChannels: 1,
            description,
          };
          this.trySendMediaConfig();
        }

        if (this.opusBaseTime === 0 && this.videoBaseTimestamp) {
          this.opusBaseTime = 0;
          this.opusSamplesSent = 0;
        } else if (this.opusBaseTime === 0 && !this.videoBaseTimestamp) {
          this.opusBaseTime = 0;
          this.opusSamplesSent = 0;
        }

        const timestamp = Math.floor(
          (this.opusSamplesSent * 1000000) / kSampleRate
        );

        if (this.mediaConfigSent) {
          const packet = this.createPacketWithHeader(
            dataArray,
            timestamp,
            "audio"
          );
          this.mediaWebsocket?.send(packet);
          this.opusSamplesSent += 960;
        }
      }
    } catch (error) {
      this.setStatus("Audio chunk error", "#ff4d4f");
    }
  };

  async startOpusAudioStreaming() {
    if (!this.stream) return;
    try {
      const audioTrack = this.stream.getAudioTracks()[0];
      if (!audioTrack) return;
      const audioRecorderOptions = {
        encoderApplication: 2051,
        encoderComplexity: 0,
        encoderFrameSize: 20,
        timeSlice: 100,
      };
      // @ts-ignore
      //   const { initAudioRecorder } = await import(
      //     /* webpackIgnore: true */ "/browser_static/opusDecoder.js"
      //   );
      const audioRecorder = await initAudioRecorder(
        audioTrack,
        audioRecorderOptions
      );
      audioRecorder.ondataavailable = this.handleOpusAudioChunk;
      await audioRecorder.start({ timeSlice: audioRecorderOptions.timeSlice });
      this.audioProcessor = audioRecorder;
    } catch (error) {
      this.setStatus("Audio stream error", "#ff4d4f");
    }
  }

  getMediaWebsocketUrl() {
    return `${this.hostUrl}/stream-gate/browser/publish/demo/${this.streamId}`;
  }

  async setupConnection() {
    try {
      this.mediaWebsocket = new WebSocket(this.getMediaWebsocketUrl());
      this.mediaWebsocket.binaryType = "arraybuffer";
      this.mediaWebsocket.onopen = () => {
        this.isVideoConnected = true;
        this.isAudioConnected = true;
        this.audioConfig = null;
        this.videoConfig = null;
        this.mediaConfigSent = false;
        this.startVideoCapture();
        this.startOpusAudioStreaming();
        this.setStatus("Live", "#52c41a");
      };
      this.mediaWebsocket.onclose = () => {
        this.isVideoConnected = false;
        this.isAudioConnected = false;
        this.setStatus("Idle", "#fff");
      };
      this.mediaWebsocket.onerror = (error) => {
        this.setStatus("WebSocket error", "#ff4d4f");
      };
    } catch (error) {
      this.setStatus("WebSocket error", "#ff4d4f");
    }
  }

  async start() {
    try {
      let stream = null;
      if (this.streamMethod === "browser") {
        const constraints = {
          audio: {
            sampleRate: kSampleRate,
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
          },
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
            frameRate: { ideal: 30 },
          },
        };
        try {
          stream = await navigator.mediaDevices.getUserMedia(constraints);
        } catch (err) {
          constraints.video.facingMode = { ideal: "user" };
          stream = await navigator.mediaDevices.getUserMedia(constraints);
        }
        this.stream = stream;
        if (this.videoElement) this.videoElement.srcObject = stream;
        await this.setupConnection();
        this.setStatus("Connecting...", "#faad14");
      }
    } catch (error) {
      this.setStatus("Camera/mic error", "#ff4d4f");
    }
  }

  async stop() {
    try {
      if (this.videoEncoder) {
        await this.videoEncoder.flush();
        this.videoEncoder.close();
        this.videoEncoder = null;
      }
      if (
        this.audioProcessor &&
        typeof this.audioProcessor.stop === "function"
      ) {
        await this.audioProcessor.stop();
        this.audioProcessor = null;
      }
      if (
        this.mediaWebsocket &&
        this.mediaWebsocket.readyState === WebSocket.OPEN
      ) {
        this.mediaWebsocket.close();
      }
      if (this.stream) {
        this.stream.getTracks().forEach((track) => track.stop());
        this.stream = null;
      }
      if (this.videoElement) this.videoElement.srcObject = null;
      this.isVideoConnected = false;
      this.isAudioConnected = false;
      this.setStatus("Idle", "#fff");
    } catch (error) {
      this.setStatus("Stop error", "#ff4d4f");
    }
  }
}

window.ErmisPublisher = ErmisPublisher;

// Usage example (in your HTML):
// <div id="ermis-publisher"></div>
// <script type="module">
//   import { ErmisPublisher } from './dist/ermis-publisher.js';
//   const publisher = new ErmisPublisher({ target: "ermis-publisher", streamId: "YOUR_STREAM_ID" });
//   publisher.start();
//   // publisher.stop();
// </script>
