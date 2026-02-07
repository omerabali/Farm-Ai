import { useState, useEffect } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { useAnimals } from '@/hooks/useAnimals';
import { supabase } from '@/integrations/supabase/client';
import { Plus, Milk, Loader2, Calendar as CalendarIcon, DollarSign, TrendingUp, Filter } from 'lucide-react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, getDay, subDays } from 'date-fns';
import { tr } from 'date-fns/locale';
import { sendEmail } from '@/utils/email';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, CartesianGrid } from 'recharts';

interface MilkRecord {
    id: string;
    animal_id: string;
    date: string;
    amount: number;
    notes: string | null;
    animal?: {
        ear_tag: string;
    };
    // Extra fields we might use from notes/augmented logic
    morning_amount?: number;
    evening_amount?: number;
    quality?: string;
}

export default function MilkProduction() {
    const { animals } = useAnimals();
    const { toast } = useToast();
    const [records, setRecords] = useState<MilkRecord[]>([]);
    const [loading, setLoading] = useState(true);

    // Form states
    const [dialogOpen, setDialogOpen] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [selectedAnimalId, setSelectedAnimalId] = useState('');
    const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
    const [morningAmount, setMorningAmount] = useState('');
    const [eveningAmount, setEveningAmount] = useState('');
    const [quality, setQuality] = useState('iyi');
    const [notes, setNotes] = useState('');

    // Sales states
    const [saleDialogOpen, setSaleDialogOpen] = useState(false);
    const [saleSubmitting, setSaleSubmitting] = useState(false);
    const [saleAmount, setSaleAmount] = useState('');
    const [saleDate, setSaleDate] = useState(format(new Date(), 'yyyy-MM-dd'));
    const [salePrice, setSalePrice] = useState('30'); // Default from screenshot
    const [saleDescription, setSaleDescription] = useState('');
    const [monthlyIncome, setMonthlyIncome] = useState(0);

    // Filter
    const [selectedFilterAnimal, setSelectedFilterAnimal] = useState('all');

    useEffect(() => {
        fetchRecords();
        fetchMonthlyIncome();
    }, []);

    const fetchMonthlyIncome = async () => {
        const start = format(startOfMonth(new Date()), 'yyyy-MM-dd');
        const end = format(endOfMonth(new Date()), 'yyyy-MM-dd');

        const { data, error } = await supabase
            .from('transactions')
            .select('amount')
            .eq('type', 'gelir')
            .eq('category', 'sut')
            .gte('date', start)
            .lte('date', end);

        if (!error && data) {
            const total = data.reduce((sum, t) => sum + Number(t.amount), 0);
            setMonthlyIncome(total);
        }
    };

    const fetchRecords = async () => {
        try {
            setLoading(true);
            const { data, error } = await supabase
                .from('milk_records')
                .select(`
                  *,
                  animal:animals(ear_tag)
                `)
                .order('date', { ascending: false });

            if (error) throw error;

            // Parse notes for extra data if available, otherwise assume total amount
            const parsedData = data?.map((record: any) => {
                let morning = 0;
                let evening = 0;
                let qual = 'iyi';

                // Try to parse JSON from notes if we stored structured data there
                // Or just rely on flat logic for now. 
                // Since we are changing the implementation, we will start storing structure in notes.
                // For existing records, we assume amount is total.
                try {
                    const noteData = JSON.parse(record.notes || '{}');
                    if (noteData.morning) morning = parseFloat(noteData.morning);
                    if (noteData.evening) evening = parseFloat(noteData.evening);
                    if (noteData.quality) qual = noteData.quality;
                } catch (e) {
                    // Not JSON, plain text note
                }

                // If we didn't find specific amounts in notes but have total amount
                if (morning === 0 && evening === 0 && record.amount > 0) {
                    // Just keep them 0 or split? Let's just keep 0 and show total
                }

                return {
                    ...record,
                    morning_amount: morning,
                    evening_amount: evening,
                    quality: qual,
                    notes: record.notes // Keep raw notes too
                };
            });

            setRecords(parsedData || []);
        } catch (error) {
            console.error('Error:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);

        const mAmount = parseFloat(morningAmount || '0');
        const eAmount = parseFloat(eveningAmount || '0');
        const totalAmount = mAmount + eAmount;

        // Store details in notes field as a JSON string to preserve separate values without schema change
        const noteData = {
            morning: mAmount,
            evening: eAmount,
            quality: quality,
            user_note: notes
        };

        try {
            const { error } = await supabase
                .from('milk_records')
                .insert({
                    animal_id: selectedAnimalId,
                    date: date,
                    amount: totalAmount,
                    notes: JSON.stringify(noteData),
                    user_id: (await supabase.auth.getUser()).data.user?.id
                });

            if (error) throw error;

            toast({ title: 'Başarılı', description: 'Süt kaydı eklendi' });
            setDialogOpen(false);
            resetForm();
            fetchRecords();
        } catch (error) {
            console.error(error);
            toast({ title: 'Hata', description: 'Kayıt eklenemedi', variant: 'destructive' });
        } finally {
            setSubmitting(false);
        }
    };

    const handleSaleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaleSubmitting(true);

        const total = parseFloat(saleAmount) * parseFloat(salePrice);

        try {
            const { error } = await supabase
                .from('transactions')
                .insert({
                    type: 'gelir',
                    category: 'sut',
                    amount: total,
                    description: saleDescription || 'Süt Satışı',
                    date: saleDate,
                    user_id: (await supabase.auth.getUser()).data.user?.id
                });

            if (error) throw error;

            // Send email notification
            try {
                const userEmail = (await supabase.auth.getUser()).data.user?.email;
                if (userEmail) {
                    await sendEmail({
                        to: [userEmail],
                        subject: 'Süt Satışı Gerçekleşti 🥛',
                        html: `
                          <h1>Süt Satışı Kaydedildi</h1>
                          <p><strong>Miktar:</strong> ${saleAmount} Litre</p>
                          <p><strong>Birim Fiyat:</strong> ₺${salePrice}</p>
                          <p><strong>Toplam Tutar:</strong> ₺${total.toLocaleString('tr-TR')}</p>
                          <p><strong>Tarih:</strong> ${format(new Date(saleDate), 'dd MMMM yyyy', { locale: tr })}</p>
                          <br/>
                          <p>Çiftlik Takip Sistemi</p>
                        `
                    });
                    toast({
                        title: "Bilgi",
                        description: "İşlem faturası mail olarak gönderildi.",
                    });
                }
            } catch (mailError) {
                console.error("Mail gönderme hatası:", mailError);
            }

            toast({ title: 'Başarılı', description: 'Süt satışı kaydedildi' });
            setSaleDialogOpen(false);
            setSaleAmount('');
            setSaleDescription('');
            fetchMonthlyIncome();
        } catch (error) {
            console.error(error);
            toast({ title: 'Hata', description: 'Satış kaydedilemedi', variant: 'destructive' });
        } finally {
            setSaleSubmitting(false);
        }
    };

    const resetForm = () => {
        setSelectedAnimalId('');
        setMorningAmount('');
        setEveningAmount('');
        setNotes('');
        setQuality('iyi');
    };

    // Computations
    const today = format(new Date(), 'yyyy-MM-dd');
    const startOfCurrentMonth = startOfMonth(new Date());
    const monthlyRecords = records.filter(r => new Date(r.date) >= startOfCurrentMonth);

    // Stats
    const todayProduction = records
        .filter(r => r.date === today)
        .reduce((sum, r) => sum + r.amount, 0);

    const monthlyTotal = monthlyRecords
        .reduce((sum, r) => sum + r.amount, 0);

    // Calculate daily average (only for days that have records or just days passed in month?)
    // Accurate average: Total / Days passed in month so far on days with records? 
    // Let's use simple logic: Monthly Total / Current Day of Month
    const daysPassed = new Date().getDate();
    const dailyAverage = daysPassed > 0 ? (monthlyTotal / daysPassed) : 0;

    // Potential Income
    const potentialIncome = monthlyTotal * parseFloat(salePrice || '30');

    // Filter Logic
    const filteredRecords = selectedFilterAnimal === 'all'
        ? records
        : records.filter(r => r.animal_id === selectedFilterAnimal);

    // Chart Data Preparation
    // 1. Last 30 Days Line Chart
    const last30Days = eachDayOfInterval({
        start: subDays(new Date(), 29),
        end: new Date()
    });

    const lineChartData = last30Days.map(d => {
        const dStr = format(d, 'yyyy-MM-dd');
        const dayAmount = filteredRecords
            .filter(r => r.date === dStr)
            .reduce((sum, r) => sum + r.amount, 0);
        return {
            date: format(d, 'd MMM', { locale: tr }),
            amount: dayAmount
        };
    });

    // 2. This Month Daily Bar Chart
    // Get days of current month
    const thisMonthDays = eachDayOfInterval({
        start: startOfMonth(new Date()),
        end: endOfMonth(new Date()) // or just up to today? Screenshot shows full month axis usually
    });

    const barChartData = thisMonthDays.map(d => {
        const dStr = format(d, 'yyyy-MM-dd');
        // Only show up to today to avoid empty future bars looking like "0 production" (though they are)
        if (d > new Date()) return null;

        const dayAmount = filteredRecords
            .filter(r => r.date === dStr)
            .reduce((sum, r) => sum + r.amount, 0);
        return {
            day: format(d, 'd'),
            amount: dayAmount
        };
    }).filter(Boolean);


    const milkingAnimals = animals.filter(a => a.gender === 'dişi' || a.type === 'inek' || a.type === 'koyun' || a.type === 'keçi' || a.type === 'manda');

    return (
        <MainLayout>
            <div className="space-y-6">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
                            <Milk className="w-8 h-8" />
                            Süt Üretimi
                        </h1>
                        <p className="text-muted-foreground">Günlük süt miktarlarını takip edin</p>
                    </div>
                    <div className="flex gap-2">
                        <Dialog open={saleDialogOpen} onOpenChange={setSaleDialogOpen}>
                            <DialogTrigger asChild>
                                <Button variant="outline" className="gap-2">
                                    <DollarSign className="w-4 h-4" /> Süt Satışı
                                </Button>
                            </DialogTrigger>
                            <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>Süt Satışı Kaydı</DialogTitle>
                                </DialogHeader>
                                <form onSubmit={handleSaleSubmit} className="space-y-4 pt-4">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="bg-muted/50 p-3 rounded-lg">
                                            <p className="text-sm text-muted-foreground">Bu Ay Üretim</p>
                                            <p className="text-xl font-bold">{monthlyTotal.toFixed(1)} L</p>
                                        </div>
                                        <div className="bg-muted/50 p-3 rounded-lg">
                                            <p className="text-sm text-muted-foreground">Potansiyel Gelir</p>
                                            <p className="text-xl font-bold text-green-600">₺{potentialIncome.toLocaleString('tr-TR')}</p>
                                        </div>
                                    </div>

                                    <div className="bg-muted/30 p-4 rounded-lg space-y-4">
                                        <div className="flex items-center justify-between">
                                            <Label>Litre Fiyatı</Label>
                                            <div className="flex items-center gap-2">
                                                <span className="text-xl font-bold text-green-600">₺{salePrice}</span>
                                                <Button type="button" variant="ghost" size="icon" className="h-6 w-6" onClick={() => {
                                                    const price = prompt('Yeni litre fiyatı girin:', salePrice);
                                                    if (price) setSalePrice(price);
                                                }}>
                                                    <Filter className="w-3 h-3" />
                                                </Button>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <Label>Satılan Miktar (Litre) *</Label>
                                        <Input
                                            type="number"
                                            placeholder="Örn: 100"
                                            value={saleAmount}
                                            onChange={e => setSaleAmount(e.target.value)}
                                            required
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label>Satış Tarihi *</Label>
                                        <Input
                                            type="date"
                                            value={saleDate}
                                            onChange={e => setSaleDate(e.target.value)}
                                            required
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label>Açıklama</Label>
                                        <Input
                                            placeholder="Satış detayları..."
                                            value={saleDescription}
                                            onChange={e => setSaleDescription(e.target.value)}
                                        />
                                    </div>
                                    <Button type="submit" className="w-full bg-green-600 hover:bg-green-700" disabled={saleSubmitting}>
                                        {saleSubmitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                                        Satış Kaydı Oluştur
                                    </Button>
                                </form>
                            </DialogContent>
                        </Dialog>

                        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                            <DialogTrigger asChild>
                                <Button className="bg-green-600 hover:bg-green-700 gap-2">
                                    <Plus className="w-4 h-4" /> Kayıt Ekle
                                </Button>
                            </DialogTrigger>
                            <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>Süt Kaydı Ekle</DialogTitle>
                                </DialogHeader>
                                <form onSubmit={handleSubmit} className="space-y-4 pt-4">
                                    <div className="space-y-2">
                                        <Label>Hayvan *</Label>
                                        <Select value={selectedAnimalId} onValueChange={setSelectedAnimalId}>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Hayvan seçin" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {milkingAnimals.map(a => (
                                                    <SelectItem key={a.id} value={a.id}>{a.ear_tag} - {a.breed}</SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-2">
                                        <Label>Tarih *</Label>
                                        <Input
                                            type="date"
                                            value={date}
                                            onChange={e => setDate(e.target.value)}
                                            required
                                        />
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label>Sabah (Litre)</Label>
                                            <Input
                                                type="number"
                                                placeholder="0"
                                                value={morningAmount}
                                                onChange={e => setMorningAmount(e.target.value)}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Akşam (Litre)</Label>
                                            <Input
                                                type="number"
                                                placeholder="0"
                                                value={eveningAmount}
                                                onChange={e => setEveningAmount(e.target.value)}
                                            />
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <Label>Kalite</Label>
                                        <Select value={quality} onValueChange={setQuality}>
                                            <SelectTrigger>
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="iyi">İyi</SelectItem>
                                                <SelectItem value="orta">Orta</SelectItem>
                                                <SelectItem value="dusuk">Düşük</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-2">
                                        <Label>Notlar</Label>
                                        <Input
                                            placeholder="Ek notlar..."
                                            value={notes}
                                            onChange={e => setNotes(e.target.value)}
                                        />
                                    </div>
                                    <Button type="submit" className="w-full bg-green-600 hover:bg-green-700" disabled={submitting}>
                                        {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                                        Kaydet
                                    </Button>
                                </form>
                            </DialogContent>
                        </Dialog>
                    </div>
                </div>

                {/* Stats Cards */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <Card className="bg-green-50/50 border-green-100">
                        <CardContent className="pt-6">
                            <div className="flex items-center gap-4">
                                <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
                                    <Milk className="w-6 h-6 text-green-700" />
                                </div>
                                <div>
                                    <p className="text-sm text-muted-foreground">Bugün</p>
                                    <p className="text-2xl font-bold text-foreground">{todayProduction.toFixed(1)} L</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="bg-green-50/50 border-green-100">
                        <CardContent className="pt-6">
                            <div className="flex items-center gap-4">
                                <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
                                    <CalendarIcon className="w-6 h-6 text-green-700" />
                                </div>
                                <div>
                                    <p className="text-sm text-muted-foreground">Bu Ay Toplam</p>
                                    <p className="text-2xl font-bold text-foreground">{monthlyTotal.toFixed(1)} L</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="bg-orange-50/50 border-orange-100">
                        <CardContent className="pt-6">
                            <div className="flex items-center gap-4">
                                <div className="w-10 h-10 rounded-lg bg-orange-100 flex items-center justify-center">
                                    <TrendingUp className="w-6 h-6 text-orange-700" />
                                </div>
                                <div>
                                    <p className="text-sm text-muted-foreground">Günlük Ortalama</p>
                                    <p className="text-2xl font-bold text-foreground">{dailyAverage.toFixed(1)} L</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="bg-green-50/50 border-green-100">
                        <CardContent className="pt-6">
                            <div className="flex items-center gap-4">
                                <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
                                    <DollarSign className="w-6 h-6 text-green-700" />
                                </div>
                                <div>
                                    <p className="text-sm text-muted-foreground">Bu Ay Gelir</p>
                                    <div className="flex flex-col">
                                        <p className="text-2xl font-bold text-green-700">₺{monthlyIncome.toLocaleString('tr-TR')}</p>
                                        <p className="text-xs text-muted-foreground">Potansiyel: ₺{potentialIncome.toLocaleString('tr-TR')}</p>
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Filter */}
                <div className="flex items-center gap-4">
                    <Select value={selectedFilterAnimal} onValueChange={setSelectedFilterAnimal}>
                        <SelectTrigger className="w-[200px]">
                            <SelectValue placeholder="Tüm Hayvanlar" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Tüm Hayvanlar</SelectItem>
                            {milkingAnimals.map(a => (
                                <SelectItem key={a.id} value={a.id}>{a.ear_tag}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                {/* Charts */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Card>
                        <CardHeader>
                            <CardTitle>Son 30 Gün Üretim</CardTitle>
                        </CardHeader>
                        <CardContent className="h-[300px]">
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={lineChartData}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                    <XAxis dataKey="date" fontSize={12} tickLine={false} axisLine={false} />
                                    <YAxis fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `${value}`} />
                                    <Tooltip />
                                    <Line type="monotone" dataKey="amount" stroke="#16a34a" strokeWidth={2} dot={false} />
                                </LineChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Bu Ay Günlük Üretim</CardTitle>
                        </CardHeader>
                        <CardContent className="h-[300px]">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={barChartData as any[]}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                    <XAxis dataKey="day" fontSize={12} tickLine={false} axisLine={false} />
                                    <YAxis fontSize={12} tickLine={false} axisLine={false} />
                                    <Tooltip cursor={{ fill: 'transparent' }} />
                                    <Bar dataKey="amount" fill="#16a34a" radius={[4, 4, 0, 0]} barSize={20} />
                                </BarChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>
                </div>

                {/* Table */}
                <Card>
                    <CardHeader>
                        <CardTitle>Son Kayıtlar</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Tarih</TableHead>
                                        <TableHead>Hayvan</TableHead>
                                        <TableHead>Sabah</TableHead>
                                        <TableHead>Akşam</TableHead>
                                        <TableHead>Toplam</TableHead>
                                        <TableHead>Kalite</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredRecords.slice(0, 10).map((record) => {
                                        // Parse note data for display if structure follows our new format
                                        let morning = 0;
                                        let evening = 0;
                                        let qual = '-';
                                        try {
                                            if (record.notes?.trim().startsWith('{')) {
                                                const json = JSON.parse(record.notes);
                                                morning = json.morning || 0;
                                                evening = json.evening || 0;
                                                qual = json.quality || '-';
                                            }
                                        } catch {
                                            // fallback
                                        }

                                        return (
                                            <TableRow key={record.id}>
                                                <TableCell className="font-medium">
                                                    {format(new Date(record.date), 'd MMM yyyy', { locale: tr })}
                                                </TableCell>
                                                <TableCell>{record.animal?.ear_tag}</TableCell>
                                                <TableCell>{morning ? `${morning} L` : '-'}</TableCell>
                                                <TableCell>{evening ? `${evening} L` : '-'}</TableCell>
                                                <TableCell className="font-bold">{record.amount} L</TableCell>
                                                <TableCell className="capitalize">{qual}</TableCell>
                                            </TableRow>
                                        );
                                    })}
                                    {filteredRecords.length === 0 && (
                                        <TableRow>
                                            <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                                                Kayıt bulunamadı
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </MainLayout>
    );
}
