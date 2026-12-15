import { getVersion } from "@tauri-apps/api/app";

export const getAppVersion = async (): Promise<string> => {
  return getVersion();
};
