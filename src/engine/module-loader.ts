export type ModuleLoader = () => Promise<WebAssembly.Module>;

export function createModuleLoader(compile: ModuleLoader): ModuleLoader {
  let loaded: Promise<WebAssembly.Module> | undefined;
  return () => {
    loaded ??= compile().catch((error: unknown) => {
      loaded = undefined;
      throw error;
    });
    return loaded;
  };
}
