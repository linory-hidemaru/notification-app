import { runDailyNotifier } from "../domain/dailyNotifier";

export const handler = async () => {
  return runDailyNotifier();
};
