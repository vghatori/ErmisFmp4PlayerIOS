//
//  Codec.m
//  ErmisStreamNative
//
//  Created by Giáp Phan Văn on 4/10/25.
//

#import <Foundation/Foundation.h>
#import "CodecBridge.h"
#import "ErmisStreamNative-Swift.h"

@implementation CodecBridge

RCT_EXPORT_MODULE(NativeMediaSource)

CodecBridge *nativeCodec =  [[CodecBridge alloc] init];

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
