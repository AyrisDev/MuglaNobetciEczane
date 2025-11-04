// populateAllPharmacies.js

require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const axios = require('axios');
const cheerio = require('cheerio');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_KEY;

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const TARGET_URL = 'https://www.eczaneler.gen.tr/eczaneler/mugla-mentese';

/**
 * Siteden tüm eczaneleri çeker ve bir dizi olarak döndürür
 */
async function scrapeAllPharmacies() {
  console.log(`Veri çekiliyor: ${TARGET_URL}`);
  
  try {
    // GÜNCELLEME:
    // Sunucuya kendimizi bir tarayıcı gibi göstermek için headers ekliyoruz.
    const headers = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/108.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
      'Accept-Language': 'tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7'
    };
    
    // Axios isteğini headers objesi ile birlikte yap
    const { data } = await axios.get(TARGET_URL, { headers: headers });
    
    const $ = cheerio.load(data);
    const pharmaciesList = [];
    const tableRows = $('#ana_liste tbody tr');

    console.log(`${tableRows.length} adet eczane satırı bulundu.`);

    tableRows.each((index, element) => {
      const cells = $(element).find('td');
      
      if (cells.length >= 3) {
        const name = $(cells[0]).find('a').text().trim();
        const address = $(cells[1]).text().trim();
        const phone = $(cells[2]).text().trim();

        if (name && address && phone) {
          pharmaciesList.push({
            name: name,
            address: address,
            phone: phone
          });
        }
      }
    });

    return pharmaciesList;

  } catch (error) {
    // Hata 403 ise veya başka bir axios hatasıysa daha detaylı bilgi ver
    if (error.response) {
      console.error(`Scraping sırasında hata oluştu: Sunucu ${error.response.status} koduyla yanıt verdi.`);
    } else if (error.request) {
        console.error('Scraping sırasında hata oluştu: İstek yapıldı ancak yanıt alınamadı.');
    } else {
        console.error('Scraping sırasında hata oluştu:', error.message);
    }
    return [];
  }
}

/**
 * Ana çalıştırma fonksiyonu
 */
async function main() {
  console.log('Toplu eczane ekleme scripti başladı...');
  
  const pharmaciesToInsert = await scrapeAllPharmacies();
  
  if (pharmaciesToInsert.length === 0) {
    console.log('Siteden hiçbir eczane verisi çekilemedi. Script durduruluyor.');
    return;
  }

  console.log(`Toplam ${pharmaciesToInsert.length} eczane bulundu ve Supabase'e ekleniyor...`);

  try {
    const { data, error } = await supabase
      .table('pharmacies')
      .insert(pharmaciesToInsert)
      .select();

    if (error) {
      console.error('Supabase ekleme hatası:', error.message);
      if (error.code === '23505') {
         console.error('Hata Detayı: Eczanelerden bazıları veritabanında zaten mevcut olabilir.');
      }
    } else {
      console.log(`Başarılı: ${data.length} adet eczane 'pharmacies' tablosuna eklendi.`);
    }

  } catch (err) {
    console.error('Veritabanı bağlantı hatası:', err.message);
  }
}

// Script'i çalıştır
main();