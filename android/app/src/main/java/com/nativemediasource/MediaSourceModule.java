package com.nativemediasource;

import java.io.ByteArrayOutputStream;

import com.facebook.react.bridge.ReactApplicationContext;
import com.nativemediasource.NativeMediaSourceSpec;
import com.facebook.react.modules.core.DeviceEventManagerModule;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.ReadableArray;
import org.json.*;

import android.media.MediaFormat;
import android.media.MediaCodec;
import android.view.SurfaceHolder;
import android.media.MediaExtractor;
import android.view.SurfaceHolder;
import android.util.Base64;
import android.media.MediaCodecInfo; 

import android.media.AudioAttributes; 
import 	android.media.AudioTrack;
import android.media.AudioManager;
import android.media.AudioFormat;

import android.media.AudioFormat.Builder;

import java.nio.ByteBuffer;
import java.io.IOException;
import java.nio.ByteOrder;
import java.io.ByteArrayOutputStream;

import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;
import okhttp3.WebSocket;
import okhttp3.WebSocketListener;
import okio.ByteString;



public class MediaSourceModule extends NativeMediaSourceSpec {
  public static final String NAME = "NativeMediaSource";
  MediaCodec videoDecoder;
  MediaCodec audioDecoder;
  AudioTrack audioPlayer; 
  private static boolean isStart = false;
  private static SurfaceHolder holder;
  private WebSocket webSocket;
  public MediaSourceModule(ReactApplicationContext reactContext) {
    super(reactContext);
  }

  @Override
  public String getName() {
    return NAME;
  }

  @Override
  public void startWebSocket() {

    OkHttpClient client = new OkHttpClient();
    Request request = new Request.Builder()
            .url("wss://streaming.ermis.network/stream-gate/software/Ermis-streaming/c6bb6751-8595-495a-ae9c-7d21b79ef834")
            .build();
    webSocket = client.newWebSocket(request, new WebSocketListener() {
            @Override
            public void onMessage(WebSocket webSocket, String text) {              
                try {
                    JSONObject json = new JSONObject(text);
                    android.util.Log.e("websocket", "data : " + json);
                    if (json.getString("type").equals("DecoderConfigs")) {
                        setupDecoders(json);
                    }
                } catch (JSONException e) {      
                  android.util.Log.d("websocket", "error : " + e);    
                }
            }         
            @Override
            public void onMessage(WebSocket webSocket, ByteString bytes) {
                byte[] data = bytes.toByteArray();               
                ByteBuffer buffer = ByteBuffer.wrap(data);                            
                int timestamp = buffer.getInt();                              
                byte frameType = buffer.get();               
                byte[] frameData = new byte[data.length - 5];
                buffer.get(frameData);
                if(frameType == 2) {
                  decodeAudio(frameData, 0, frameType == 2);   
                } else {
                  byte[] annexBFrame = convertAvcCToAnnexB(frameData, 4);
                  decodeVideo(annexBFrame, timestamp, frameType == 0);     
                }
                         
            }
        });
  }

  @Override
  public void stopWebSocket() {
    webSocket.cancel();
    videoDecoder.stop();
    videoDecoder.release();
    audioDecoder.stop();
    audioDecoder.release();
  }

  @Override
  public void readMessage() {
  }

  private void setupDecoders(JSONObject config) {
        try {
          //setup Video encoder
            JSONObject videoConfig = config.getJSONObject("videoConfig");
            String videoCodec = "video/avc"; 
            MediaFormat videoFormat = MediaFormat.createVideoFormat(
                videoCodec,
                videoConfig.getInt("codedWidth"),
                videoConfig.getInt("codedHeight")
            );
            
            byte[] videoDescription = Base64.decode(
                videoConfig.getString("description"), 
                Base64.DEFAULT
            );

            videoFormat.setByteBuffer("csd-0", ByteBuffer.wrap(videoDescription));
            videoFormat.setInteger(MediaFormat.KEY_PROFILE, MediaCodecInfo.CodecProfileLevel.AVCProfileHigh);
            videoFormat.setInteger(MediaFormat.KEY_LEVEL, MediaCodecInfo.CodecProfileLevel.AVCLevel31);
            videoFormat.setInteger(MediaFormat.KEY_FRAME_RATE, 30); 
            
            videoDecoder = MediaCodec.createDecoderByType(videoCodec);
            videoDecoder.configure(videoFormat, holder.getSurface(), null, 0);
            videoDecoder.start();
            
            // Setup Audio Decoder
            JSONObject audioConfig = config.getJSONObject("audioConfig");
            String audioCodec = "audio/mp4a-latm"; 
            MediaFormat audioFormat = MediaFormat.createAudioFormat(
                audioCodec,
                audioConfig.getInt("sampleRate"),
                audioConfig.getInt("numberOfChannels")
            );
            
            byte[] audioDescription = Base64.decode(
                audioConfig.getString("description"),
                Base64.DEFAULT
            );
            audioFormat.setByteBuffer("csd-0", ByteBuffer.wrap(audioDescription));
            android.util.Log.e("format" ,"audioconfig: " + audioConfig);
            audioDecoder = MediaCodec.createDecoderByType(audioCodec);
            audioDecoder.configure(audioFormat, null, null, 0);
            audioDecoder.start();
            // dung audioTrack de play audio data sau khi decode xong 
            setupAudioTrack(audioConfig); 
            
        } catch (JSONException | IOException e) {
            e.printStackTrace();
        }
    }

