/* eslint-disable */
import { useState, useEffect, useCallback, useRef, useMemo, memo } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import {
  Radio,
  RefreshCw,
  Wifi,
  WifiOff,
  Music,
  Mic,
  Clock,
  AlertCircle,
  AlertTriangle,
  CheckCircle,
  Calendar,
  History,
  Volume2,
  Timer,
} from 'lucide-react';
import { Button } from '../components/ui/button';
import { getAuthToken } from '../lib/authToken';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// Helper to format countdown
const formatCountdown = (seconds) => {
  if (seconds <= 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

const getItemTypeIcon = (type) => {
  switch (type) {
    case 'show_name': return <Radio className="w-4 h-4" />;
    case 'now_playing': return <Music className="w-4 h-4" />;
    case 'presenter_name': return <Mic className="w-4 h-4" />;
    case 'scheduled_text': return <Calendar className="w-4 h-4" />;
    case 'audio_trigger': return <Volume2 className="w-4 h-4" />;
    default: return <Radio className="w-4 h-4" />;
  }
};

const getItemTypeLabel = (type) => {
  switch (type) {
    case 'show_name': return 'Show';
    case 'now_playing': return 'Now Playing';
    case 'presenter_name': return 'Presenter';
    case 'scheduled_text': return 'Scheduled';
    case 'audio_trigger': return 'Audio Trigger';
    case 'custom_text': return 'Custom';
    default: return type;
  }
};

// Moved outside parent — React can now properly memo & diff
const TroubleshootButton = ({ station }) => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const run = async () => {
    setOpen(true);
    setLoading(true);
    setResult(null);
    try {
      const token = getAuthToken();
      const r = await axios.get(`${API}/rds/troubleshoot/${station}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setResult(r.data);
    } catch (e) {
      setResult({ ok: false, error: e.response?.data?.detail || e.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        onClick={run}
        data-testid={`troubleshoot-btn-${station}`}
        className="border-[#7380b6]/40 text-[#7380b6] hover:bg-[#7380b6]/10 h-7 px-2 text-xs"
      >
        <AlertTriangle className="w-3.5 h-3.5 mr-1" /> Troubleshoot
      </Button>
      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-y-auto"
               data-testid={`troubleshoot-dialog-${station}`}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-100 sticky top-0 bg-white">
              <div>
                <h3 className="text-lg font-semibold text-zinc-900">Troubleshoot — {station.toUpperCase()}</h3>
                <p className="text-xs text-zinc-500">Live diagnostics of the stream monitor chain</p>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" onClick={run} disabled={loading} className="h-8">
                  <RefreshCw className={`w-3.5 h-3.5 mr-1 ${loading ? 'animate-spin' : ''}`} /> Retry
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setOpen(false)} className="h-8">Sluit</Button>
              </div>
            </div>
            <div className="px-6 py-4 space-y-3">
              {loading && (
                <div className="flex items-center gap-2 text-zinc-500 text-sm">
                  <RefreshCw className="w-4 h-4 animate-spin" /> Checking…
                </div>
              )}
              {result?.error && (
                <div className="rounded-lg bg-[#7380b6]/10 border border-[#7380b6]/30 px-3 py-2 text-sm text-[#5f6ca3]">
                  {result.error}
                </div>
              )}
              {result?.summary && (
                <div className={`rounded-lg px-4 py-3 text-sm ${result.ok ? 'bg-emerald-50 border border-emerald-200 text-emerald-800' : 'bg-[#7380b6]/10 border border-[#7380b6]/30 text-[#4a5583]'}`}>
                  <div className="font-semibold mb-0.5">{result.ok ? 'All checks OK' : 'Problem found'}</div>
                  <div className="text-xs">{result.summary}</div>
                </div>
              )}
              {result?.checks && (
                <ul className="space-y-2">
                  {result.checks.map((c, i) => {
                    const icon = c.ok === true ? <CheckCircle className="w-4 h-4 text-emerald-500 mt-0.5" />
                      : c.ok === false ? <AlertCircle className="w-4 h-4 text-[#7380b6] mt-0.5" />
                      : <Clock className="w-4 h-4 text-zinc-400 mt-0.5" />;
                    return (
                      <li key={i} className="flex items-start gap-3 rounded-lg border border-zinc-200 px-3 py-2 bg-zinc-50">
                        {icon}
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-zinc-900">{c.name}</div>
                          <div className="text-xs text-zinc-600 break-words">{c.detail}</div>
                          {c.data && Object.keys(c.data).length > 0 && (
                            <details className="mt-1">
                              <summary className="text-[11px] text-zinc-400 cursor-pointer hover:text-zinc-600">data</summary>
                              <pre className="mt-1 text-[11px] bg-white border border-zinc-200 rounded p-2 overflow-x-auto">{JSON.stringify(c.data, null, 2)}</pre>
                            </details>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              {result?.recent_logs?.length > 0 && (
                <details className="mt-2">
                  <summary className="text-xs text-zinc-500 cursor-pointer">Last 10 logs</summary>
                  <div className="mt-2 max-h-48 overflow-y-auto text-[11px] font-mono bg-zinc-900 text-zinc-100 rounded-lg p-3">
                    {result.recent_logs.map((l, i) => (
                      <div key={i}>
                        <span className="text-zinc-400">{l.timestamp}</span>{' '}
                        <span className={l.stream_online ? 'text-emerald-400' : 'text-[#7380b6]'}>{l.status}</span>{' '}
                        listeners={l.current_listeners} song="{(l.song_title || '').slice(0, 40)}"
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

// Moved outside parent — React can now properly memo & diff
const StationCard = memo(({ station, data, stationName, staleCountdown, showEndCountdown, scheduledTextCountdown }) => {
  const isLive = data?.live_show?.title;
  const calendarLive = data?.calendar_live_show;
  const streamOnline = data?.now_playing?.online;
  const isStale = data?.now_playing?.is_stale;
  const cacheStale = data?.cache_stale;

  // "RDS active" means the builder scheduler is still pushing output to the
  // API endpoints. The audio stream going down should NOT flip the whole
  // station offline — the scheduler keeps sending show-name / static text
  // to MagicRDS + downstream consumers. We consider RDS active when
  // `updated_at` was written within the last 3 minutes.
  const rdsActive = useMemo(() => {
    const ts = data?.updated_at;
    if (!ts) return false;
    const then = new Date(ts).getTime();
    if (isNaN(then)) return false;
    return Date.now() - then < 3 * 60 * 1000;
  }, [data?.updated_at]);

  const shouldSkipCustom = data?.current_item_type === 'custom_text';
  const displayType = shouldSkipCustom
    ? (isLive ? 'show_name' : 'now_playing')
    : data?.current_item_type;
  const displayText = shouldSkipCustom
    ? (isLive ? data.live_show.title : (data?.now_playing?.song || '-'))
    : data?.current_text;

  return (
    <div className="bg-white rounded-xl p-6 space-y-4">
      {cacheStale && (
        <div className="bg-amber-500/20 border border-amber-500/50 rounded-lg p-3 flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-amber-400" />
          <div className="flex-1">
            <p className="text-amber-400 text-sm font-medium">Cache out of sync!</p>
            <p className="text-amber-400/70 text-xs">{data?.cache_stale_reason}</p>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="border-amber-500/50 text-amber-400 hover:bg-amber-500/20"
            onClick={() => window.dispatchEvent(new CustomEvent('force-refresh'))}
          >
            Fix
          </Button>
        </div>
      )}

      {/* Station Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
            station === 'mfy' ? 'bg-blue-500/20 text-blue-400' : 'bg-green-500/20 text-green-400'
          }`}>
            <Radio className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-zinc-900">{stationName}</h3>
            <p className="text-sm text-zinc-400 uppercase">{station}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {rdsActive ? (
            <span
              className="flex items-center gap-1 text-green-400 text-sm"
              title="The RDS scheduler is pushing updates to the API endpoints"
              data-testid={`rds-status-online-${station}`}
            >
              <Wifi className="w-4 h-4" /> Online
            </span>
          ) : (
            <>
              <span
                className="flex items-center gap-1 text-[#7380b6] text-sm"
                title="The RDS scheduler has not written an update recently"
                data-testid={`rds-status-offline-${station}`}
              >
                <WifiOff className="w-4 h-4" /> Offline
              </span>
              <TroubleshootButton station={station} />
            </>
          )}
          {rdsActive && !streamOnline && (
            <span
              className="flex items-center gap-1 text-amber-500 text-xs px-2 py-0.5 rounded-full bg-amber-500/10"
              title="The audio stream is offline — Clara keeps sending show name / static text"
              data-testid={`stream-offline-badge-${station}`}
            >
              <WifiOff className="w-3 h-3" /> Stream offline
            </span>
          )}
        </div>
      </div>

      {/* Current Output */}
      <div className="bg-white rounded-lg p-4 border border-zinc-200">
        <div className="flex items-center gap-2 mb-2">
          {getItemTypeIcon(displayType)}
          <span className="text-xs text-zinc-400 uppercase tracking-wider">
            {getItemTypeLabel(displayType)}
          </span>
          {data?.scheduled_text_active && (
            <span className="ml-auto px-2 py-0.5 bg-amber-500/20 text-amber-400 text-xs rounded">
              Scheduled Active
            </span>
          )}
          {data?.audio_trigger_active && (
            <span className="ml-auto px-2 py-0.5 bg-purple-500/20 text-purple-400 text-xs rounded">
              Audio Trigger
            </span>
          )}
        </div>
        <p className="text-2xl font-bold text-zinc-900 leading-tight" data-testid={`${station}-current-text`}>
          {displayText || '-'}
        </p>
        {isLive && data.live_show.presenters?.length > 0 && (
          <p className="text-sm text-zinc-400 mt-2">
            <Mic className="w-4 h-4 inline mr-1" />
            {data.live_show.presenters.join(', ')}
          </p>
        )}
      </div>

      {/* Status Grid */}
      <div className="grid grid-cols-2 gap-3">
        {/* Live Show */}
        <div className="bg-white rounded-lg p-3 border border-zinc-200">
          <div className="flex items-center justify-between text-zinc-400 text-xs mb-1">
            <div className="flex items-center gap-2">
              <Mic className="w-3 h-3" /> Live Show
            </div>
            {showEndCountdown !== null && showEndCountdown > 0 && (
              <div className={`flex items-center gap-1 ${showEndCountdown < 300 ? 'text-amber-400' : 'text-zinc-500'}`}>
                <Timer className="w-3 h-3" />
                <span>ends in {formatCountdown(showEndCountdown)}</span>
              </div>
            )}
          </div>
          {calendarLive ? (
            <div>
              <p className="text-sm font-medium text-zinc-900 truncate">{calendarLive.title}</p>
              <p className="text-xs text-zinc-500">{calendarLive.start_time} - {calendarLive.end_time}</p>
              {!isLive && (
                <p className="text-xs text-amber-400 mt-1">
                  <AlertCircle className="w-3 h-3 inline mr-1" />Cache not updated
                </p>
              )}
            </div>
          ) : isLive ? (
            <div>
              <p className="text-sm font-medium text-zinc-900 truncate">{data.live_show.title}</p>
              <p className="text-xs text-zinc-500">{data.live_show.start_time} - {data.live_show.end_time}</p>
              <p className="text-xs text-amber-400 mt-1">
                <AlertCircle className="w-3 h-3 inline mr-1" />Show ended (cache stale)
              </p>
            </div>
          ) : (
            <p className="text-sm text-zinc-500">No live show</p>
          )}
        </div>

        {/* Now Playing */}
        <div className="bg-white rounded-lg p-3 border border-zinc-200">
          <div className="flex items-center justify-between text-zinc-400 text-xs mb-1">
            <div className="flex items-center gap-2">
              <Music className="w-3 h-3" /> Now Playing
              {isStale && <span className="text-amber-400">(stale)</span>}
            </div>
            {!isStale && staleCountdown !== null && staleCountdown > 0 && (
              <div className={`flex items-center gap-1 ${staleCountdown < 120 ? 'text-amber-400' : 'text-zinc-500'}`}>
                <Timer className="w-3 h-3" />
                <span>{formatCountdown(staleCountdown)}</span>
              </div>
            )}
          </div>
          <p className="text-sm text-zinc-700 truncate">{data?.now_playing?.song || '-'}</p>
        </div>

        {/* Scheduled Text */}
        <div className="bg-white rounded-lg p-3 border border-zinc-200">
          <div className="flex items-center justify-between text-zinc-400 text-xs mb-1">
            <div className="flex items-center gap-2">
              <Calendar className="w-3 h-3" /> Scheduled Text
            </div>
            {scheduledTextCountdown !== null && scheduledTextCountdown > 0 && !data?.active_scheduled_text && (
              <div className={`flex items-center gap-1 ${scheduledTextCountdown < 60 ? 'text-purple-400 animate-pulse' : 'text-zinc-500'}`}>
                <Timer className="w-3 h-3" />
                <span>{formatCountdown(scheduledTextCountdown)}</span>
              </div>
            )}
          </div>
          {data?.active_scheduled_text ? (
            <div>
              <p className="text-sm font-medium text-purple-400 truncate animate-pulse">{data.active_scheduled_text.text}</p>
              <p className="text-xs text-green-400">LIVE NOW</p>
            </div>
          ) : data?.next_scheduled_text ? (
            <div>
              <p className="text-sm text-zinc-400 truncate">{data.next_scheduled_text.text}</p>
              <p className="text-xs text-zinc-500">{data.next_scheduled_text.recurrence}</p>
            </div>
          ) : (
            <p className="text-sm text-zinc-500">None scheduled</p>
          )}
        </div>

        {/* Sequence Status */}
        <div className="bg-white rounded-lg p-3 border border-zinc-200">
          <div className="flex items-center gap-2 text-zinc-400 text-xs mb-1">
            <RefreshCw className="w-3 h-3" /> Sequence
          </div>
          {data?.sequence_enabled ? (
            <span className="flex items-center gap-1 text-green-400 text-sm">
              <CheckCircle className="w-4 h-4" /> Enabled
            </span>
          ) : (
            <span className="flex items-center gap-1 text-zinc-500 text-sm">
              <AlertCircle className="w-4 h-4" /> Disabled
            </span>
          )}
        </div>
      </div>
    </div>
  );
});

StationCard.displayName = 'StationCard';

const RDSMonitorPage = () => {
  const { mainSiteSlug } = useParams();
  const [monitorData, setMonitorData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [autoSync, setAutoSync] = useState(true);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [forceRefreshing, setForceRefreshing] = useState(false);
  const [lastAutoSync, setLastAutoSync] = useState(null);
  const intervalRef = useRef(null);
  const countdownRef = useRef(null);
  const fetchingRef = useRef(false);
  const abortRef = useRef(null);
  const lastFetchStartRef = useRef(null);
  const [fetchErrors, setFetchErrors] = useState(0);

  // Dynamic station config
  const [stations, setStations] = useState([]);
  const stationCodesRef = useRef([]);

  // Fetch station configs once
  useEffect(() => {
    const fetchStations = async () => {
      try {
        const token = getAuthToken();
        const siteRes = await fetch(`${API}/main-sites/by-slug/${mainSiteSlug}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!siteRes.ok) return;
        const siteData = await siteRes.json();
        const stRes = await fetch(`${API}/rds-stations/${siteData.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (stRes.ok) {
          const stData = await stRes.json();
          const stList = stData.stations || [];
          setStations(stList);
          stationCodesRef.current = stList.map(s => s.code);
        }
      } catch (e) { console.error('Station fetch error:', e); }
    };
    if (mainSiteSlug) fetchStations();
  }, [mainSiteSlug]);

  // Store countdown target timestamps — dynamic per station
  const countdownTargetsRef = useRef({});
  const showEndTargetsRef = useRef({});
  const scheduledTextTargetsRef = useRef({});
  const [tick, setTick] = useState(0);

  // Initialize countdown TARGET TIMESTAMPS when monitorData changes
  useEffect(() => {
    if (!monitorData?.stations) return;
    const now = Date.now();
    const codes = stationCodesRef.current.length > 0
      ? stationCodesRef.current
      : Object.keys(monitorData.stations);

    for (const s of codes) {
      const staleAt = monitorData.stations[s]?.now_playing?.stale_at;
      countdownTargetsRef.current[s] = staleAt ? new Date(staleAt).getTime() : null;

      const secEnd = monitorData.stations[s]?.calendar_live_show?.seconds_until_end;
      showEndTargetsRef.current[s] = secEnd != null ? now + secEnd * 1000 : null;

      const secSched = monitorData.stations[s]?.next_scheduled_text?.seconds_until;
      scheduledTextTargetsRef.current[s] = secSched != null ? now + secSched * 1000 : null;
    }
    setTick(t => t + 1);
  }, [monitorData]);

  // Single countdown interval — compute remaining from absolute targets (tab-throttling safe)
  useEffect(() => {
    countdownRef.current = setInterval(() => {
      setTick(t => t + 1); // one re-render per second
    }, 1000);
    return () => { if (countdownRef.current) clearInterval(countdownRef.current); };
  }, []);

  // Derive countdown SECONDS from target timestamps (computed on every tick)
  const now = Date.now();
  const countdowns = {};
  const showEndCountdowns = {};
  const scheduledTextCountdowns = {};
  const codes = stations.length > 0 ? stations.map(s => s.code) : Object.keys(monitorData?.stations || {});
  for (const s of codes) {
    countdowns[s] = countdownTargetsRef.current[s] ? Math.max(0, Math.floor((countdownTargetsRef.current[s] - now) / 1000)) : null;
    showEndCountdowns[s] = showEndTargetsRef.current[s] ? Math.max(0, Math.floor((showEndTargetsRef.current[s] - now) / 1000)) : null;
    scheduledTextCountdowns[s] = scheduledTextTargetsRef.current[s] ? Math.max(0, Math.floor((scheduledTextTargetsRef.current[s] - now) / 1000)) : null;
  }

  const fetchMonitorData = useCallback(async () => {
    // Safety: force-reset the lock if it's been stuck for more than 15 seconds
    if (fetchingRef.current && lastFetchStartRef.current && Date.now() - lastFetchStartRef.current > 15000) {
      console.warn('RDS Monitor: fetch lock stuck, force-resetting');
      fetchingRef.current = false;
    }
    // Prevent overlapping fetches
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    lastFetchStartRef.current = Date.now();

    // Cancel any previous in-flight request
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const stCodes = stationCodesRef.current;
      const stationsParam = stCodes.length > 0 ? `?stations=${stCodes.join(',')}` : '';
      const response = await axios.get(`${API}/rds-builder/monitor${stationsParam}`, {
        signal: controller.signal,
        timeout: 8000,
      });
      setMonitorData(response.data);
      setLastUpdate(new Date());
      setFetchErrors(0);
    } catch (error) {
      if (!axios.isCancel(error) && error.code !== 'ERR_CANCELED') {
        console.error('Failed to fetch monitor data:', error);
        setFetchErrors(prev => prev + 1);
      }
    } finally {
      setLoading(false);
      fetchingRef.current = false;
      lastFetchStartRef.current = null;
    }
  }, []);

  const forceRefresh = useCallback(async (isAutomatic = false) => {
    if (forceRefreshing) return; // Already refreshing
    setForceRefreshing(true);
    if (isAutomatic) {
      setLastAutoSync(new Date());
    }
    try {
      await axios.post(`${API}/rds-builder/monitor/force-refresh`);
      await new Promise(resolve => setTimeout(resolve, 500));
      // Reset fetching lock so the fetch can proceed
      fetchingRef.current = false;
      await fetchMonitorData();
    } catch (error) {
      console.error('Force refresh failed:', error);
    } finally {
      setForceRefreshing(false);
    }
  }, [fetchMonitorData, forceRefreshing]);

  // Auto-sync: force refresh when cache is stale (throttled to 60s)
  const lastAutoSyncRef = useRef(0);
  useEffect(() => {
    if (!autoSync || !monitorData?.stations) return;

    const anyStale = Object.values(monitorData.stations).some(s => s?.cache_stale);

    if (anyStale && !forceRefreshing) {
      const ts = Date.now();
      if (ts - lastAutoSyncRef.current > 60000) {
        lastAutoSyncRef.current = ts;
        forceRefresh(true);
      }
    }
  }, [monitorData, forceRefreshing, forceRefresh, autoSync]);

  // Data refresh every 5 seconds (was 10s)
  useEffect(() => {
    fetchMonitorData();
    if (autoRefresh) {
      intervalRef.current = setInterval(fetchMonitorData, 5000);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      // Cancel any pending request on unmount
      if (abortRef.current) abortRef.current.abort();
    };
  }, [fetchMonitorData, autoRefresh]);

  // Restart polling when tab becomes visible again (browsers throttle background tabs)
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && autoRefresh) {
        fetchingRef.current = false; // Reset lock
        fetchMonitorData();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [fetchMonitorData, autoRefresh]);

  // Listen for force refresh events from StationCard
  useEffect(() => {
    const handleForceRefresh = () => forceRefresh(false);
    window.addEventListener('force-refresh', handleForceRefresh);
    return () => window.removeEventListener('force-refresh', handleForceRefresh);
  }, [forceRefresh]);

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <RefreshCw className="w-8 h-8 text-zinc-400 animate-spin" />
      </div>
    );
  }

  const hasStaleCache = monitorData?.stations && Object.values(monitorData.stations).some(s => s?.cache_stale);

  return (
    <div>
      <div className="space-y-6">
        {/* Toolbar */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2 text-[13px] text-zinc-500">
            <Clock className="w-4 h-4" />
            <span className="tabular-nums">{monitorData?.timestamp_formatted}</span>
            {lastAutoSync && <span className="text-zinc-400">· synced {lastAutoSync.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>}
          </div>
          <div className="flex items-center gap-1 p-1 rounded-full bg-zinc-100">
            <button type="button" onClick={() => setAutoRefresh(!autoRefresh)} className={`h-8 px-3 rounded-full text-[12.5px] font-medium inline-flex items-center gap-1.5 ${autoRefresh ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-900'}`} data-testid="auto-refresh-toggle" title="Refresh every 5 seconds">
              <span className={`w-1.5 h-1.5 rounded-full ${autoRefresh ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-400'}`} />{autoRefresh ? 'Live' : 'Paused'}
            </button>
            <button type="button" onClick={() => setAutoSync(!autoSync)} className={`h-8 px-3 rounded-full text-[12.5px] font-medium inline-flex items-center gap-1.5 ${autoSync ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-900'}`} data-testid="auto-sync-toggle" title="Rebuild a stale show cache automatically">
              <CheckCircle className={`w-3.5 h-3.5 ${autoSync ? 'text-emerald-600' : ''} ${hasStaleCache && autoSync ? 'animate-pulse' : ''}`} />Auto-sync
            </button>
            <button type="button" onClick={fetchMonitorData} className="h-8 w-8 rounded-full text-zinc-500 hover:text-zinc-900 hover:bg-white inline-flex items-center justify-center" data-testid="manual-refresh" title="Refresh now">
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => forceRefresh(false)} disabled={forceRefreshing} className="h-8 px-3 rounded-full text-[12.5px] font-medium text-zinc-600 hover:text-zinc-900 hover:bg-white inline-flex items-center gap-1.5 disabled:opacity-50" data-testid="force-refresh-btn" title="Rebuild the show cache and RDS text now">
              <RefreshCw className={`w-3.5 h-3.5 ${forceRefreshing ? 'animate-spin' : ''}`} />Force refresh
            </button>
          </div>
        </div>

        {/* Stale data warning */}
        {lastUpdate && ((Date.now() - lastUpdate.getTime()) > 30000) && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 text-sm" data-testid="stale-warning">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            <span>Data not recently refreshed ({Math.round((Date.now() - lastUpdate.getTime()) / 1000)}s ago). Polling will restart...</span>
            <Button variant="outline" size="sm" onClick={() => { fetchingRef.current = false; fetchMonitorData(); }} className="ml-auto border-amber-500/30 text-amber-400 hover:text-amber-300 text-xs h-6 px-2">
              <RefreshCw className="w-3 h-3 mr-1" /> Refresh Now
            </Button>
          </div>
        )}
        {fetchErrors > 3 && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#7380b6]/10 border border-[#7380b6]/30 text-[#7380b6] text-sm">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            <span>Connection issues — {fetchErrors} failed attempts</span>
          </div>
        )}

        {/* Station Cards */}
        <div className={`grid grid-cols-1 ${stations.length > 1 ? 'lg:grid-cols-2' : ''} gap-6`}>
          {(stations.length > 0
            ? stations
            : Object.keys(monitorData?.stations || {}).map(code => ({ code, name: code.toUpperCase() }))
          ).map((st) => (
            <StationCard
              key={st.code}
              station={st.code}
              stationName={st.name}
              data={monitorData?.stations?.[st.code]}
              staleCountdown={countdowns[st.code]}
              showEndCountdown={showEndCountdowns[st.code]}
              scheduledTextCountdown={scheduledTextCountdowns[st.code]}
            />
          ))}
        </div>

        {/* History Section */}
        <div className="bg-white/80 backdrop-blur rounded-xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <History className="w-5 h-5 text-zinc-400" />
            <h2 className="text-lg font-semibold text-zinc-900">Recent Changes</h2>
            <span className="text-sm text-zinc-500">
              ({monitorData?.history?.filter(h => h.item_type !== 'custom_text')?.length || 0} entries)
            </span>
          </div>

          {monitorData?.history?.filter(h => h.item_type !== 'custom_text')?.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-left text-xs text-zinc-500 uppercase tracking-wider border-b border-zinc-200">
                    <th className="pb-3 pr-4">Time</th>
                    <th className="pb-3 pr-4">Station</th>
                    <th className="pb-3 pr-4">Type</th>
                    <th className="pb-3 pr-4">Text</th>
                    <th className="pb-3 pr-4">Presenters</th>
                    <th className="pb-3">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {monitorData.history.filter(h => h.item_type !== 'custom_text').slice(0, 20).map((entry, index) => (
                    <tr key={entry.id || index} className="text-sm">
                      <td className="py-3 pr-4 text-zinc-400 whitespace-nowrap">{entry.timestamp_formatted}</td>
                      <td className="py-3 pr-4">
                        <span className="px-2 py-0.5 rounded text-xs font-medium bg-zinc-100 text-zinc-700">
                          {entry.station?.toUpperCase()}
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        <span className="flex items-center gap-1 text-zinc-600">
                          {getItemTypeIcon(entry.item_type)}
                          {getItemTypeLabel(entry.item_type)}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-zinc-900 max-w-xs truncate">{entry.text}</td>
                      <td className="py-3 pr-4 text-zinc-400 max-w-xs truncate">
                        {entry.presenters?.length > 0 ? entry.presenters.join(', ') : '-'}
                      </td>
                      <td className="py-3 text-zinc-500">{entry.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-zinc-500 text-center py-8">
              No history yet. Changes will appear here as the RDS rotates.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default RDSMonitorPage;
