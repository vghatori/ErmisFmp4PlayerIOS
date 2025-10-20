
package com.videocomponent;

import androidx.media3.common.MediaItem;
import android.util.AttributeSet;
import android.content.Context;
import com.facebook.react.bridge.ReactContext;
import com.nativemediasource.MediaSourceModule;
import android.view.SurfaceHolder;
import android.view.SurfaceView;
import android.media.MediaFormat;
import android.media.MediaCodec;


public class ReactVideoView extends SurfaceView implements SurfaceHolder.Callback {

    private String playerId = "";
    private boolean state = false;
    private SurfaceHolder surfaceHolder;
    public ReactVideoView(Context context) {
        super(context);
        configureComponent();
    }
    public ReactVideoView(Context context, AttributeSet attrs) {
        super(context, attrs);
        configureComponent();
    }

    public ReactVideoView(Context context, AttributeSet attrs, int defStyleAttr) {
        super(context, attrs, defStyleAttr);
        configureComponent();
    }
    

    public void configureComponent() {     
        surfaceHolder = getHolder();
        surfaceHolder.addCallback(this);
    }



    @Override
    public void surfaceCreated(SurfaceHolder holder) {
        MediaSourceModule.attachSurface(holder);  
    }

    @Override
    public void surfaceChanged(SurfaceHolder holder, int format, int width, int height) {

    }

    @Override
    public void surfaceDestroyed(SurfaceHolder holder) {
     
    }
    public void setSourceURL(String sourceURL) {
        if (sourceURL == null) {
            return;
        }
        MediaSourceModule.attachId(sourceURL);
    }
}