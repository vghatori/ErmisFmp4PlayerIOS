//
//  Codec.m
//  ErmisStreamNative
//
//  Created by Giáp Phan Văn on 4/10/25.
//

#import <Foundation/Foundation.h>
#import "CodecBridge.h"
#import "ErmisStreamNative-Swift.h"
#import <CoreMedia/CoreMedia.h>
@implementation CodecBridge {
  CodecSwift *nativeCodec;  
}
RCT_EXPORT_MODULE(NativeMediaSource)

- (instancetype)init {
  if (self = [super init]) {
    nativeCodec = [[CodecSwift alloc] init];  // Initialize in init method
  }
  return self;
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params {
  return std::make_shared<facebook::react::NativeMediaSourceSpecJSI>(params);
}

- (void)startWebSocket {
  [nativeCodec startWebSocket];
}
- (void)stopWebSocket {
  [nativeCodec stopWebSocket];
}
- (void)readMessage {
  [nativeCodec readMessage];
}




@end
