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
                byte[] annexBFrame = convertAvcCToAnnexB(frameData, 4);
                decodeFrame(annexBFrame, timestamp, frameType == 0);             
            }
        });
  }

  @Override
  public void stopWebSocket() {
    webSocket.cancel();
    videoDecoder.stop();
    videoDecoder.release();
    holder.getSurface().release();
  }

  private void setupDecoders(JSONObject config) {
        try {
            // Setup Video Decoder
            JSONObject videoConfig = config.getJSONObject("videoConfig");
            String videoCodec = "video/avc"; // "video/avc" hoặc "video/hevc"
            MediaFormat videoFormat = MediaFormat.createVideoFormat(
                videoCodec,
                videoConfig.getInt("codedWidth"),
                videoConfig.getInt("codedHeight")
            );
            
            byte[] videoDescription = Base64.decode(
                videoConfig.getString("description"), 
                Base64.DEFAULT
            );
            ByteBuffer sps = ByteBuffer.wrap(new byte[]{
                0x00, 0x00, 0x00, 0x01,
                0x67, 0x64, 0x00, 0x1f, (byte)0xac, 0x2c, (byte)0xa5, 0x01, 0x40, 0x16,
                (byte)0xec, 0x05, (byte)0xa8, 0x08, 0x08, 0x0a, 0x00, 0x00, 0x07, (byte)0xd0,
                0x00, 0x01, (byte)0xd4, (byte)0xc1, (byte)0xc0, 0x00, 0x01, 0x31, 0x2c, 0x00,
                0x00, (byte)0x98, (byte)0x96, (byte)0xb7, 0x79, 0x70
            });
            videoFormat.setByteBuffer("csd-0", sps);

            ByteBuffer pps = ByteBuffer.wrap(new byte[]{
                0x00, 0x00, 0x00, 0x01,
                0x68, (byte)0xee, 0x3c, (byte)0xb0
            });
            videoFormat.setByteBuffer("csd-1", pps);
            videoFormat.setInteger(MediaFormat.KEY_PROFILE, MediaCodecInfo.CodecProfileLevel.AVCProfileHigh);
            videoFormat.setInteger(MediaFormat.KEY_LEVEL, MediaCodecInfo.CodecProfileLevel.AVCLevel31);
            videoFormat.setInteger(MediaFormat.KEY_FRAME_RATE, 30); 
            videoDecoder = MediaCodec.createDecoderByType(videoCodec);
            videoDecoder.configure(videoFormat, holder.getSurface(), null, 0);
            videoDecoder.start();
            
            // Setup cho Audio Decoder
            // JSONObject audioConfig = config.getJSONObject("audioConfig");
            // String audioCodec = "audio/mp4a-latm"; // "audio/mp4a-latm"
            // MediaFormat audioFormat = MediaFormat.createAudioFormat(
            //     audioCodec,
            //     audioConfig.getInt("sampleRate"),
            //     audioConfig.getInt("numberOfChannels")
            // );
            
            // byte[] audioDescription = Base64.decode(
            //     audioConfig.getString("description"),
            //     Base64.DEFAULT
            // );
            // audioFormat.setByteBuffer("csd-0", ByteBuffer.wrap(audioDescription));
            
            // audioDecoder = MediaCodec.createDecoderByType(audioCodec);
            // audioDecoder.configure(audioFormat, null, null, 0);
            // audioDecoder.start();
            //setupAudioTrack(audioConfig);
            
        } catch (JSONException | IOException e) {
            e.printStackTrace();
        }
    }

  public static void attachSurface(SurfaceHolder attachholder) {
    holder = attachholder;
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


  private void decodeFrame(byte[] buffer, int timestamp, boolean isKey) {
    MediaCodec.BufferInfo bufferInfo = new MediaCodec.BufferInfo();
    boolean isEOS = false;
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
        
    
    int outIndex = videoDecoder.dequeueOutputBuffer(bufferInfo, timeoutUs); 
    
    while (outIndex >= 0) {
        videoDecoder.releaseOutputBuffer(outIndex, true);
        outIndex = videoDecoder.dequeueOutputBuffer(bufferInfo, timeoutUs);
    }     
  }

}