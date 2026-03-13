import { createClient } from '@supabase/supabase-js';
import { createClient as createRedisClient } from 'redis';

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);
const redis = createRedisClient({ url: process.env.REDIS_URL });

redis.on('error', err => console.error('Redis Error:', err));

export default async function handler(req, res) {
  // Menangkap judul yang dikirim dari klik di frontend (index.html)
  const { judul } = req.query;

  if (!judul) {
    return res.status(400).json({ error: 'Parameter judul tidak ditemukan' });
  }

  try {
    if (!redis.isOpen) await redis.connect();

    // Kunci cache dibuat dinamis berdasarkan judul yang dicari
    const cacheKey = `detail_${judul}`;
    const cachedData = await redis.get(cacheKey);

    if (cachedData) {
      return res.status(200).json({ source: 'Redis Cache', data: JSON.parse(cachedData) });
    }

    // Ambil detail pencipta, tahun, dan harga dari Supabase berdasarkan judul
    const { data, error } = await supabase
      .from('koleksi')
      .select('pencipta, tahun, harga')
      .eq('judul', judul)
      .single(); // Pakai single() karena kita cuma butuh 1 baris data yang cocok

    if (error) throw error;

    // Simpan di cache Redis (misal disetel tahan 120 detik)
    await redis.setEx(cacheKey, 120, JSON.stringify(data));

    return res.status(200).json({ source: 'Supabase Database', data });

  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}