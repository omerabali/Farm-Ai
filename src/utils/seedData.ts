import { supabase } from '@/integrations/supabase/client';
import { format, subMonths, subDays, addDays, addMonths, subYears } from 'date-fns';
import { tr } from 'date-fns/locale';

// Helper to get random number in range
const random = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const randomFloat = (min: number, max: number) => (Math.random() * (max - min) + min).toFixed(1);
const randomItem = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

export async function seedSampleData(userId: string) {
  // Check if data already exists
  const { data: existingAnimals } = await supabase
    .from('animals')
    .select('id')
    .limit(1);

  if (existingAnimals && existingAnimals.length > 0) {
    console.log('Sample data already exists');
    return false;
  }

  const now = new Date();

  console.log('Starting seed process...');

  // 1. ANIMALS
  const animalTypes = [
    { type: 'inek', breeds: ['Holstein', 'Simental', 'Montofon', 'Jersey'], prefix: 'TR', count: 12 },
    { type: 'koyun', breeds: ['Merinos', 'Akkaraman', 'Kıvırcık'], prefix: 'KY', count: 8 },
    { type: 'keçi', breeds: ['Saanen', 'Kıl Keçisi', 'Halep'], prefix: 'KC', count: 5 },
    { type: 'manda', breeds: ['Anadolu Mandası'], prefix: 'MD', count: 3 },
    { type: 'at', breeds: ['Arap Atı', 'İngiliz Atı'], prefix: 'AT', count: 2 },
  ];

  const animalsToInsert = [];
  let animalCounter = 1;

  for (const group of animalTypes) {
    for (let i = 0; i < group.count; i++) {
      const isFemale = Math.random() > 0.2; // 80% female
      const ageMonths = random(2, 72); // 2 months to 6 years

      // Determine category note based on age and type (simplified logic for notes)
      let notes = '';
      if (group.type === 'inek') {
        if (ageMonths < 6) notes = 'Buzağı, sağlıklı gelişim.';
        else if (ageMonths < 15) notes = isFemale ? 'Düve adayı.' : 'Besi danası.';
        else if (ageMonths < 24) notes = isFemale ? 'Gebe düve.' : 'Besi sonu.';
        else notes = isFemale ? 'Sağmal inek, yüksek verim.' : 'Damızlık boğa.';
      } else {
        notes = `${group.type} - Sağlık durumu iyi.`;
      }

      animalsToInsert.push({
        user_id: userId,
        ear_tag: `${group.prefix}-${2024}-${String(animalCounter++).padStart(3, '0')}`,
        type: group.type,
        breed: randomItem(group.breeds),
        birth_date: format(subMonths(now, ageMonths), 'yyyy-MM-dd'),
        gender: isFemale ? 'dişi' : 'erkek',
        notes: notes,
        status: 'aktif',
        image_url: null
      });
    }
  }

  const { data: animals, error: animalsError } = await supabase
    .from('animals')
    .insert(animalsToInsert)
    .select();

  if (animalsError) {
    console.error('Error inserting animals:', animalsError);
    return false;
  }

  console.log(`${animals.length} animals inserted.`);

  // 2. VACCINATIONS & HEALTH RECORDS & MILK RECORDS & EXPENSES
  const vaccinationsToInsert = [];
  const healthRecordsToInsert = [];
  const milkRecordsToInsert = [];
  const transactionsToInsert = [];

  const vaccineList = [
    { name: 'Şap Aşısı', interval: 180 },
    { name: 'Brucella', interval: 365 },
    { name: 'LSD (Çiçek)', interval: 365 },
    { name: 'Karma Aşı', interval: 365 },
    { name: 'Enterotoksemi', interval: 180 },
  ];

  const healthActions = [
    { type: 'muayene', notes: ['Rutin kontrol', 'Genel sağlık taraması', 'Gebelik kontrolü'] },
    { type: 'tedavi', notes: ['Mastitis tedavisi', 'Ayak bakımı', 'Vitamin takviyesi', 'Parazit tedavisi'] },
  ];

  for (const animal of animals) {
    // A. VACCINATIONS (Past and Future)
    // Generate ~5-10 past vaccinations per animal
    const numVacs = random(5, 10);
    for (let i = 0; i < numVacs; i++) {
      const vaccine = randomItem(vaccineList);
      const dateOffset = random(30, 700); // Past 2 years
      const vacDate = subDays(now, dateOffset);

      vaccinationsToInsert.push({
        user_id: userId,
        animal_id: animal.id,
        name: vaccine.name,
        date: format(vacDate, 'yyyy-MM-dd'),
        next_date: format(addDays(vacDate, vaccine.interval), 'yyyy-MM-dd'),
        completed: true,
        notes: 'Düzenli aşılama yapıldı.'
      });
    }
    // Add one future vaccination
    const futureVaccine = randomItem(vaccineList);
    vaccinationsToInsert.push({
      user_id: userId,
      animal_id: animal.id,
      name: futureVaccine.name,
      date: null,
      next_date: format(addDays(now, random(5, 60)), 'yyyy-MM-dd'), // Coming up soon
      completed: false,
      notes: 'Planlanan aşı.'
    });

    // B. HEALTH RECORDS
    const numHealth = random(2, 6);
    for (let i = 0; i < numHealth; i++) {
      const action = randomItem(healthActions);
      const dateOffset = random(10, 365);
      healthRecordsToInsert.push({
        user_id: userId,
        animal_id: animal.id,
        record_date: format(subDays(now, dateOffset), 'yyyy-MM-dd'),
        record_type: action.type,
        description: randomItem(action.notes),
        performed_by: 'Vet. Ahmet Bey',
        cost: action.type === 'tedavi' ? random(500, 2000) : random(200, 500),
        notes: 'İyileşme süreci normal.'
      });

      // Add corresponding expense transaction
      transactionsToInsert.push({
        user_id: userId,
        type: 'gider',
        category: 'veteriner',
        amount: action.type === 'tedavi' ? random(500, 2000) : random(200, 500),
        description: `${animal.ear_tag} - ${randomItem(action.notes)}`,
        date: format(subDays(now, dateOffset), 'yyyy-MM-dd')
      });
    }

    // C. MILK RECORDS (Only for female cows/goats/sheep/buffalo > 2 years old)
    const birthDate = new Date(animal.birth_date);
    const ageInMonths = (now.getTime() - birthDate.getTime()) / (1000 * 60 * 60 * 24 * 30);

    if (animal.gender === 'dişi' && ageInMonths > 24) {
      let dailyYield = 0;
      if (animal.type === 'inek') dailyYield = random(15, 30);
      else if (animal.type === 'keçi') dailyYield = random(2, 5);
      else if (animal.type === 'koyun') dailyYield = random(1, 3);
      else if (animal.type === 'manda') dailyYield = random(5, 8);

      if (dailyYield > 0) {
        // Generate last 60 days of milk records
        for (let d = 0; d < 60; d++) {
          const date = subDays(now, d);
          // Fluctuate yield slightly
          const amount = parseFloat((dailyYield + random(-2, 2)).toFixed(1));
          if (amount > 0) {
            milkRecordsToInsert.push({
              user_id: userId,
              animal_id: animal.id,
              date: format(date, 'yyyy-MM-dd'),
              amount: amount,
              notes: d === 0 ? 'Bugünkü sağım' : null
            });
          }
        }
      }
    }
  }

  // D. GENERAL INCOME/EXPENSES (Feed, Sales, Labor)
  // Monthly expenses for last 6 months
  for (let m = 0; m < 6; m++) {
    const date = subMonths(now, m);
    const monthStr = format(date, 'yyyy-MM-dd');

    // Feed
    transactionsToInsert.push({
      user_id: userId,
      type: 'gider',
      category: 'yem',
      amount: random(10000, 25000),
      description: `${format(date, 'MMMM', { locale: tr })} ayı Yem Alımı`,
      date: monthStr
    });

    // Labor
    transactionsToInsert.push({
      user_id: userId,
      type: 'gider',
      category: 'iscilik',
      amount: 15000,
      description: `${format(date, 'MMMM', { locale: tr })} Personel Maaşları`,
      date: monthStr
    });

    // Milk Sales (Monthly bulk sales)
    transactionsToInsert.push({
      user_id: userId,
      type: 'gelir',
      category: 'sut',
      amount: random(30000, 50000),
      description: `${format(date, 'MMMM', { locale: tr })} Süt Satış Geliri`,
      date: monthStr
    });
  }

  // Batch inserts
  console.log(`Inserting ${vaccinationsToInsert.length} vaccinations...`);
  const { error: vacError } = await supabase.from('vaccinations').insert(vaccinationsToInsert);
  if (vacError) console.error('Vaccination insert error:', vacError);

  console.log(`Inserting ${healthRecordsToInsert.length} health records...`);
  // Note: 'health_records' might be the table name, verify if it is plural
  const { error: healthError } = await supabase.from('health_records').insert(healthRecordsToInsert);
  if (healthError) console.error('Health record insert error:', healthError);

  console.log(`Inserting ${milkRecordsToInsert.length} milk records...`);
  // Create chunks for milk records as there are many
  const chunkSize = 100;
  for (let i = 0; i < milkRecordsToInsert.length; i += chunkSize) {
    const chunk = milkRecordsToInsert.slice(i, i + chunkSize);
    const { error: milkError } = await supabase.from('milk_records').insert(chunk);
    if (milkError) console.error('Milk record insert error:', milkError);
  }

  console.log(`Inserting ${transactionsToInsert.length} transactions...`);
  const { error: transError } = await supabase.from('transactions').insert(transactionsToInsert);
  if (transError) console.error('Transaction insert error:', transError);

  console.log('Seed completed successfully!');
  return true;
}