  public static void attachSurface(SurfaceHolder attachholder) {
    holder = attachholder;
  }



  private void setupAudioTrack(JSONObject config) {
    int sampleRate = 48000;
    try {
       sampleRate = config.getInt("sampleRate");
    } catch (Exception e){
    }
    AudioFormat audioFormat = new AudioFormat.Builder()
              .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
              .setChannelMask(AudioFormat.CHANNEL_OUT_STEREO)
              .setSampleRate(sampleRate)
              .build();

    AudioAttributes attributes = new AudioAttributes.Builder()
             .setUsage(AudioAttributes.USAGE_MEDIA)
             .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
             .build();

    int bufferSize = AudioTrack.getMinBufferSize(
        sampleRate,
        AudioFormat.CHANNEL_OUT_STEREO,
        AudioFormat.ENCODING_PCM_16BIT
    );
    audioPlayer = new AudioTrack(
      attributes,
      audioFormat, 
      bufferSize,
      AudioTrack.MODE_STREAM,
      AudioManager.AUDIO_SESSION_ID_GENERATE
    );
    audioPlayer.play();
  }

  public static byte[] convertAvcCToAnnexB(byte[] avcc, int nalLengthSize) {
    ByteBuffer input = ByteBuffer.wrap(avcc).order(ByteOrder.BIG_ENDIAN);
    ByteArrayOutputStream output = new ByteArrayOutputStream();

    while (input.remaining() > nalLengthSize) {
        int naluLength = 0;
        for (int i = 0; i < nalLengthSize; i++) {
            naluLength = (naluLength << 8) | (input.get() & 0xFF);
        }
        if (naluLength <= 0 || naluLength > input.remaining()) {
            break; 
        }
       
        output.write(new byte[]{0, 0, 0, 1}, 0, 4);

       
        byte[] nalu = new byte[naluLength];
        input.get(nalu);
        output.write(nalu, 0, naluLength);
    }

    return output.toByteArray();
}


  //decode Audio
  private void decodeAudio(byte[] buffer, int timestamp, boolean isKey) {
    MediaCodec.BufferInfo bufferInfo = new MediaCodec.BufferInfo();

    long timeoutUs = 0;
    int inIndex = audioDecoder.dequeueInputBuffer(timeoutUs);
    if (inIndex >= 0) {
      ByteBuffer inputBuffer = audioDecoder.getInputBuffer(inIndex);
          
      inputBuffer.clear();
      inputBuffer.put(buffer); 
      int flags = isKey ? MediaCodec.BUFFER_FLAG_KEY_FRAME : 0;
      
      audioDecoder.queueInputBuffer(inIndex, 0, buffer.length,
          timestamp, flags);
    }
        
    
    int outIndex = audioDecoder.dequeueOutputBuffer(bufferInfo, timeoutUs); 

            
    while (outIndex >= 0) {
        ByteBuffer outputBuffer = audioDecoder.getOutputBuffer(outIndex);
        byte[] chunk = new byte[bufferInfo.size];
        outputBuffer.get(chunk);
        outputBuffer.clear();

        audioPlayer.write(chunk, 0, chunk.length);
        audioDecoder.releaseOutputBuffer(outIndex, false);
        outIndex = audioDecoder.dequeueOutputBuffer(bufferInfo, timeoutUs);
    }     
  }
  //decode Video
  private void decodeVideo(byte[] buffer, int timestamp, boolean isKey) {
    MediaCodec.BufferInfo bufferInfo = new MediaCodec.BufferInfo();
    long timeoutUs = 0;
    int inIndex = videoDecoder.dequeueInputBuffer(timeoutUs);
    if (inIndex >= 0) {
      ByteBuffer inputBuffer = videoDecoder.getInputBuffer(inIndex);
      inputBuffer.clear();
      inputBuffer.put(buffer); 
      int flags = isKey ? MediaCodec.BUFFER_FLAG_KEY_FRAME : 0;
      
      videoDecoder.queueInputBuffer(inIndex, 0, buffer.length,
          timestamp, flags);
    } 
    //get OutputIndex of frame after decoded
    int outIndex = videoDecoder.dequeueOutputBuffer(bufferInfo, timeoutUs); 
    
    while (outIndex >= 0) {
      
        videoDecoder.releaseOutputBuffer(outIndex, true);
        outIndex = videoDecoder.dequeueOutputBuffer(bufferInfo, timeoutUs);
    }     
  }

}