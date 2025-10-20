//
//  RCTVideoView.m
//  ErmisStreamNative
//
//  Created by Giáp Phan Văn on 13/10/25.
//

#import "RCTVideoView.h"

#import <react/renderer/components/NativeMediaSourceSpec/ComponentDescriptors.h>
#import <react/renderer/components/NativeMediaSourceSpec/EventEmitters.h>
#import <react/renderer/components/NativeMediaSourceSpec/Props.h>
#import <react/renderer/components/NativeMediaSourceSpec/RCTComponentViewHelpers.h>
#import "ErmisStreamNative-Swift.h"


using namespace facebook::react;

@interface RCTVideoView () <RCTCustomVideoViewViewProtocol>
@end

@implementation RCTVideoView {
  SimpleAVSampleView * _containerView;
}

-(instancetype)init
{
  if(self = [super init]) {
    _containerView = [SimpleAVSampleView new];
    [self addSubview:_containerView];
  }
  return self;
}

- (void)updateProps:(Props::Shared const &)props oldProps:(Props::Shared const &)oldProps
{
  const auto &oldViewProps = *std::static_pointer_cast<CustomVideoViewProps const>(_props);
  const auto &newViewProps = *std::static_pointer_cast<CustomVideoViewProps const>(props);

  
  if (oldViewProps.sourceURL != newViewProps.sourceURL) {
    NSString *urlString = [NSString stringWithCString:newViewProps.sourceURL.c_str() encoding:NSUTF8StringEncoding];
    [_containerView setSourceURLWithId:urlString];
   
  }
  [super updateProps:props oldProps:oldProps];
  
}

-(void)layoutSubviews
{
  [super layoutSubviews];
  _containerView.frame = self.bounds;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<CustomVideoViewComponentDescriptor>();
}

Class<RCTComponentViewProtocol> VideoViewCls(void)
{
  return RCTVideoView.class;
}

@end

