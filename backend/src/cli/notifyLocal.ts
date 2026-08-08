import { runDailyNotifier } from "../domain/dailyNotifier";

runDailyNotifier()
  .then((summary) => {
    console.log("done", summary);
    process.exit(0);
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
