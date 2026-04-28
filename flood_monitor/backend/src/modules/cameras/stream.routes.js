import { Router }        from 'express';
import path              from 'path';
import fs                from 'fs';
import { authenticate }  from '../../middleware/auth.js';
import { asyncHandler }  from '../../utils/asyncHandler.js';
import { getStreamStatus, startHLS, stopHLS } from '../../services/stream/hls.service.js';
import { fileURLToPath } from 'url';

const __dirname  = path.dirname(fileURLToPath(import.meta.url));
const HLS_DIR    = path.resolve(process.env.HLS_OUTPUT_DIR || './hls');

const router = Router();

router.get('/status',
  authenticate,
  asyncHandler(async (_req, res) => {
    res.json({ success: true, data: getStreamStatus() });
  })
);

router.post('/start',
  authenticate,
  asyncHandler(async (_req, res) => {
    startHLS();
    res.json({ success: true, message: 'Stream started' });
  })
);

router.post('/stop',
  authenticate,
  asyncHandler(async (_req, res) => {
    stopHLS();
    res.json({ success: true, message: 'Stream stopped' });
  })
);

router.get('/index.m3u8', (req, res) => {
  const file = path.join(HLS_DIR, 'stream.m3u8');
  if (!fs.existsSync(file)) {
    return res.status(404).json({ success: false, message: 'Stream not ready' });
  }
  res.setHeader('Content-Type',                'application/vnd.apple.mpegurl');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control',               'no-cache');
  res.sendFile(file);
});

router.get('/:segment', (req, res) => {
  if (!req.params.segment.endsWith('.ts')) {
    return res.status(400).end();
  }
  const file = path.join(HLS_DIR, req.params.segment);
  if (!fs.existsSync(file)) {
    return res.status(404).end();
  }
  res.setHeader('Content-Type',                'video/MP2T');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control',               'no-cache');
  res.sendFile(file);
});

export default router;