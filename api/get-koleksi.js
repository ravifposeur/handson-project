import { createClient } from '@supabase/supabase-js';
import { createClient as createRedisClient } from 'redis';

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);
const redis = createRedisClient({url: process.env.REDIS_URL});

redis.on('error', err => console.error('Error Redis e pak:', err));

export default async function handler(req, res) {
    try {
        if(!redis.isOpen) await redis.connect();
        const cacheKey = 'katalog_utama';
        
        const cachedData = await redis.get(cacheKey);
    if (cachedData) {
      // Jika ada di cache, langsung kirim ke frontend
      return res.status(200).json({ source: 'Redis Cache', data: JSON.parse(cachedData) });
    }

    // Langkah 2: Jika Redis kosong, ambil dari Supabase
    // Kita hanya mengambil 'judul' dan 'path' untuk efisiensi
    const { data, error } = await supabase
      .from('koleksi')
      .select('judul, path');

    if (error) throw error;

    await redis.setEx(cacheKey, 60, JSON.stringify(data));

    return res.status(200).json({ source: 'Supabase Database', data });

    } catch (error) {
    return res.status(500).json({ error: error.message });
    }
}