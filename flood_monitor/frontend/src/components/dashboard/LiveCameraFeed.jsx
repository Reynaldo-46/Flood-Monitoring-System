import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import { Camera, WifiOff, RefreshCw, Radio } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import api from '../../api/axios';

const STREAM_URL = '/api/v1/stream/index.m3u8';

export function LiveCameraFeed() {
  const videoRef            = useRef(null);
  const hlsRef              = useRef(null);
  const [status, setStatus] = useState('connecting');
  const [retries, setRetries] = useState(0);

  const { data: streamStatus, refetch } = useQuery({
    queryKey:       ['stream-status'],
    queryFn:        () => api.get('/stream/status').then(r => r.data.data),
    refetchInterval: 10000,
  });

  const initHls = () => {
    const video = videoRef.current;
    if (!video) return;

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (!Hls.isSupported()) {
      setStatus('unsupported');
      return;
    }

    setStatus('connecting');

    const hls = new Hls({
      lowLatencyMode:         true,
      backBufferLength:       10,
      maxBufferLength:        10,
      liveSyncDurationCount:  2,
      liveMaxLatencyDurationCount: 5,
    });

    hls.loadSource(STREAM_URL);
    hls.attachMedia(video);

    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      setStatus('live');
      setRetries(0);
      video.play().catch(() => {});
    });

    hls.on(Hls.Events.ERROR, (_e, data) => {
      if (data.fatal) {
        setStatus('error');
        hls.destroy();
        hlsRef.current = null;
        setRetries(r => r + 1);
        setTimeout(initHls, 5000);
      }
    });

    hlsRef.current = hls;
  };

  useEffect(() => {
    const timer = setTimeout(initHls, 1000);
    return () => {
      clearTimeout(timer);
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, []);

  const startStream = async () => {
    await api.post('/stream/start');
    setTimeout(initHls, 3000);
    refetch();
  };

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden">
      <div className="flex items-center justify-between px-5 py-3 border-b border-slate-700">
        <div className="flex items-center gap-2">
          <Camera size={15} className="text-slate-400" />
          <span className="text-sm font-medium text-slate-300">Live Camera Feed</span>
          <span className="text-xs text-slate-500">· CAM-LUMBAN-01</span>
        </div>
        <div className="flex items-center gap-3">
          {status === 'live' && (
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-red-500 blink" />
              <span className="text-xs text-red-400 font-medium">LIVE</span>
            </div>
          )}
          <button
            onClick={() => { refetch(); initHls(); }}
            className="text-slate-500 hover:text-slate-300 transition-colors p-1"
            title="Retry connection">
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      <div className="relative bg-black" style={{ aspectRatio: '16/9' }}>
        <video
          ref={videoRef}
          className="w-full h-full object-cover"
          muted
          playsInline
          autoPlay
          style={{ display: status === 'live' ? 'block' : 'none' }}
        />

        {status === 'connecting' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-900">
            <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            <span className="text-sm text-slate-400">Connecting to stream...</span>
            {retries > 0 && (
              <span className="text-xs text-slate-600">Retry {retries}</span>
            )}
          </div>
        )}

        {(status === 'error' || status === 'unsupported') && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-900">
            <WifiOff size={36} className="text-slate-600" />
            <div className="text-center">
              <p className="text-sm text-slate-400 mb-1">
                {status === 'unsupported'
                  ? 'Browser does not support HLS streaming'
                  : 'Camera stream unavailable'}
              </p>
              <p className="text-xs text-slate-600">
                {streamStatus?.running
                  ? 'FFmpeg is running — stream may still be initializing'
                  : 'FFmpeg is not running'}
              </p>
            </div>
            {!streamStatus?.running && (
              <button
                onClick={startStream}
                className="flex items-center gap-2 text-xs bg-blue-700 hover:bg-blue-600 text-white px-4 py-2 rounded-lg transition-colors">
                <Radio size={12} />
                Start Stream
              </button>
            )}
            <button
              onClick={initHls}
              className="text-xs text-slate-500 hover:text-slate-300 underline transition-colors">
              Retry connection
            </button>
          </div>
        )}
      </div>

      <div className="px-5 py-2.5 border-t border-slate-700 flex items-center justify-between">
        <div className="flex items-center gap-4 text-xs text-slate-500">
          <span>📍 Pagsanjan–Lumban River Bridge</span>
          {streamStatus && (
            <span className={streamStatus.running ? 'text-green-500' : 'text-red-500'}>
              {streamStatus.running ? '● FFmpeg Active' : '● FFmpeg Offline'}
            </span>
          )}
        </div>
        <span className="text-xs text-slate-600">
          {streamStatus?.m3u8_exists ? 'Stream ready' : 'No stream data'}
        </span>
      </div>
    </div>
  );
}