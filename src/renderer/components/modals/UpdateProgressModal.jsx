import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

const formatBytes = (bytes) => {
  if (!bytes && bytes !== 0) return '';
  const sizes = ['B', 'KB', 'MB', 'GB'];
  if (bytes === 0) return '0 B';
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const value = bytes / Math.pow(1024, i);
  return `${value.toFixed(i === 0 ? 0 : 1)} ${sizes[i]}`;
};

const formatSeconds = (seconds) => {
  if (!isFinite(seconds) || seconds < 0) return '—';
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return `${m}:${String(sec).padStart(2, '0')}`;
};

const UpdateProgressModal = () => {
  const { t } = useTranslation();

  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState('idle'); // idle | downloading | ready | error | stalled
  const [percent, setPercent] = useState(0);
  const [bytesPerSecond, setBps] = useState(0);
  const [transferred, setTransferred] = useState(0);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');
  const [stalledReason, setStalledReason] = useState('');

  const startTimeRef = useRef(null);
  const pollRef = useRef(null);

  const etaSeconds = useMemo(() => {
    if (!bytesPerSecond || !total) return Infinity;
    const remaining = Math.max(total - transferred, 0);
    return remaining / bytesPerSecond;
  }, [bytesPerSecond, total, transferred]);

  useEffect(() => {
    const onStarted = () => {
      startTimeRef.current = Date.now();
      setOpen(true);
      setStage('downloading');
      setPercent(0);
      setBps(0);
      setTransferred(0);
      setTotal(0);
      setError('');
    };

    const onProgress = (progress) => {
      setOpen(true);
      setStage('downloading');
      const pct = typeof progress.percent === 'number' && isFinite(progress.percent)
        ? progress.percent
        : (typeof progress.transferred === 'number' && typeof progress.total === 'number' && progress.total > 0
            ? (progress.transferred / progress.total) * 100
            : 0);
      setPercent(Math.max(0, Math.min(100, pct)));
      if (typeof progress.bytesPerSecond === 'number') setBps(progress.bytesPerSecond);
      if (typeof progress.transferred === 'number') setTransferred(progress.transferred);
      if (typeof progress.total === 'number') setTotal(progress.total);
    };

    const onDownloaded = () => {
      setStage('ready');
      setPercent(100);
    };

    const onError = (errMsg) => {
      setStage('error');
      setError(typeof errMsg === 'string' ? errMsg : (errMsg?.message || 'Unknown error'));
    };

    // Attach listeners via preload exposed API
    window.api.updater.onDownloadStarted(onStarted);
    window.api.updater.onDownloadProgress(onProgress);
    window.api.updater.onUpdateDownloaded(onDownloaded);
    window.api.updater.onStalled((payload) => {
      setStage('stalled');
      setStalledReason(payload.reason);
    });
    window.api.updater.onResumed(() => {
      setStage('downloading');
    });
    window.api.updater.onError(onError);

    // In case download already started before component mounted, ask for status
    (async () => {
      try {
        const res = await window.api.updater.getStatus();
        if (res?.success && res.data) {
          if (res.data.isUpdateDownloaded) {
            setOpen(true);
            setStage('ready');
            setPercent(100);
          } else if (res.data.downloadProgress > 0) {
            setOpen(true);
            setStage('downloading');
            setPercent(Math.round(res.data.downloadProgress));
          }
        }
      } catch (_) { /* ignore */ }
    })();

    return () => {
      window.api.updater.removeAllUpdateListeners();
    };
  }, []);

  // Polling fallback in case progress events are throttled or missed
  useEffect(() => {
    if (stage === 'downloading') {
      if (pollRef.current) clearInterval(pollRef.current);
      pollRef.current = setInterval(async () => {
        try {
          const res = await window.api.updater.getStatus();
          const data = res?.data;
          if (res?.success && data) {
            const t = typeof data.totalBytes === 'number' ? data.totalBytes : total;
            const tr = typeof data.transferredBytes === 'number' ? data.transferredBytes : transferred;
            const bps = typeof data.bytesPerSecond === 'number' ? data.bytesPerSecond : bytesPerSecond;
            if (typeof t === 'number') setTotal(t);
            if (typeof tr === 'number') setTransferred(tr);
            if (typeof bps === 'number') setBps(bps);
            const pct = typeof data.downloadProgress === 'number' && isFinite(data.downloadProgress)
              ? data.downloadProgress
              : (t > 0 ? (tr / t) * 100 : percent);
            setPercent(Math.max(0, Math.min(100, pct)));
          }
        } catch (_) { /* ignore */ }
      }, 1000);
    } else if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [stage]);

  const handleInstall = async () => {
    try {
      await window.api.updater.quitAndInstall();
    } catch (e) {
      setStage('error');
      setError(e?.message || 'Failed to install update');
    }
  };

  const handleBackground = () => setOpen(false);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/40">
      <div className="w-[520px] max-w-[92vw] rounded-lg bg-white shadow-xl dark:bg-gray-900">
        <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between">
          <h3 className="text-base font-semibold text-gray-800 dark:text-gray-100">
            {stage === 'downloading' && t('update.downloading', { defaultValue: 'Downloading update…' })}
            {stage === 'ready' && t('update.readyToInstall', { defaultValue: 'Update ready to install' })}
            {stage === 'error' && t('update.error', { defaultValue: 'Update error' })}
          </h3>
          {stage === 'downloading' && (
            <button onClick={handleBackground} className="text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200">
              {t('common.background', { defaultValue: 'Background' })}
            </button>
          )}
        </div>

        {(stage === 'downloading' || stage === 'stalled') && (
          <div className="px-5 py-5 space-y-4">
            <div>
              <div className="flex items-center justify-between text-sm text-gray-600 dark:text-gray-300 mb-2">
                <span>{t('update.progress', { defaultValue: 'Progress' })}</span>
                <span>{percent.toFixed(1)}%</span>
              </div>
              <div className="h-2 w-full bg-gray-200 dark:bg-gray-800 rounded-full overflow-hidden">
                <div className={`h-full ${stage === 'stalled' ? 'bg-yellow-600 dark:bg-yellow-500' : 'bg-blue-600 dark:bg-blue-500'} transition-all duration-300`} style={{ width: `${percent}%` }} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm text-gray-700 dark:text-gray-300">
              <div>
                <div className="text-gray-500 dark:text-gray-400">{t('update.size', { defaultValue: 'Size' })}</div>
                <div>{formatBytes(transferred)} / {formatBytes(total)}</div>
              </div>
              <div>
                <div className="text-gray-500 dark:text-gray-400">{t('update.speed', { defaultValue: 'Speed' })}</div>
                <div>{bytesPerSecond ? `${formatBytes(bytesPerSecond)}/s` : '—'}</div>
              </div>
              <div>
                <div className="text-gray-500 dark:text-gray-400">{t('update.timeRemaining', { defaultValue: 'Time remaining' })}</div>
                <div>{formatSeconds(etaSeconds)}</div>
              </div>
              <div>
                <div className="text-gray-500 dark:text-gray-400">{t('update.started', { defaultValue: 'Started' })}</div>
                <div>{startTimeRef.current ? new Date(startTimeRef.current).toLocaleTimeString() : '—'}</div>
              </div>
            </div>

            {stage === 'stalled' && (
              <div className="mt-3 text-sm text-yellow-700 dark:text-yellow-400">
                {stalledReason === 'network-error-retry' ? t('update.retryingMessage', { defaultValue: 'Network error detected. Retrying download...' }) : t('update.stalledMessage', { defaultValue: 'Download appears to be stalled. This can happen due to slow network or GitHub throttling. It may resume automatically. You can keep this window open or try again later.' })}
              </div>
            )}
          </div>
        )}

        {stage === 'ready' && (
          <div className="px-5 py-6">
            <div className="text-sm text-gray-700 dark:text-gray-300 mb-4">
              {t('update.downloadComplete', { defaultValue: 'Download complete. The application needs to restart to install the update.' })}
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setOpen(false)}
                className="px-4 py-2 text-sm rounded-md border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200 bg-white dark:bg-transparent hover:bg-gray-50 dark:hover:bg-gray-800"
              >
                {t('common.later', { defaultValue: 'Later' })}
              </button>
              <button
                onClick={handleInstall}
                className="px-4 py-2 text-sm rounded-md text-white bg-green-600 hover:bg-green-700"
              >
                {t('update.installNow', { defaultValue: 'Install now' })}
              </button>
            </div>
          </div>
        )}

        {stage === 'error' && (
          <div className="px-5 py-6">
            <div className="text-sm text-red-600 dark:text-red-400 mb-4 break-words">
              {error || t('update.downloadError', { defaultValue: 'An error occurred while downloading the update.' })}
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => setOpen(false)}
                className="px-4 py-2 text-sm rounded-md border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200 bg-white dark:bg-transparent hover:bg-gray-50 dark:hover:bg-gray-800"
              >
                {t('common.close', { defaultValue: 'Close' })}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default UpdateProgressModal;
