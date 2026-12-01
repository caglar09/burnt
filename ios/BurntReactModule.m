#import <React/RCTBridgeModule.h>
#import <React/RCTEventEmitter.h>
#if __has_include(<Burnt/Burnt-Swift.h>)
#import <Burnt/Burnt-Swift.h>
#else
#import "Burnt-Swift.h"
#endif

// RN-native module adapter. Core and renderers remain Swift.
@interface BurntReactModule : RCTEventEmitter <RCTBridgeModule>
@property(nonatomic,strong) BurntNativeCore *core;
@end

@implementation BurntReactModule
RCT_EXPORT_MODULE(Burnt)
+ (BOOL)requiresMainQueueSetup { return NO; }
- (instancetype)init {
  if ((self=[super init])) {
    _core=[BurntNativeCore new];
    __weak BurntReactModule *weakSelf=self;
    _core.emit=^(NSString *name,NSDictionary *event) {
      [weakSelf sendEventWithName:name body:event];
    };
  }
  return self;
}
- (dispatch_queue_t)methodQueue { return dispatch_get_main_queue(); }
- (NSDictionary *)constantsToExport { return @{@"burntCapabilities":[BurntNativeCore capabilities]}; }
- (NSArray<NSString *> *)supportedEvents { return @[@"burnt.onDialogEvent",@"burnt.onToastEvent"]; }
- (void)invalidate { [_core invalidate]; [super invalidate]; }
- (void)invoke:(NSString *)method args:(NSArray *)args resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  [_core invoke:method arguments:args resolve:resolve reject:^(NSString *code,NSString *message){reject(code,message,nil);}];
}
#define BURNT_ONE(method, type, arg) RCT_EXPORT_METHOD(method:(type)arg resolver:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject) { [self invoke:@#method args:@[arg ?: [NSNull null]] resolve:resolve reject:reject]; }
#define BURNT_TWO(method) RCT_EXPORT_METHOD(method:(NSString *)identifier instanceId:(NSString *)instanceId resolver:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject) { [self invoke:@#method args:@[identifier ?: [NSNull null],instanceId ?: [NSNull null]] resolve:resolve reject:reject]; }
#define BURNT_ZERO(method) RCT_EXPORT_METHOD(method:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject) { [self invoke:@#method args:@[] resolve:resolve reject:reject]; }
BURNT_ONE(showDialogV2,NSString *,json)
BURNT_ONE(showToastV2,NSString *,json)
BURNT_TWO(dismissDialogV2)
BURNT_TWO(dismissToastV2)
BURNT_ZERO(dismissAllDialogsV2)
BURNT_ZERO(dismissAllToastsV2)
RCT_EXPORT_METHOD(updateToastV2:(NSString *)identifier instanceId:(NSString *)instanceId json:(NSString *)json resolver:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject) {
  [self invoke:@"updateToastV2" args:@[identifier ?: [NSNull null],instanceId ?: [NSNull null],json ?: [NSNull null]] resolve:resolve reject:reject];
}
BURNT_ONE(dialogAsync,NSDictionary *,options)
BURNT_ONE(toastAsync,NSDictionary *,options)
BURNT_ONE(alertAsync,NSDictionary *,options)
BURNT_ZERO(dismissAllDialogsAsync)
BURNT_ZERO(dismissAllAlertsAsync)
@end
