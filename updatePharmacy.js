// updatePharmacy.js

require('dotenv').config(); // .env dosyasını okumak için
const { createClient } = require('@supabase/supabase-js');
const axios = require('axios');

// 1. Gizli bilgileri process.env'den (Ortam Değişkenleri) al
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_KEY;
const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY;

// 2. Supabase istemcisini başlat
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

/**
 * RapidAPI'den nöbetçi eczaneleri çeker.
 */
async function getOnDutyPharmacies() {
  const options = {
    method: 'GET',
    url: 'https://nobetci-eczane-api-turkiye.p.rapidapi.com/pharmacies-on-duty',
    params: { city: 'mugla', district: 'mentese' },
    headers: {
      'x-rapidapi-key': RAPIDAPI_KEY,
      'x-rapidapi-host': 'nobetci-eczane-api-turkiye.p.rapidapi.com',
    },
  };

  try {
    const response = await axios.request(options);
    
    // GÜNCELLEME 1:
    // API'den gelen { status: 'success', data: [...] } yapısına göre
    // 'response.data.success' yerine 'response.data.status === 'success'
    // 'response.data.result' yerine 'response.data.data' olarak değiştirildi
    if (response.data && response.data.status === 'success' && response.data.data) {
      return response.data.data; // Eczane listesini 'data' anahtarından al
    } else {
      console.error('API beklenen formatı döndürmedi:', response.data);
      return [];
    }
  } catch (error) {
    console.error('RapidAPI isteği başarısız:', error.message);
    return [];
  }
}

/**
 * Bulunan eczaneyi Supabase DB'ye kaydeder.
 * (DB'de oluşturduğumuz 'set_on_duty_pharmacy' SQL fonksiyonunu kullanır)
 */
async function saveToSupabase(pharmacyName) {
  const today = new Date().toISOString().split('T')[0]; // 'YYYY-MM-DD'

  try {
    const { data, error } = await supabase.rpc('set_on_duty_pharmacy', {
      pharmacy_name_param: pharmacyName,
      duty_date_param: today,
    });

    if (error) {
      console.error(`Supabase Hatası (${pharmacyName}):`, error.message);
    } else {
      console.log(`Başarıyla eklendi: ${pharmacyName}`);
    }
  } catch (err) {
    console.error('RPC çağrısında beklenmedik hata:', err.message);
  }
}

/**
 * Ana çalıştırma fonksiyonu
 */
async function main() {
  console.log(`Görev başladı: ${new Date().toISOString()}`);
  
  const pharmacies = await getOnDutyPharmacies();

  if (pharmacies.length === 0) {
    console.log('Nöbetçi eczane bulunamadı veya API hatası.');
    return;
  }

  console.log(`${pharmacies.length} adet nöbetçi eczane bulundu.`);

  // API'den gelen her eczaneyi DB'ye kaydetmek için döngü
  for (const pharmacy of pharmacies) {
    
    // GÜNCELLEME 2:
    // API'den 'name' değil, 'pharmacyName' geldiği için düzeltildi
    await saveToSupabase(pharmacy.pharmacyName);
  }

  console.log('Görev tamamlandı.');
}

// Script'i çalıştır
main();