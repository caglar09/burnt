import * as Burnt from "burnt";
export function inspectNativeTransport(){
  return {source:"web / non-native",eventTransport:"unavailable",methods:{} as Record<string,boolean>,capabilities:Burnt.getCapabilities()};
}
