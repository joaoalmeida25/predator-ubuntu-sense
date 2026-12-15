import { invoke } from "@tauri-apps/api/core";

export const setPerformanceProfile = async (
  profileId: string,
  confirmedProfile: string,
): Promise<string> => {
  return invoke<string>("set_performance_profile", {
    profile: profileId,
    confirmedProfile,
  });
};
