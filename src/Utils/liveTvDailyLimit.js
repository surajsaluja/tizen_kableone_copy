export const DAILY_LIMIT_LIVE_TV_UNSUB_USER_MS = 2 * 60 * 1000;; // 2 minutes
export const STORAGE_KEY_LIVE_TV_DAILY_LIMIT = 'LIVE_TV_DAILY_WATCH_TIME';

export const readStore_LiveTv_DailyLimit = () => {
  try {
    const d = JSON.parse(localStorage.getItem(STORAGE_KEY_LIVE_TV_DAILY_LIMIT));
    return d || null;
  } catch {
    return null;
  }
};

export const writeStore_LiveTv_DailyLimit = (watchTime) => {
  try {
    localStorage.setItem(
      STORAGE_KEY_LIVE_TV_DAILY_LIMIT,
      JSON.stringify({
        date: new Date().toDateString(),
        watchTime
      })
    );
  } catch { }
};

export const resetStore_LiveTv_DailyLimit = () => {
  const d = readStore_LiveTv_DailyLimit();
  if (!d) return 0;

  const today = new Date().toDateString();
  if (d.date !== today) {
    writeStore_LiveTv_DailyLimit(0);
    return 0;
  }

  return d.watchTime ?? 0;
};

export const isLiveTvDailyLimitReached = () => {
  const watchTime = resetStore_LiveTv_DailyLimit();
  return watchTime >= DAILY_LIMIT_LIVE_TV_UNSUB_USER_MS;
}

export const clearLiveTvDailyLimit = () => {
  localStorage.removeItem(STORAGE_KEY_LIVE_TV_DAILY_LIMIT);
}