package com.videocomponent;

import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.module.annotations.ReactModule;
import com.facebook.react.uimanager.SimpleViewManager;
import com.facebook.react.uimanager.ThemedReactContext;
import com.facebook.react.uimanager.ViewManagerDelegate;
import com.facebook.react.uimanager.annotations.ReactProp;
import com.facebook.react.viewmanagers.CustomVideoViewManagerInterface;
import com.facebook.react.viewmanagers.CustomVideoViewManagerDelegate;
import com.nativemediasource.MediaSourceModule;
import java.util.HashMap;
import java.util.Map;

@ReactModule(name = ReactVideoViewManager.REACT_CLASS)
public class ReactVideoViewManager extends SimpleViewManager<ReactVideoView> implements CustomVideoViewManagerInterface<ReactVideoView> {
  private final CustomVideoViewManagerDelegate<ReactVideoView, ReactVideoViewManager> delegate =
          new CustomVideoViewManagerDelegate<>(this);
    private ReactApplicationContext context;
    public ReactVideoViewManager(ReactApplicationContext reactcontext) {
        this.context = reactcontext;
    }

  @Override
  public ViewManagerDelegate<ReactVideoView> getDelegate() {
    return delegate;
  }

  @Override
  public String getName() {
    return REACT_CLASS;
  }

  @Override
  public ReactVideoView createViewInstance(ThemedReactContext context) {
    return new ReactVideoView(context);
  }
  @ReactProp(name = "sourceURL")
  @Override
  public void setSourceURL(ReactVideoView view, String sourceURL) {
    if (sourceURL == null) {
      return;
    }
    view.setSourceURL(sourceURL);
  }

  public static final String REACT_CLASS = "CustomVideoView";
}