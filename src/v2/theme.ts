import { BurntError, invalid } from "./errors";
import { Dictionary, freeze, identifier, merge, object, nullable } from "./validation";
import { validateTheme } from "./theme.schema";
import type { BurntConfig, DeepPartial, DeepReadonly, ThemeByKind, ThemeKind, ThemeSelection } from "./theme.types";

const defaults: Record<ThemeKind, Dictionary> = freeze({
  dialog: {
    surface:{backgroundColor:"#FFFFFF",cornerRadius:16,padding:20,width:"90%",maxWidth:440,maxHeight:"90%",borderColor:null,borderWidth:0},
    backdrop:{color:"#000000",opacity:0.4},
    layout:{variant:"standard",spacing:12,scrollable:true,alignment:"center"},
    icon:{descriptor:null,placement:"top",size:32,opacity:1},
    header:{separator:{visible:false,color:"#D1D5DB",width:1},spacing:8},
    typography:{title:{fontSize:20,fontWeight:"600",color:"#111827",alignment:"center"},message:{fontSize:16,color:"#374151",alignment:"center"},action:{fontSize:16,fontWeight:"600",color:"#2563EB"},field:{fontSize:16,color:"#111827"},placeholder:{color:"#6B7280"},error:{color:"#B91C1C",fontSize:14}},
    actions:{layout:"auto",gap:8,minHeight:48,radius:10,wrap:true,appearances:{default:{backgroundColor:"#2563EB",text:{color:"#FFFFFF"}},cancel:{backgroundColor:"#F3F4F6",text:{color:"#111827"}},destructive:{backgroundColor:"#B91C1C",text:{color:"#FFFFFF"}},warning:{backgroundColor:"#92400E",text:{color:"#FFFFFF"}}}},
    fields:{backgroundColor:"#FFFFFF",borderColor:"#D1D5DB",borderWidth:1,cornerRadius:8,minHeight:48,textareaHeight:112,padding:12},
    animation:{duration:180,transition:"fade",reduceMotion:"system"},
  },
  toast: {
    layout:{variant:"banner",position:"top",safeAreaOffset:8,width:"90%",maxWidth:480},
    surface:{backgroundColor:"#111827",cornerRadius:12,padding:12,borderColor:null,borderWidth:0},
    typography:{titleStyle:{fontSize:16,fontWeight:"600",color:"#FFFFFF"},messageStyle:{fontSize:14,color:"#E5E7EB"},maxLines:3,wrap:true,truncation:"tail"},
    icon:{descriptor:null,size:24},
    interaction:{tapToDismiss:true,swipeToDismiss:true,animation:{duration:180,transition:"slide",reduceMotion:"system"}},
    overlay:{toastLayer:"aboveDialog"},
  },
});
type State = { theme: Dictionary; themeId: string | null };
type States = Record<ThemeKind, State>;
const kinds: ThemeKind[] = ["dialog","toast"];
const checkKind = (kind: ThemeKind) => { if (kind !== "dialog" && kind !== "toast") invalid("kind"); };
const unknown = () => new BurntError("ERR_UNKNOWN_THEME","Named theme is not registered.");
const empty = (): States => ({dialog:{theme:{},themeId:null},toast:{theme:{},themeId:null}});

function mergeThemes(...layers: Dictionary[]): Dictionary {
  const result = merge(...layers);
  const icon = result.icon as Dictionary | undefined;
  if (icon) for (const layer of layers) {
    const source = layer.icon as Dictionary | undefined;
    if (source && source.descriptor !== undefined) {
      icon.descriptor = source.descriptor && typeof source.descriptor === "object"
        ? merge(source.descriptor as Dictionary) : source.descriptor;
    }
  }
  return result;
}

// Registry instances are independently testable; public exports share one process-local JS instance.
export class ThemeRegistry {
  private state: States = empty();
  private named: Record<ThemeKind, Map<string, Dictionary>> = {dialog:new Map(),toast:new Map()};

  async register<K extends ThemeKind>(kind: K, id: string, theme: DeepPartial<ThemeByKind[K]>): Promise<void> {
    checkKind(kind); identifier(id,"themeId");
    const next = freeze(validateTheme(kind,theme));
    if (!this.named[kind].has(id) && this.named[kind].size >= 64) throw new BurntError("ERR_THEME_REGISTRY_FULL","Theme registry limit reached.");
    this.named[kind].set(id,next);
  }
  async configure(config: BurntConfig): Promise<void> {
    const configRule = (kind: ThemeKind) => object({themeId:nullable(identifier),theme:nullable((v) => validateTheme(kind,v))});
    const value = object({dialog:configRule("dialog"),toast:configRule("toast")})(config,"configure") as Dictionary;
    const next = {...this.state};
    for (const kind of kinds) {
      const patch = value[kind] as Dictionary | undefined;
      if (!patch) continue;
      const prior = this.state[kind];
      const themeId = patch.themeId === undefined ? prior.themeId : patch.themeId as string | null;
      if (themeId !== null && !this.named[kind].has(themeId)) throw unknown();
      next[kind] = {
        themeId,
        theme: patch.theme === undefined ? prior.theme : patch.theme === null ? {} : freeze(mergeThemes(prior.theme,patch.theme as Dictionary)),
      };
    }
    // No async gap before atomic commit.
    this.state = next;
  }
  resolve<K extends ThemeKind>(kind: K, selection: ThemeSelection<K> = {}): DeepReadonly<ThemeByKind[K]> {
    checkKind(kind);
    const options = object({themeId:nullable(identifier),theme:(v) => validateTheme(kind,v)})(selection,"selection") as Dictionary;
    const global = this.state[kind];
    const id = options.themeId === undefined ? global.themeId : options.themeId as string | null;
    const named = id === null ? {} : this.named[kind].get(id);
    if (!named) throw unknown();
    // Discriminated icons are atomic descriptors, not merged into another icon type.
    const layers = [defaults[kind],global.theme,named,options.theme as Dictionary || {}];
    const result = mergeThemes(...layers);
    return freeze(validateTheme(kind,result)) as unknown as DeepReadonly<ThemeByKind[K]>;
  }
}
const registry = new ThemeRegistry();
export const configure = (config: BurntConfig) => registry.configure(config);
export const registerTheme = <K extends ThemeKind>(kind: K,id: string,theme: DeepPartial<ThemeByKind[K]>) => registry.register(kind,id,theme);
export const resolveTheme = <K extends ThemeKind>(kind: K,selection?: ThemeSelection<K>) => registry.resolve(kind,selection);
