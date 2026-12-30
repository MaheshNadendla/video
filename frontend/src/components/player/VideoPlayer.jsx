import { useCallback, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import Hls from 'hls.js';
import { Lock, LockOpen, Maximize, Minimize, Pause, PictureInPicture2, Play, RotateCcw, RotateCw, Volume2, VolumeX } from 'lucide-react';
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
export default function VideoPlayer({ lecture, startAt = 0, onProgress, onEnded, fullscreen, onToggleFullscreen, children }) {
  const videoRef = useRef(null);
  const audioRef = useRef(null);
  const lastTap = useRef({ time: 0, side: 0 });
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
  const [touch] = useState(() => window.matchMedia('(pointer: coarse)').matches);
  const [locked, setLocked] = useState(false);
  const [skipped, setSkipped] = useState(null); // Shows -10 or +10 after a double tap
  const [waiting, setWaiting] = useState(true);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const playlistId = lecture.hlsStream?.masterPlaylistId;
  const useHls = Boolean(playlistId) && Hls.isSupported();
  // Some lectures keep picture and sound in two files, which are played side by side.
  const audioId = useHls ? '' : lecture.audioStream?.driveFileId || '';

  // Load the video
  useEffect(() => {
    const video = videoRef.current;
    const autoplay = () => video.play().catch(() => { /* The browser wants a click first. */ });

    if (!useHls) {
      const files = [
        { media: video, id: lecture.videoStream?.driveFileId },
        { media: audioRef.current, id: audioId }
      ].filter(({ id }) => id);
      const cleanups = [];
      let closed = false;
      let retries = 0;
      let position = resumeFrom;
      let shouldPlay = true;

      const load = ({ media, id }) => {
        media.addEventListener('loadedmetadata', () => {
          if (position) media.currentTime = position;
          if (media === video && shouldPlay) autoplay();
        }, { once: true });
        media.src = `${streamUrl(id)}?token=${tokenRef.current}`;
      };

      files.forEach((file) => {
        // The address holds a login token that expires. When it does, get a new one and carry on.
        const onError = async () => {
          retries += 1;
          if (retries > MAX_RECOVERIES) {
            setFailed(true);
            return;
          }
          setWaiting(true);
          await api.get('/auth/me').catch(() => {});
          await new Promise((resolve) => setTimeout(resolve, 400 * retries));
          if (!closed) load(file);
        };
        file.media.addEventListener('error', onError);
        cleanups.push(() => file.media.removeEventListener('error', onError));
        load(file);
      });

      const onTime = () => { if (video.currentTime > 0) position = video.currentTime; };
      const onSeeking = () => { if (video.readyState > 0) position = video.currentTime; };
      const onPlay = () => { shouldPlay = true; };
      const onPause = () => { if (!video.error) shouldPlay = false; };
      const onPlaying = () => { retries = 0; };
      const events = { timeupdate: onTime, seeking: onSeeking, play: onPlay, pause: onPause, playing: onPlaying };
      Object.entries(events).forEach(([name, handler]) => video.addEventListener(name, handler));

      return () => {
        closed = true;
        cleanups.forEach((cleanup) => cleanup());
        Object.entries(events).forEach(([name, handler]) => video.removeEventListener(name, handler));
        files.forEach(({ media }) => {
          media.removeAttribute('src');
          media.load();
        });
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
  }, [lecture, playlistId, useHls, audioId, resumeFrom, attempt]);

  // Keep separate sound in step with the picture
  useEffect(() => {
    if (!audioId) return;
    const video = videoRef.current;
    const audio = audioRef.current;
    const align = (allowed) => {
      if (audio.readyState > 0 && Math.abs(audio.currentTime - video.currentTime) > allowed) audio.currentTime = video.currentTime;
    };
    const start = () => {
      align(0.1);
      audio.play().catch((err) => {
        // Without a click the browser may block sound. Wait for the student instead of playing silently.
        if (err.name === 'NotAllowedError') video.pause();
      });
    };
    const stop = () => audio.pause();
    const onSound = () => { if (video.paused) audio.pause(); else start(); };
    const onTime = () => { if (!audio.seeking && audio.readyState >= 3) align(0.25); };
    const onSeeking = () => align(0);
    const onRate = () => { audio.playbackRate = video.playbackRate; };
    const onVolume = () => { audio.volume = video.volume; audio.muted = video.muted; };
    const events = { play: start, playing: start, pause: stop, waiting: stop, ended: stop, timeupdate: onTime, seeking: onSeeking, ratechange: onRate, volumechange: onVolume };
    Object.entries(events).forEach(([name, handler]) => video.addEventListener(name, handler));
    audio.addEventListener('loadeddata', onSound);
    return () => {
      Object.entries(events).forEach(([name, handler]) => video.removeEventListener(name, handler));
      audio.removeEventListener('loadeddata', onSound);
    };
  }, [audioId]);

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

  const wakeControls = useCallback(() => {
    setControlsVisible(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setControlsVisible(false), 3200);
  }, []);

  // Touch: one tap shows or hides the controls, two quick taps on a side skip 10 seconds.
  const handleTap = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const place = (e.clientX - box.left) / box.width;
    const side = place < 0.35 ? -1 : place > 0.65 ? 1 : 0;
    const now = e.timeStamp;
    const double = side !== 0 && side === lastTap.current.side && now - lastTap.current.time < 320;
    lastTap.current = { time: now, side };
    if (double) {
      seekBy(side * 10);
      setSkipped({ side, id: now });
      setControlsVisible(false);
    } else if (controlsVisible && playing) {
      setControlsVisible(false);
    } else {
      wakeControls();
    }
  };

  useEffect(() => {
    if (!skipped) return;
    const timer = setTimeout(() => setSkipped(null), 600);
    return () => clearTimeout(timer);
  }, [skipped]);

  // Keep the phone's screen on while a lecture plays
  useEffect(() => {
    if (!playing || !navigator.wakeLock) return;
    let lock;
    let stopped = false;
    const request = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        lock = await navigator.wakeLock.request('screen');
        if (stopped) lock.release();
      } catch {
        // Not allowed in battery saver mode. The video still plays.
      }
    };
    request();
    document.addEventListener('visibilitychange', request);
    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', request);
      lock?.release().catch(() => {});
    };
  }, [playing]);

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
        m: toggleMute, f: onToggleFullscreen
      };
      const action = actions[e.key];
      if (!action) return;
      e.preventDefault();
      action();
      wakeControls();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      clearTimeout(hideTimer.current);
    };
  }, [togglePlay, seekBy, toggleMute, onToggleFullscreen, wakeControls]);

  const readBuffer = (video) => {
    const { buffered: ranges, currentTime } = video;
    for (let i = 0; i < ranges.length; i += 1) {
      if (ranges.start(i) <= currentTime + 0.5 && ranges.end(i) >= currentTime) return ranges.end(i);
    }
    return 0;
  };

  const share = (value) => `${duration ? Math.min(100, (value / duration) * 100) : 0}%`;
  const showControls = !locked && (controlsVisible || !playing);
  const silence = muted || volume === 0;

  return (
    <div
      onPointerMove={touch ? undefined : wakeControls}
      onFocus={wakeControls}
      className={`relative w-full touch-manipulation overflow-hidden bg-black text-white select-none ${fullscreen ? 'h-full' : 'aspect-video sm:rounded-xl'} ${showControls || touch ? '' : 'cursor-none'}`}
    >
      <video
        ref={videoRef}
        className="size-full object-contain"
        poster={poster || undefined}
        playsInline
        onClick={touch ? handleTap : togglePlay}
        onDoubleClick={touch ? undefined : onToggleFullscreen}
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
      />
      <audio ref={audioRef} preload="auto" className="hidden" />

      {waiting && !failed && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center" role="status">
          <span className="size-12 animate-spin rounded-full border-3 border-white/30 border-t-white" />
          <span className="sr-only">Loading video</span>
        </div>
      )}

      {skipped && (
        <p key={skipped.id} role="status" className={`pointer-events-none absolute top-1/2 -translate-y-1/2 rounded-full bg-black/70 px-5 py-3 text-lg font-bold ${skipped.side < 0 ? 'left-[12%]' : 'right-[12%]'}`}>
          {skipped.side < 0 ? '-10s' : '+10s'}
        </p>
      )}

      {/* Phone controls */}
      {touch && !failed && !children && (
        <div className={`pointer-events-none absolute inset-0 bg-black/45 transition-opacity duration-200 ${showControls ? 'opacity-100' : 'invisible opacity-0'}`}>
          <div className="absolute top-1/2 left-1/2 flex -translate-1/2 items-center gap-8 *:pointer-events-auto">
            <button type="button" onClick={() => { seekBy(-10); wakeControls(); }} aria-label="Back 10 seconds" className="flex size-14 items-center justify-center rounded-full bg-black/45"><RotateCcw size={26} /></button>
            <button type="button" onClick={() => { togglePlay(); wakeControls(); }} aria-label={playing ? 'Pause' : 'Play'} className={`flex size-18 items-center justify-center rounded-full bg-[#5fe0d2] text-[#05211e] ${waiting ? 'opacity-0' : ''}`}>
              {playing ? <Pause size={32} fill="currentColor" /> : <Play size={32} fill="currentColor" className="ml-1" />}
            </button>
            <button type="button" onClick={() => { seekBy(10); wakeControls(); }} aria-label="Forward 10 seconds" className="flex size-14 items-center justify-center rounded-full bg-black/45"><RotateCw size={26} /></button>
          </div>
          <div className="absolute inset-x-0 top-0 flex items-center gap-3 p-2 pl-4">
            <p className="min-w-0 flex-1 truncate font-semibold">{fullscreen && lecture.title}</p>
            <button type="button" onClick={() => setLocked(true)} aria-label="Lock the screen controls" className="pointer-events-auto flex h-11 items-center gap-2 rounded-full bg-black/45 px-4 text-sm font-semibold"><LockOpen size={18} /> Lock</button>
          </div>
        </div>
      )}

      {!touch && !playing && !waiting && !failed && !children && (
        <button type="button" onClick={togglePlay} aria-label="Play" className="absolute top-1/2 left-1/2 flex size-18 -translate-1/2 items-center justify-center rounded-full bg-[#5fe0d2] text-[#05211e] transition-transform hover:scale-105">
          <Play size={30} fill="currentColor" className="ml-1" />
        </button>
      )}

      <div onPointerDown={wakeControls} className={`pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-black/85 to-transparent px-3 pb-2 transition-opacity duration-200 sm:px-4 ${touch ? 'pt-6' : 'pt-14'} ${showControls ? 'opacity-100 *:pointer-events-auto' : touch || locked ? 'invisible opacity-0' : 'opacity-0'}`}>
        <input
          type="range" min="0" max={duration || 0} step="0.1" value={Math.min(time, duration || 0)}
          onChange={(e) => { const next = Number(e.target.value); videoRef.current.currentTime = next; setTime(next); wakeControls(); }}
          aria-label="Seek" aria-valuetext={`${formatClock(time)} of ${formatClock(duration)}`}
          className="slider block" style={{ '--value': share(time), '--buffered': share(buffered) }}
        />
        <div className="mt-1 flex items-center gap-0.5 sm:gap-1">
          {!touch && (<>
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
          </>)}
          <span className="ml-1 min-w-0 truncate text-sm sm:ml-2 font-medium whitespace-nowrap tabular-nums">{formatClock(time)} / {formatClock(duration)}</span>

          <select
            value={speed}
            onChange={(e) => { const next = Number(e.target.value); videoRef.current.playbackRate = next; setSpeed(next); }}
            aria-label="Playback speed"
            className="ml-auto h-10 rounded-lg bg-transparent px-1.5 text-sm font-semibold hover:bg-white/15 focus-visible:outline-white"
          >
            {SPEEDS.map((value) => <option key={value} value={value} className="bg-[#131b1f] text-white">{value}x</option>)}
          </select>
          {!touch && document.pictureInPictureEnabled && (
            <Control label="Picture in picture" className="max-sm:hidden" onClick={() => (document.pictureInPictureElement ? document.exitPictureInPicture() : videoRef.current.requestPictureInPicture().catch(() => {}))}>
              <PictureInPicture2 size={19} />
            </Control>
          )}
          <Control label={fullscreen ? 'Exit full screen (f)' : 'Full screen (f)'} onClick={onToggleFullscreen} className={touch ? 'bg-white/15' : ''}>{fullscreen ? <Minimize size={20} /> : <Maximize size={20} />}</Control>
        </div>
      </div>

      {locked && !failed && !children && (
        <div onClick={wakeControls} className="absolute inset-0 z-10 flex items-end justify-center pb-6">
          {controlsVisible && (
            <button type="button" onClick={(e) => { e.stopPropagation(); setLocked(false); wakeControls(); }} className="flex h-12 items-center gap-2 rounded-full bg-black/75 px-6 font-semibold"><Lock size={18} /> Tap to unlock</button>
          )}
        </div>
      )}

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
