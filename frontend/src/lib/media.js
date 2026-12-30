import { API_URL } from '../api/axiosInstance';

export const streamUrl = (fileId) => `${API_URL}/api/stream/${encodeURIComponent(fileId)}`;

// Images saved by the backend need the API address and a token. Others are used as they are.
export const imageUrl = (url, token) => {
  if (!url) return '';
  if (!url.startsWith('/api/')) return url;
  return `${API_URL}${url}${token ? `?token=${token}` : ''}`;
};

/**
 * HLS playlists list segments by file name ("segment_004.ts"), but the backend serves
 * files by ID. This returns a function that turns a segment name into its file ID.
 * IDs are stored in alphabetical file-name order, so that order is rebuilt here.
 */
export const createSegmentResolver = (segmentIds = []) => {
  const names = segmentIds.map((_, i) => `segment_${String(i).padStart(3, '0')}.ts`).sort();
  const idByName = new Map(names.map((name, i) => [name, segmentIds[i]]));
  return (url) => {
    const match = /(segment_\d+\.ts)(?:\?.*)?$/.exec(url);
    return match ? idByName.get(match[1]) : undefined;
  };
};
