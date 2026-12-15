import { invoke } from "../../../utils/diagnostic-invoke.utils";

export const setPerformanceProfile = async (
  profileId: string,
  confirmedProfile: string,
): Promise<string> => {
  return invoke<string>("set_performance_profile", {
    profile: profileId,
    confirmedProfile,
  });
};
