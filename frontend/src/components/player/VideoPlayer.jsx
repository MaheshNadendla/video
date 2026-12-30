import { useCallback, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import Hls from 'hls.js';
import { Maximize, Minimize, Pause, PictureInPicture2, Play, RotateCcw, RotateCw, Volume2, VolumeX } from 'lucide-react';
import api from '../../api/axiosInstance';
import { formatClock } from '../../lib/format';
import { createSegmentResolver, imageUrl, streamUrl } from '../../lib/media';

const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2];
const MAX_RECOVERIES = 3;

function Control({ label, onClick, className = '', children }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={`flex size-10 shrink-0 items-center justify-center rounded-lg text-white hover:bg-white/15 focus-visible:outline-white ${className}`}>
      {children}
    </button>
  );
}

/**
 * Plays one lecture. Give it key={lecture._id} so each lecture starts fresh.
 * startAt is where to resume from, in seconds.
 */
export default function VideoPlayer({ lecture, startAt = 0, onProgress, onEnded, children }) {
  const videoRef = useRef(null);
  const containerRef = useRef(null);
  const hideTimer = useRef(null);
  const accessToken = useSelector((state) => state.auth.accessToken);

  // Kept in refs so a refreshed login token or a re-render never restarts the video.
  const tokenRef = useRef(accessToken);
  const handlers = useRef({ onProgress, onEnded });
  useEffect(() => { tokenRef.current = accessToken; }, [accessToken]);
  useEffect(() => { handlers.current = { onProgress, onEnded }; }, [onProgress, onEnded]);

  const [resumeFrom] = useState(startAt);
  const [poster] = useState(() => imageUrl(lecture.thumbnail?.url, accessToken));
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(startAt);
  const [duration, setDuration] = useState(lecture.duration || 0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [waiting, setWaiting] = useState(true);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const playlistId = lecture.hlsStream?.masterPlaylistId;
  const useHls = Boolean(playlistId) && Hls.isSupported();

  // Load the video
  useEffect(() => {
    const video = videoRef.current;
    const autoplay = () => video.play().catch(() => { /* The browser wants a click first. */ });

    if (!useHls) {
      const fileId = lecture.videoStream?.driveFileId;
      if (!fileId) return;
      const onReady = () => {
        if (resumeFrom) video.currentTime = resumeFrom;
        autoplay();
      };
      video.addEventListener('loadedmetadata', onReady, { once: true });
      video.src = `${streamUrl(fileId)}?token=${tokenRef.current}`;
      return () => {
        video.removeEventListener('loadedmetadata', onReady);
        video.removeAttribute('src');
        video.load();
      };
    }

    const segmentId = createSegmentResolver(lecture.hlsStream.segmentIds);
    let recoveries = 0;
    const hls = new Hls({
      startPosition: resumeFrom || -1,
      maxBufferLength: 30,
      xhrSetup: (xhr, url) => {
        const id = segmentId(url);
        xhr.open('GET', id ? streamUrl(id) : url, true);
        xhr.setRequestHeader('Authorization', `Bearer ${tokenRef.current}`);
      }
    });
    hls.on(Hls.Events.MANIFEST_PARSED, autoplay);
    hls.on(Hls.Events.FRAG_BUFFERED, () => { recoveries = 0; });
    hls.on(Hls.Events.ERROR, async (_event, data) => {
      if (!data.fatal) return;
      recoveries += 1;
      if (recoveries > MAX_RECOVERIES) {
        hls.stopLoad();
        setFailed(true);
      } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
        hls.recoverMediaError();
      } else {
        // The login token may have expired. Any API call renews it, then loading continues.
        await api.get('/auth/me').catch(() => {});
        await new Promise((resolve) => setTimeout(resolve, 400 * recoveries));
        if (!hls.media) return;
        if (hls.levels.length) hls.startLoad(video.currentTime || resumeFrom);
        else hls.loadSource(streamUrl(playlistId));
      }
    });
    hls.loadSource(streamUrl(playlistId));
    hls.attachMedia(video);
    return () => hls.destroy();
  }, [lecture, playlistId, useHls, resumeFrom, attempt]);

  // Save the position when the student leaves or switches lecture
  useEffect(() => {
    const video = videoRef.current;
    const report = () => {
      if (video.currentTime > 0 && video.duration) handlers.current.onProgress?.(video.currentTime, video.duration, true);
    };
    const onHide = () => { if (document.visibilityState === 'hidden') report(); };
    document.addEventListener('visibilitychange', onHide);
    video.addEventListener('pause', report);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      video.removeEventListener('pause', report);
    };
  }, []);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  }, []);

  const seekBy = useCallback((seconds) => {
    const video = videoRef.current;
    if (!video.duration) return;
    video.currentTime = Math.min(Math.max(0, video.currentTime + seconds), video.duration);
  }, []);

  const toggleMute = useCallback(() => { videoRef.current.muted = !videoRef.current.muted; }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (containerRef.current.requestFullscreen) containerRef.current.requestFullscreen().catch(() => {});
    else videoRef.current.webkitEnterFullscreen?.(); // iPhone
  }, []);

  const wakeControls = useCallback(() => {
    setControlsVisible(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setControlsVisible(false), 2800);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target.closest?.('input, textarea, select, dialog')) return;
      if (e.key === ' ' && e.target.closest?.('button, a')) return;
      const actions = {
        ' ': togglePlay, k: togglePlay,
        ArrowLeft: () => seekBy(-10), j: () => seekBy(-10),
        ArrowRight: () => seekBy(10), l: () => seekBy(10),
        m: toggleMute, f: toggleFullscreen
      };
      const action = actions[e.key];
      if (!action) return;
      e.preventDefault();
      action();
      wakeControls();
    };
    const onFullscreen = () => setFullscreen(document.fullscreenElement === containerRef.current);
    document.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFullscreen);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFullscreen);
      clearTimeout(hideTimer.current);
    };
  }, [togglePlay, seekBy, toggleMute, toggleFullscreen, wakeControls]);

  const readBuffer = (video) => {
    const { buffered: ranges, currentTime } = video;
    for (let i = 0; i < ranges.length; i += 1) {
      if (ranges.start(i) <= currentTime + 0.5 && ranges.end(i) >= currentTime) return ranges.end(i);
    }
    return 0;
  };

  const share = (value) => `${duration ? Math.min(100, (value / duration) * 100) : 0}%`;
  const showControls = controlsVisible || !playing;
  const silence = muted || volume === 0;

  return (
    <div
      ref={containerRef}
      onPointerMove={wakeControls}
      onFocus={wakeControls}
      className={`relative aspect-video w-full overflow-hidden bg-black text-white select-none sm:rounded-xl ${showControls ? '' : 'cursor-none'}`}
    >
      <video
        ref={videoRef}
        className="size-full object-contain"
        poster={poster || undefined}
        playsInline
        onClick={togglePlay}
        onDoubleClick={toggleFullscreen}
        onPlay={() => { setPlaying(true); wakeControls(); }}
        onPause={() => setPlaying(false)}
        onPlaying={() => { setWaiting(false); setFailed(false); }}
        onCanPlay={() => setWaiting(false)}
        onWaiting={() => setWaiting(true)}
        onDurationChange={(e) => Number.isFinite(e.currentTarget.duration) && setDuration(e.currentTarget.duration)}
        onProgress={(e) => setBuffered(readBuffer(e.currentTarget))}
        onVolumeChange={(e) => { setVolume(e.currentTarget.volume); setMuted(e.currentTarget.muted); }}
        onTimeUpdate={(e) => {
          const video = e.currentTarget;
          setTime(video.currentTime);
          setBuffered(readBuffer(video));
          if (video.duration && !video.paused) handlers.current.onProgress?.(video.currentTime, video.duration, false);
        }}
        onEnded={() => handlers.current.onEnded?.()}
        onError={() => { if (!useHls) setFailed(true); }}
      />

      {waiting && !failed && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center" role="status">
          <span className="size-12 animate-spin rounded-full border-3 border-white/30 border-t-white" />
          <span className="sr-only">Loading video</span>
        </div>
      )}

      {!playing && !waiting && !failed && !children && (
        <button type="button" onClick={togglePlay} aria-label="Play" className="absolute top-1/2 left-1/2 flex size-18 -translate-1/2 items-center justify-center rounded-full bg-[#5fe0d2] text-[#05211e] transition-transform hover:scale-105">
          <Play size={30} fill="currentColor" className="ml-1" />
        </button>
      )}

      <div className={`absolute inset-x-0 bottom-0 bg-linear-to-t from-black/85 to-transparent px-3 pt-14 pb-2 transition-opacity duration-200 sm:px-4 ${showControls ? 'opacity-100' : 'pointer-events-none opacity-0'}`}>
        <input
          type="range" min="0" max={duration || 0} step="0.1" value={Math.min(time, duration || 0)}
          onChange={(e) => { const next = Number(e.target.value); videoRef.current.currentTime = next; setTime(next); }}
          aria-label="Seek" aria-valuetext={`${formatClock(time)} of ${formatClock(duration)}`}
          className="slider block" style={{ '--value': share(time), '--buffered': share(buffered) }}
        />
        <div className="mt-1 flex items-center gap-0.5 sm:gap-1">
          <Control label={playing ? 'Pause (k)' : 'Play (k)'} onClick={togglePlay}>
            {playing ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
          </Control>
          <Control label="Back 10 seconds (j)" onClick={() => seekBy(-10)}><RotateCcw size={19} /></Control>
          <Control label="Forward 10 seconds (l)" onClick={() => seekBy(10)}><RotateCw size={19} /></Control>
          <Control label={silence ? 'Unmute (m)' : 'Mute (m)'} onClick={toggleMute}>{silence ? <VolumeX size={20} /> : <Volume2 size={20} />}</Control>
          <input
            type="range" min="0" max="1" step="0.05" value={silence ? 0 : volume}
            onChange={(e) => { const next = Number(e.target.value); videoRef.current.volume = next; videoRef.current.muted = next === 0; }}
            aria-label="Volume" className="slider hidden max-w-20 sm:block" style={{ '--value': `${silence ? 0 : volume * 100}%` }}
          />
          <span className="ml-2 text-sm font-medium whitespace-nowrap tabular-nums">{formatClock(time)} / {formatClock(duration)}</span>

          <select
            value={speed}
            onChange={(e) => { const next = Number(e.target.value); videoRef.current.playbackRate = next; setSpeed(next); }}
            aria-label="Playback speed"
            className="ml-auto h-10 rounded-lg bg-transparent px-1.5 text-sm font-semibold hover:bg-white/15 focus-visible:outline-white"
          >
            {SPEEDS.map((value) => <option key={value} value={value} className="bg-[#131b1f] text-white">{value}x</option>)}
          </select>
          {document.pictureInPictureEnabled && (
            <Control label="Picture in picture" className="max-sm:hidden" onClick={() => (document.pictureInPictureElement ? document.exitPictureInPicture() : videoRef.current.requestPictureInPicture().catch(() => {}))}>
              <PictureInPicture2 size={19} />
            </Control>
          )}
          <Control label={fullscreen ? 'Exit full screen (f)' : 'Full screen (f)'} onClick={toggleFullscreen}>{fullscreen ? <Minimize size={20} /> : <Maximize size={20} />}</Control>
        </div>
      </div>

      {failed && (
        <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/85 px-6 text-center">
          <p className="max-w-sm font-semibold">This video didn't load. Check your connection and try again.</p>
          <button type="button" onClick={() => { setFailed(false); setWaiting(true); setAttempt((n) => n + 1); }} className="h-11 rounded-lg bg-[#5fe0d2] px-5 text-sm font-semibold text-[#05211e]">Try again</button>
        </div>
      )}
      {children}
    </div>
  );
}
